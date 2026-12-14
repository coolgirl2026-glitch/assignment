const request = require('supertest');
const app = require('../../src/app');
const { PG, Favourite } = require('../../src/models');
const { validPg } = require('../helpers/factories');
const { loginAs } = require('../helpers/auth');

describe('Favourites API', () => {
  let pg1;
  let pg2;
  beforeEach(async () => {
    [pg1, pg2] = await PG.create([validPg({ name: 'Fav One' }), validPg({ name: 'Fav Two' })]);
  });

  test('all routes require login → 401', async () => {
    expect((await request(app).get('/api/favourites')).status).toBe(401);
    expect((await request(app).post('/api/favourites').send({ pgId: pg1._id.toString() })).status).toBe(401);
    expect((await request(app).delete(`/api/favourites/${pg1._id}`)).status).toBe(401);
  });

  test('add (201), add again (200, no duplicate), list (newest first, populated), remove', async () => {
    const { agent } = await loginAs('user');
    const first = await agent.post('/api/favourites').send({ pgId: pg1._id.toString() });
    expect(first.status).toBe(201);
    expect(first.body.data.pg.name).toBe('Fav One');
    expect((await agent.post('/api/favourites').send({ pgId: pg1._id.toString() })).status).toBe(200);
    await agent.post('/api/favourites').send({ pgId: pg2._id.toString() });
    expect(await Favourite.countDocuments()).toBe(2);

    const list = await agent.get('/api/favourites');
    expect(list.status).toBe(200);
    expect(list.body.data.map((f) => f.pg.name)).toEqual(['Fav Two', 'Fav One']);

    const removed = await agent.delete(`/api/favourites/${pg1._id}`);
    expect(removed.status).toBe(200);
    expect((await agent.get('/api/favourites')).body.data.map((f) => f.pg.name)).toEqual(['Fav Two']);
    expect((await agent.delete(`/api/favourites/${pg1._id}`)).status).toBe(404);
  });

  test('favourites are private to each user', async () => {
    const { agent: alice } = await loginAs('user');
    const { agent: bob } = await loginAs('user');
    await alice.post('/api/favourites').send({ pgId: pg1._id.toString() });

    expect((await bob.get('/api/favourites')).body.data).toEqual([]);
    expect((await bob.delete(`/api/favourites/${pg1._id}`)).status).toBe(404); // can't delete Alice's
    expect((await alice.get('/api/favourites')).body.data).toHaveLength(1);
  });

  test('validation: missing/invalid pgId → 400, unknown PG → 404, extra fields → 400', async () => {
    const { agent } = await loginAs('user');
    expect((await agent.post('/api/favourites').send({})).status).toBe(400);
    expect((await agent.post('/api/favourites').send({ pgId: 'abc' })).status).toBe(400);
    expect((await agent.post('/api/favourites').send({ pgId: { $ne: null } })).status).toBe(400);
    expect((await agent.post('/api/favourites').send({ pgId: '0123456789abcdef01234567' })).status).toBe(404);
    expect((await agent.post('/api/favourites').send({ pgId: pg1._id.toString(), user: 'someone' })).status).toBe(400);
    expect((await agent.delete('/api/favourites/abc')).status).toBe(400);
  });

  test('concurrent duplicate adds still create only one favourite', async () => {
    const { agent } = await loginAs('user');
    const results = await Promise.all(
      Array.from({ length: 5 }, () => agent.post('/api/favourites').send({ pgId: pg1._id.toString() }))
    );
    results.forEach((r) => expect([200, 201]).toContain(r.status));
    expect(await Favourite.countDocuments()).toBe(1);
  });
});

describe('Admin API', () => {
  test('guest → 401 and normal user → 403 on every admin route', async () => {
    const pg = await PG.create(validPg());
    const routes = [
      ['get', '/api/admin/dashboard'],
      ['get', '/api/admin/pgs'],
      ['patch', `/api/admin/pgs/${pg._id}/verification`, { status: 'pending' }],
      ['patch', `/api/admin/pgs/${pg._id}/availability`, { availability: false }],
    ];
    const { agent } = await loginAs('user');
    for (const [method, url, body] of routes) {
      expect((await request(app)[method](url).send(body)).status).toBe(401);
      expect((await agent[method](url).send(body)).status).toBe(403);
    }
    expect(await PG.findById(pg._id)).toMatchObject({ verificationStatus: 'unverified', availability: true });
  });

  describe('as admin', () => {
    let agent;
    beforeEach(async () => {
      ({ agent } = await loginAs('admin'));
    });

    test('dashboard on an empty database', async () => {
      const res = await agent.get('/api/admin/dashboard');
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ totalListings: 0, availableListings: 0, unavailableListings: 0, verifiedListings: 0, averageMonthlyRent: 0 });
    });

    test('dashboard statistics', async () => {
      await PG.create([
        validPg({ monthlyRent: 6000, availability: true }),
        validPg({ monthlyRent: 9000, availability: false }),
        validPg({ source: 'admin-entered', monthlyRent: 10000, verificationStatus: 'verified' }),
        validPg({ source: 'imported', monthlyRent: 7001, verificationStatus: 'pending' }),
      ]);
      const { data } = (await agent.get('/api/admin/dashboard')).body;
      expect(data).toMatchObject({
        totalListings: 4,
        availableListings: 3,
        unavailableListings: 1,
        verifiedListings: 1,
        demoListings: 2,
        averageMonthlyRent: 8000, // (6000+9000+10000+7001)/4 = 8000.25 → 8000
        byVerificationStatus: { unverified: 2, pending: 1, verified: 1, rejected: 0 },
      });
    });

    test('admin listing includes contact details and admin-only filters', async () => {
      await PG.create([
        validPg({ name: 'Demo One' }),
        validPg({ name: 'Real One', source: 'owner-submitted', verificationStatus: 'pending', contact: { phone: '9876543210' } }),
      ]);
      const res = await agent.get('/api/admin/pgs?verificationStatus=pending');
      expect(res.status).toBe(200);
      expect(res.body.data.map((p) => p.name)).toEqual(['Real One']);
      expect(res.body.data[0].contact.phone).toBe('9876543210');
      const demo = await agent.get('/api/admin/pgs?source=demo');
      expect(demo.body.data.map((p) => p.name)).toEqual(['Demo One']);
      expect((await agent.get('/api/admin/pgs?source=fake')).status).toBe(400);
    });

    test('verify a real listing sets lastVerifiedAt; demo listings are refused', async () => {
      const real = await PG.create(validPg({ source: 'admin-entered' }));
      const demo = await PG.create(validPg());

      const ok = await agent.patch(`/api/admin/pgs/${real._id}/verification`).send({ status: 'verified' });
      expect(ok.status).toBe(200);
      expect(ok.body.data).toMatchObject({ verificationStatus: 'verified', isVerified: true });
      expect(ok.body.data.lastVerifiedAt).toBeTruthy();

      const refused = await agent.patch(`/api/admin/pgs/${demo._id}/verification`).send({ status: 'verified' });
      expect(refused.status).toBe(400);
      expect((await PG.findById(demo._id)).verificationStatus).toBe('unverified');

      // Other statuses are fine for demo listings
      expect((await agent.patch(`/api/admin/pgs/${demo._id}/verification`).send({ status: 'rejected' })).status).toBe(200);
    });

    test('verification validation and missing records', async () => {
      const pg = await PG.create(validPg({ source: 'admin-entered' }));
      expect((await agent.patch(`/api/admin/pgs/${pg._id}/verification`).send({ status: 'approved' })).status).toBe(400);
      expect((await agent.patch(`/api/admin/pgs/${pg._id}/verification`).send({})).status).toBe(400);
      expect((await agent.patch('/api/admin/pgs/0123456789abcdef01234567/verification').send({ status: 'pending' })).status).toBe(404);
      expect((await agent.patch('/api/admin/pgs/nope/verification').send({ status: 'pending' })).status).toBe(400);
    });

    test('change availability (and freshness date)', async () => {
      const pg = await PG.create(validPg({ lastUpdatedAt: new Date('2026-01-01') }));
      const res = await agent.patch(`/api/admin/pgs/${pg._id}/availability`).send({ availability: false });
      expect(res.status).toBe(200);
      expect(res.body.data.availability).toBe(false);
      const saved = await PG.findById(pg._id);
      expect(saved.availability).toBe(false);
      expect(saved.lastUpdatedAt.getTime()).toBeGreaterThan(new Date('2026-01-01').getTime());
      expect((await agent.patch(`/api/admin/pgs/${pg._id}/availability`).send({ availability: 'no' })).status).toBe(400);
    });
  });
});
