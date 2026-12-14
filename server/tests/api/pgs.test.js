const request = require('supertest');
const app = require('../../src/app');
const { PG, Favourite } = require('../../src/models');
const { validPg } = require('../helpers/factories');
const { loginAs } = require('../helpers/auth');

const names = (res) => res.body.data.map((pg) => pg.name);

async function seedSmallSet() {
  return PG.create([
    validPg({ name: 'Alpha Adyar', locality: 'Adyar', address: 'Sample street, Adyar, Chennai', monthlyRent: 12000, sharingType: 'single', genderPreference: 'female', facilities: ['wifi', 'ac'], foodAvailability: true, availability: true, description: 'Quiet rooms near the metro station in Adyar.' }),
    validPg({ name: 'Bravo Velachery', locality: 'Velachery', address: 'Sample street, Velachery, Chennai', monthlyRent: 7000, sharingType: 'double', genderPreference: 'male', facilities: ['wifi', 'laundry'], foodAvailability: false, availability: true }),
    validPg({ name: 'Charlie Velachery', locality: 'Velachery', address: 'Sample street, Velachery, Chennai', monthlyRent: 9000, sharingType: 'triple', genderPreference: 'any', facilities: ['wifi', 'ac', 'laundry'], foodAvailability: true, availability: false }),
    validPg({ name: 'Delta Guindy', locality: 'Guindy', address: 'Sample street, Guindy, Chennai', monthlyRent: 5000, sharingType: 'quad', genderPreference: 'male', facilities: ['parking'], foodAvailability: true, availability: true }),
  ]);
}

describe('GET /api/pgs: list, filters, sort, pagination', () => {
  beforeEach(seedSmallSet);

  test('returns all listings with pagination info', async () => {
    const res = await request(app).get('/api/pgs');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(4);
    expect(res.body.pagination).toEqual({ page: 1, limit: 12, total: 4, totalPages: 1, hasNextPage: false, hasPrevPage: false });
    expect(res.body.data[0]).toEqual(expect.objectContaining({ isDemo: true, isVerified: false, freshness: expect.any(Object) }));
    expect(res.body.data[0].contact).toBeUndefined();
    expect(res.body.data[0].__v).toBeUndefined();
  });

  test.each([
    ['locality=Velachery', ['Bravo Velachery', 'Charlie Velachery']],
    ['locality=Adyar,Guindy', ['Alpha Adyar', 'Delta Guindy']],
    ['locality=Adyar&locality=Guindy', ['Alpha Adyar', 'Delta Guindy']],
    ['minRent=7000&maxRent=9000', ['Bravo Velachery', 'Charlie Velachery']],
    ['sharingType=single,quad', ['Alpha Adyar', 'Delta Guindy']],
    ['facilities=wifi,ac', ['Alpha Adyar', 'Charlie Velachery']], // must have ALL
    ['food=true', ['Alpha Adyar', 'Charlie Velachery', 'Delta Guindy']],
    ['available=false', ['Charlie Velachery']],
    ['gender=female', ['Alpha Adyar', 'Charlie Velachery']], // "any" includes everyone
    ['locality=Velachery&available=true&facilities=laundry&maxRent=8000', ['Bravo Velachery']], // combined
  ])('filter %s', async (query, expected) => {
    const res = await request(app).get(`/api/pgs?${query}`);
    expect(res.status).toBe(200);
    expect(names(res).sort()).toEqual(expected.sort());
    expect(res.body.pagination.total).toBe(expected.length);
  });

  test('sorting by rent ascending and descending', async () => {
    const asc = await request(app).get('/api/pgs?sort=rent_asc');
    expect(asc.body.data.map((p) => p.monthlyRent)).toEqual([5000, 7000, 9000, 12000]);
    const desc = await request(app).get('/api/pgs?sort=rent_desc');
    expect(desc.body.data.map((p) => p.monthlyRent)).toEqual([12000, 9000, 7000, 5000]);
  });

  test('pagination splits results without overlap', async () => {
    const p1 = await request(app).get('/api/pgs?sort=rent_asc&limit=3&page=1');
    const p2 = await request(app).get('/api/pgs?sort=rent_asc&limit=3&page=2');
    expect(p1.body.pagination).toMatchObject({ page: 1, totalPages: 2, hasNextPage: true, hasPrevPage: false });
    expect(p2.body.pagination).toMatchObject({ page: 2, hasNextPage: false, hasPrevPage: true });
    expect(names(p2)).toEqual(['Alpha Adyar']);
    const p9 = await request(app).get('/api/pgs?page=9');
    expect(p9.body.data).toEqual([]);
  });

  test('ids parameter returns exactly those PGs (used by Compare)', async () => {
    const [a, , c] = await PG.find().sort({ name: 1 });
    const res = await request(app).get(`/api/pgs?ids=${a._id},${c._id}`);
    expect(names(res).sort()).toEqual([a.name, c.name].sort());
  });

  test.each([
    ['locality=Mars', 'locality'],
    ['sharingType=ten', 'sharingType'],
    ['facilities=jacuzzi', 'facilities'],
    ['minRent=abc', 'minRent'],
    ['minRent=-5', 'minRent'],
    ['minRent=9000&maxRent=1000', 'minRent'],
    ['food=yes', 'food'],
    ['sort=cheapest', 'sort'],
    ['limit=500', 'limit'],
    ['page=0', 'page'],
    ['ids=not-an-id', 'ids'],
    [`ids=${Array.from({ length: 51 }, (_, i) => i.toString(16).padStart(24, '0')).join(',')}`, 'ids'], // max 50
    ['verificationStatus=verified', 'verificationStatus'], // admin-only filter
    [`q=${'x'.repeat(101)}`, 'q'],
  ])('invalid query %s → 400', async (query, field) => {
    const res = await request(app).get(`/api/pgs?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field)).toContain(field);
  });

  test('query-string operator injection is harmless', async () => {
    const res = await request(app).get('/api/pgs?locality[$ne]=x&monthlyRent[$gt]=0');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(4); // unknown keys are ignored, nothing injected
  });
});

describe('GET /api/pgs/search', () => {
  beforeEach(seedSmallSet);

  test('finds listings by keyword (text index)', async () => {
    const res = await request(app).get('/api/pgs/search?q=metro');
    expect(res.status).toBe(200);
    expect(names(res)).toEqual(['Alpha Adyar']);
  });

  test('keyword search combines with filters', async () => {
    const res = await request(app).get('/api/pgs/search?q=velachery&maxRent=8000');
    expect(names(res)).toEqual(['Bravo Velachery']);
    expect(res.body.data[0].score).toBeUndefined();
  });

  test('no matches → 200 with an empty list', async () => {
    const res = await request(app).get('/api/pgs/search?q=nonexistentword');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.pagination.total).toBe(0);
  });

  test('q is required → 400', async () => {
    const res = await request(app).get('/api/pgs/search');
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('q');
  });

  test('GET /api/pgs?q= also searches', async () => {
    const res = await request(app).get('/api/pgs?q=guindy');
    expect(names(res)).toEqual(['Delta Guindy']);
  });
});

describe('GET /api/pgs/:id and contact privacy', () => {
  let pg;
  beforeEach(async () => {
    pg = await PG.create(
      validPg({ name: 'Owner Listed PG', source: 'owner-submitted', contact: { name: 'Owner', phone: '9876543210' }, showContact: true })
    );
  });

  test('returns one PG; guests do not see contact details', async () => {
    const res = await request(app).get(`/api/pgs/${pg._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe('Owner Listed PG');
    expect(res.body.data.contact).toBeUndefined();
  });

  test('logged-in users see contact only when showContact is true', async () => {
    const { agent } = await loginAs('user');
    expect((await agent.get(`/api/pgs/${pg._id}`)).body.data.contact.phone).toBe('9876543210');
    await PG.updateOne({ _id: pg._id }, { showContact: false });
    expect((await agent.get(`/api/pgs/${pg._id}`)).body.data.contact).toBeUndefined();
  });

  test('admins always see contact details', async () => {
    await PG.updateOne({ _id: pg._id }, { showContact: false });
    const { agent } = await loginAs('admin');
    expect((await agent.get(`/api/pgs/${pg._id}`)).body.data.contact.phone).toBe('9876543210');
  });

  test('list endpoints never include contact details', async () => {
    const { agent } = await loginAs('admin');
    const res = await agent.get('/api/pgs');
    expect(res.body.data[0].contact).toBeUndefined();
  });

  test('invalid id → 400, unknown id → 404', async () => {
    expect((await request(app).get('/api/pgs/abc')).status).toBe(400);
    const missing = await request(app).get('/api/pgs/0123456789abcdef01234567');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, message: 'PG not found' });
  });
});

describe('Admin CRUD: POST / PUT / DELETE /api/pgs', () => {
  const body = () => {
    const { source, ...rest } = validPg({ name: 'New Real PG' });
    return rest;
  };

  describe('authorization', () => {
    test('guest → 401, normal user → 403 (nothing is written)', async () => {
      const existing = await PG.create(validPg());
      expect((await request(app).post('/api/pgs').send(body())).status).toBe(401);
      expect((await request(app).put(`/api/pgs/${existing._id}`).send({ monthlyRent: 9999 })).status).toBe(401);
      expect((await request(app).delete(`/api/pgs/${existing._id}`)).status).toBe(401);

      const { agent } = await loginAs('user');
      expect((await agent.post('/api/pgs').send(body())).status).toBe(403);
      expect((await agent.put(`/api/pgs/${existing._id}`).send({ monthlyRent: 9999 })).status).toBe(403);
      expect((await agent.delete(`/api/pgs/${existing._id}`)).status).toBe(403);

      expect(await PG.countDocuments()).toBe(1);
      expect((await PG.findById(existing._id)).monthlyRent).toBe(8500);
    });

    test('a forged role inside a cookie cannot grant admin (role is re-read from the DB)', async () => {
      const { user } = await loginAs('user');
      const jwt = require('jsonwebtoken');
      const forged = jwt.sign({ sub: user._id.toString(), role: 'admin' }, process.env.JWT_SECRET);
      const res = await request(app).post('/api/pgs').set('Cookie', `sf_token=${forged}`).send(body());
      expect(res.status).toBe(403);
    });

    test('CSRF: admin request from a foreign origin or as a form post is blocked', async () => {
      const { agent } = await loginAs('admin');
      const pg = await PG.create(validPg());
      expect((await agent.delete(`/api/pgs/${pg._id}`).set('Origin', 'https://evil.example')).status).toBe(403);
      expect((await agent.post('/api/pgs').type('form').send('name=x')).status).toBe(415);
      expect(await PG.countDocuments()).toBe(1);
    });
  });

  describe('as admin', () => {
    let agent;
    beforeEach(async () => {
      ({ agent } = await loginAs('admin'));
    });

    test('create → 201, persisted, default source admin-entered', async () => {
      const res = await agent.post('/api/pgs').send(body());
      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ name: 'New Real PG', source: 'admin-entered', verificationStatus: 'unverified', isDemo: false });
      const saved = await PG.findById(res.body.data._id);
      expect(saved).not.toBeNull();
    });

    test('create with missing / invalid / unknown fields → 400 with per-field errors', async () => {
      let res = await agent.post('/api/pgs').send({});
      expect(res.status).toBe(400);
      expect(res.body.errors.map((e) => e.field)).toEqual(
        expect.arrayContaining(['name', 'description', 'locality', 'address', 'monthlyRent', 'deposit', 'sharingType'])
      );

      res = await agent.post('/api/pgs').send({ ...body(), monthlyRent: '5k', locality: 'Mars', images: ['http://x.com/a.jpg'], facilities: ['jacuzzi'] });
      expect(res.status).toBe(400);
      expect(res.body.errors.map((e) => e.field)).toEqual(expect.arrayContaining(['monthlyRent', 'locality', 'images[0]', 'facilities[0]']));

      res = await agent.post('/api/pgs').send({ ...body(), hackerField: 1 });
      expect(res.status).toBe(400);
      expect(res.body.errors).toEqual([{ field: 'hackerField', message: 'This field is not allowed' }]);

      res = await agent.post('/api/pgs').send({ ...body(), foodAvailability: 'yes' });
      expect(res.status).toBe(400);
      expect(await PG.countDocuments()).toBe(0);
    });

    test('cannot create a demo listing as verified', async () => {
      const res = await agent.post('/api/pgs').send({ ...body(), source: 'demo', verificationStatus: 'verified' });
      expect(res.status).toBe(400);
      expect(res.body.errors[0].message).toMatch(/Demo listings cannot be marked as verified/);
    });

    test('update changes only the sent fields and bumps lastUpdatedAt', async () => {
      const pg = await PG.create(validPg({ lastUpdatedAt: new Date('2026-01-01') }));
      const res = await agent.put(`/api/pgs/${pg._id}`).send({ monthlyRent: 9500, facilities: ['wifi', 'ac'] });
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ monthlyRent: 9500, facilities: ['wifi', 'ac'], name: pg.name });
      const saved = await PG.findById(pg._id);
      expect(saved.monthlyRent).toBe(9500);
      expect(saved.lastUpdatedAt.getTime()).toBeGreaterThan(new Date('2026-01-01').getTime());
    });

    test('update validation: invalid values, empty body, source change, demo verification', async () => {
      const pg = await PG.create(validPg());
      expect((await agent.put(`/api/pgs/${pg._id}`).send({ monthlyRent: 10 })).status).toBe(400);
      expect((await agent.put(`/api/pgs/${pg._id}`).send({})).status).toBe(400);
      const src = await agent.put(`/api/pgs/${pg._id}`).send({ source: 'admin-entered' });
      expect(src.status).toBe(400);
      expect(src.body.errors[0].message).toMatch(/cannot be changed/);
      expect((await agent.put(`/api/pgs/${pg._id}`).send({ verificationStatus: 'verified' })).status).toBe(400);
      expect(await PG.findById(pg._id)).toMatchObject({ monthlyRent: 8500, source: 'demo', verificationStatus: 'unverified' });
    });

    test('update / delete a missing PG → 404; bad id → 400', async () => {
      expect((await agent.put('/api/pgs/0123456789abcdef01234567').send({ monthlyRent: 9000 })).status).toBe(404);
      expect((await agent.delete('/api/pgs/0123456789abcdef01234567')).status).toBe(404);
      expect((await agent.delete('/api/pgs/abc')).status).toBe(400);
    });

    test('delete removes the PG and its favourites', async () => {
      const pg = await PG.create(validPg());
      const { agent: userAgent } = await loginAs('user');
      await userAgent.post('/api/favourites').send({ pgId: pg._id.toString() });
      expect(await Favourite.countDocuments()).toBe(1);

      const res = await agent.delete(`/api/pgs/${pg._id}`);
      expect(res.status).toBe(200);
      expect(await PG.findById(pg._id)).toBeNull();
      expect(await Favourite.countDocuments()).toBe(0);
      expect((await request(app).get(`/api/pgs/${pg._id}`)).status).toBe(404);
    });
  });
});
