const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const { User } = require('../../src/models');
const { loginAs } = require('../helpers/auth');

const newUser = { name: 'Asha', email: 'asha@example.com', password: 'Password123' };
const cookieOf = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith('sf_token='));

describe('POST /api/auth/register', () => {
  test('creates a user, sets an httpOnly SameSite cookie, and never returns the token or password', async () => {
    const res = await request(app).post('/api/auth/register').send(newUser);
    expect(res.status).toBe(201);
    expect(res.body.data.user).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
    expect(JSON.stringify(res.body)).not.toMatch(/password|token|eyJ/i);

    const cookie = cookieOf(res);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Path=\//);
    expect(await User.countDocuments()).toBe(1);
  });

  test('cannot register as admin: a "role" field is rejected and nothing is created', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...newUser, role: 'admin' });
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([{ field: 'role', message: 'This field is not allowed' }]);
    expect(await User.countDocuments()).toBe(0);
  });

  test('duplicate email (any case) → 409', async () => {
    await request(app).post('/api/auth/register').send(newUser);
    const res = await request(app).post('/api/auth/register').send({ ...newUser, email: 'ASHA@example.com' });
    expect(res.status).toBe(409);
  });

  test.each([
    [{}, ['name', 'email', 'password']],
    [{ ...newUser, email: 'not-an-email' }, ['email']],
    [{ ...newUser, password: 'short1' }, ['password']],
    [{ ...newUser, password: 'onlyletters' }, ['password']],
    [{ ...newUser, password: '12345678' }, ['password']],
    [{ ...newUser, name: 123 }, ['name']],
    [{ ...newUser, email: { $ne: null } }, null], // operator injection → generic 400
  ])('invalid input %j → 400', async (body, fields) => {
    const res = await request(app).post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    if (fields) expect(res.body.errors.map((e) => e.field).sort()).toEqual([...fields].sort());
  });

  test('body must be a JSON object', async () => {
    const res = await request(app).post('/api/auth/register').send([newUser]);
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request body must be a JSON object');
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(() => request(app).post('/api/auth/register').send(newUser));

  test('correct credentials → 200 with cookie (email is case-insensitive)', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'ASHA@example.com', password: 'Password123' });
    expect(res.status).toBe(200);
    expect(cookieOf(res)).toMatch(/HttpOnly/);
    expect(res.body.data.user.email).toBe('asha@example.com');
  });

  test('wrong password and unknown email give the same 401 message', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: newUser.email, password: 'WrongPass1' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'WrongPass1' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
    expect(cookieOf(wrong)).toBeUndefined();
  });

  test('NoSQL injection in login is rejected', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: newUser.email, password: { $gt: '' } });
    expect(res.status).toBe(400);
  });
});

describe('GET /api/auth/me and logout', () => {
  test('returns the current user when logged in', async () => {
    const { agent, user } = await loginAs('user');
    const res = await agent.get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ email: user.email, role: 'user' });
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('no cookie → 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('tampered token → 401 and the cookie is cleared', async () => {
    const forged = jwt.sign({ sub: '0123456789abcdef01234567', role: 'admin' }, 'wrong-secret-wrong-secret-wrong-secret');
    const res = await request(app).get('/api/auth/me').set('Cookie', `sf_token=${forged}`);
    expect(res.status).toBe(401);
    expect(cookieOf(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
  });

  test('expired token → 401 "Session expired"', async () => {
    const user = await User.create(newUser);
    const expired = jwt.sign({ sub: user._id.toString(), role: 'user', exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET);
    const res = await request(app).get('/api/auth/me').set('Cookie', `sf_token=${expired}`);
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/expired/i);
  });

  test('"alg: none" token is rejected', async () => {
    const user = await User.create(newUser);
    const unsigned = jwt.sign({ sub: user._id.toString(), role: 'admin' }, null, { algorithm: 'none' });
    const res = await request(app).get('/api/auth/me').set('Cookie', `sf_token=${unsigned}`);
    expect(res.status).toBe(401);
  });

  test('a token for a deleted user → 401', async () => {
    const { agent, user } = await loginAs('user');
    await User.deleteOne({ _id: user._id });
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });

  test('logout clears the cookie, after which /me is 401', async () => {
    const { agent } = await loginAs('user');
    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(200);
    expect(cookieOf(out)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('Rate limiting', () => {
  test('too many login attempts → 429', async () => {
    // Load a separate copy of the app with a limit of 3 attempts.
    let limitedApp;
    jest.isolateModules(() => {
      process.env.AUTH_RATE_LIMIT = '3';
      limitedApp = require('../../src/app');
      delete process.env.AUTH_RATE_LIMIT;
    });
    // Invalid bodies fail validation (400) without touching the database, but
    // still count as attempts: the limiter runs before validation.
    const attempt = () => request(limitedApp).post('/api/auth/login').send({});
    for (let i = 0; i < 3; i += 1) expect((await attempt()).status).toBe(400);
    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toMatch(/Too many attempts/);
    expect(blocked.headers.ratelimit).toBeDefined();
  });
});
