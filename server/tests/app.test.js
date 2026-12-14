/**
 * HTTP-level tests: Supertest sends real requests to the Express app
 * (without opening a network port) and we check status codes and JSON bodies.
 */
const request = require('supertest');
const express = require('express');
const app = require('../src/app');
const errorHandler = require('../src/middleware/errorHandler');
const ApiError = require('../src/utils/ApiError');
const { PG } = require('../src/models');

const ALLOWED_ORIGIN = 'http://localhost:5173';

describe('GET /api/health', () => {
  test('returns 200 with database "connected"', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok', database: 'connected' } });
  });

  test('sends security headers and hides X-Powered-By', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
  });

  test('API responses are never cached (they can contain personal data)', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  test('sends rate-limit headers on API responses', async () => {
    const res = await request(app).get('/api/health');
    expect(res.headers.ratelimit || res.headers['ratelimit-policy']).toBeDefined();
  });
});

describe('Unknown routes and bad bodies', () => {
  test('unknown route → 404 JSON', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'Route not found: GET /api/does-not-exist' });
  });

  test('malformed JSON → 400', async () => {
    const res = await request(app).post('/api/anything').set('Content-Type', 'application/json').send('{"bad json');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Malformed JSON in request body');
  });

  test('body over 100kb → 413', async () => {
    const res = await request(app)
      .post('/api/anything')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ big: 'x'.repeat(110 * 1024) }));
    expect(res.status).toBe(413);
  });
});

describe('CSRF and injection protections', () => {
  test('form-encoded POST (what a CSRF <form> would send) → 415', async () => {
    const res = await request(app).post('/api/anything').type('form').send('a=1');
    expect(res.status).toBe(415);
  });

  test('POST from a foreign Origin → 403', async () => {
    const res = await request(app).post('/api/anything').set('Origin', 'https://evil.example').send({});
    expect(res.status).toBe(403);
    expect(res.body.message).toBe('Request origin is not allowed');
  });

  test('POST from a foreign Referer (no Origin) → 403', async () => {
    const res = await request(app).post('/api/anything').set('Referer', 'https://evil.example/page').send({});
    expect(res.status).toBe(403);
  });

  test('POST from our frontend origin passes the check (reaches routing → 404)', async () => {
    const res = await request(app).post('/api/anything').set('Origin', ALLOWED_ORIGIN).send({});
    expect(res.status).toBe(404);
  });

  test('GET from a foreign origin is allowed (GETs never change data)', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBeUndefined(); // but the browser can't read it
  });

  test('CORS allows our frontend with credentials', async () => {
    const res = await request(app)
      .options('/api/health')
      .set('Origin', ALLOWED_ORIGIN)
      .set('Access-Control-Request-Method', 'POST');
    expect(res.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
    expect(res.headers['access-control-allow-credentials']).toBe('true');
  });

  test.each([
    { email: { $ne: null }, password: 'x' },
    { nested: [{ ok: 1 }, { $where: 'sleep(1000)' }] },
    { 'profile.role': 'admin' },
  ])('MongoDB operator keys in the body → 400 (%j)', async (body) => {
    const res = await request(app).post('/api/anything').send(body);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/forbidden characters/);
  });
});

describe('Central error handler', () => {
  // A tiny app with routes that throw each kind of error, using the real handler.
  const errorApp = express();
  errorApp.get('/api-error', () => {
    throw ApiError.notFound('PG not found');
  });
  errorApp.get('/cast', async () => {
    await PG.findById('not-an-id');
  });
  errorApp.get('/validation', async () => {
    await PG.create({});
  });
  errorApp.get('/duplicate', () => {
    const err = new Error('E11000');
    err.code = 11000;
    err.keyPattern = { email: 1 };
    throw err;
  });
  errorApp.get('/crash', () => {
    throw new Error('database password is hunter2');
  });
  errorApp.use(errorHandler);

  test('ApiError keeps its status and message', async () => {
    const res = await request(errorApp).get('/api-error');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ success: false, message: 'PG not found' });
  });

  test('invalid ObjectId → 400', async () => {
    const res = await request(errorApp).get('/cast');
    expect(res.status).toBe(400);
    expect(res.body.errors[0]).toEqual({ field: '_id', message: 'Invalid id' });
  });

  test('Mongoose validation error → 400 with a message per field', async () => {
    const res = await request(errorApp).get('/validation');
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors).toEqual(expect.arrayContaining([{ field: 'name', message: 'PG name is required' }]));
  });

  test('duplicate key → 409', async () => {
    const res = await request(errorApp).get('/duplicate');
    expect(res.status).toBe(409);
    expect(res.body.message).toBe('A record with this email already exists');
  });

  test('unexpected error → 500 with a generic message (details hidden in production)', async () => {
    const res = await request(errorApp).get('/crash');
    expect(res.status).toBe(500);
    expect(res.body.message).toBe('Something went wrong on the server');
  });
});

describe('Health when the database is down', () => {
  test('returns 503 "degraded"', async () => {
    // Load a fresh copy of the app whose db module reports "disconnected".
    let isolatedApp;
    jest.isolateModules(() => {
      jest.doMock('../src/config/db', () => ({ ...jest.requireActual('../src/config/db'), dbStatus: () => 'disconnected' }));
      isolatedApp = require('../src/app');
    });
    const res = await request(isolatedApp).get('/api/health');
    expect(res.status).toBe(503);
    expect(res.body.data).toMatchObject({ status: 'degraded', database: 'disconnected' });
  });
});
