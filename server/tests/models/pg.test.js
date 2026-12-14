const { PG, Favourite, User } = require('../../src/models');
const { DEMO_VERIFY_MESSAGE } = require('../../src/models/PG');
const { validPg, validUser } = require('../helpers/factories');

// Helper: run a promise that should fail validation and return the field errors.
async function validationErrors(promise) {
  try {
    await promise;
  } catch (err) {
    if (err.name !== 'ValidationError') throw err;
    return Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
  }
  throw new Error('Expected a ValidationError, but the operation succeeded');
}

describe('PG model: valid data and defaults', () => {
  test('creates a listing and fills in defaults', async () => {
    const pg = await PG.create(validPg());
    expect(pg.city).toBe('Chennai');
    expect(pg.availability).toBe(true);
    expect(pg.verificationStatus).toBe('unverified');
    expect(pg.lastVerifiedAt).toBeNull();
    expect(pg.lastUpdatedAt).toBeInstanceOf(Date);
    expect(pg.createdAt).toBeInstanceOf(Date);
    expect(pg.showContact).toBe(false);
  });

  test('toJSON hides __v and exposes isDemo / isVerified / freshness', async () => {
    const json = (await PG.create(validPg())).toJSON();
    expect(json.__v).toBeUndefined();
    expect(json.isDemo).toBe(true);
    expect(json.isVerified).toBe(false);
    expect(json.freshness).toEqual({ status: 'fresh', daysSinceUpdate: 0 });
  });

  test('removes duplicate and empty facilities', async () => {
    const pg = await PG.create(validPg({ facilities: ['wifi', 'wifi', ' ', 'ac'] }));
    expect(pg.facilities).toEqual(['wifi', 'ac']);
  });
});

describe('PG model: validation', () => {
  test('rejects missing required fields with a message per field', async () => {
    const errors = await validationErrors(PG.create({}));
    expect(Object.keys(errors)).toEqual(
      expect.arrayContaining(['name', 'description', 'locality', 'address', 'monthlyRent', 'deposit', 'sharingType', 'source'])
    );
    expect(errors.name).toBe('PG name is required');
  });

  test.each([
    ['locality', { locality: 'Mars' }],
    ['sharingType', { sharingType: 'ten' }],
    ['genderPreference', { genderPreference: 'robots' }],
    ['facilities.0', { facilities: ['jacuzzi'] }],
    ['verificationStatus', { verificationStatus: 'maybe' }],
    ['source', { source: 'google-maps' }],
  ])('rejects an unknown value for %s', async (field, override) => {
    const errors = await validationErrors(PG.create(validPg(override)));
    expect(errors[field]).toBeDefined();
  });

  test.each([
    [{ monthlyRent: 500 }, 'monthlyRent'],
    [{ monthlyRent: 250000 }, 'monthlyRent'],
    [{ monthlyRent: 8500.5 }, 'monthlyRent'],
    [{ monthlyRent: 'cheap' }, 'monthlyRent'],
    [{ deposit: -1 }, 'deposit'],
  ])('rejects invalid numbers %j', async (override, field) => {
    const errors = await validationErrors(PG.create(validPg(override)));
    expect(errors[field]).toBeDefined();
  });

  test('accepts only https image URLs, max 10', async () => {
    let errors = await validationErrors(PG.create(validPg({ images: ['http://insecure.example.com/a.jpg'] })));
    expect(errors['images.0']).toMatch(/https/);
    errors = await validationErrors(PG.create(validPg({ images: ['not a url'] })));
    expect(errors['images.0']).toBeDefined();
    const eleven = Array.from({ length: 11 }, (_, i) => `https://img.example.com/${i}.jpg`);
    errors = await validationErrors(PG.create(validPg({ images: eleven })));
    expect(errors.images).toMatch(/maximum of 10/);
  });

  test('validates contact phone and email', async () => {
    const errors = await validationErrors(
      PG.create(validPg({ source: 'admin-entered', contact: { phone: '12345', email: 'nope' } }))
    );
    expect(errors['contact.phone']).toBeDefined();
    expect(errors['contact.email']).toBeDefined();
  });

  test('update queries are validated too (runValidators is on globally)', async () => {
    const pg = await PG.create(validPg());
    const errors = await validationErrors(PG.findByIdAndUpdate(pg._id, { monthlyRent: 10 }));
    expect(errors.monthlyRent).toBeDefined();
  });
});

describe('PG model: demo listings can never be verified', () => {
  test('cannot be created as verified', async () => {
    const errors = await validationErrors(PG.create(validPg({ verificationStatus: 'verified' })));
    expect(errors.verificationStatus).toBe(DEMO_VERIFY_MESSAGE);
  });

  test('cannot be verified via save()', async () => {
    const pg = await PG.create(validPg());
    pg.verificationStatus = 'verified';
    const errors = await validationErrors(pg.save());
    expect(errors.verificationStatus).toBe(DEMO_VERIFY_MESSAGE);
  });

  test.each([
    ['findByIdAndUpdate', (id) => PG.findByIdAndUpdate(id, { verificationStatus: 'verified' })],
    ['updateOne + $set', (id) => PG.updateOne({ _id: id }, { $set: { verificationStatus: 'verified' } })],
    ['updateMany', () => PG.updateMany({}, { verificationStatus: 'verified' })],
  ])('cannot be verified via %s', async (_label, run) => {
    const pg = await PG.create(validPg());
    const errors = await validationErrors(run(pg._id));
    expect(errors.verificationStatus).toBe(DEMO_VERIFY_MESSAGE);
    expect((await PG.findById(pg._id)).verificationStatus).toBe('unverified');
  });

  test('insertMany also enforces the rule', async () => {
    await expect(PG.insertMany([validPg({ verificationStatus: 'verified' })])).rejects.toThrow(DEMO_VERIFY_MESSAGE);
    expect(await PG.countDocuments()).toBe(0);
  });

  test('source is immutable, so a demo listing cannot be relabelled as real', async () => {
    const pg = await PG.create(validPg());
    pg.source = 'admin-entered';
    await pg.save();
    expect((await PG.findById(pg._id)).source).toBe('demo');

    await PG.findByIdAndUpdate(pg._id, { source: 'admin-entered' });
    expect((await PG.findById(pg._id)).source).toBe('demo');

    await expect(
      PG.findByIdAndUpdate(pg._id, { source: 'admin-entered', verificationStatus: 'verified' })
    ).rejects.toThrow(DEMO_VERIFY_MESSAGE);
  });
});

describe('PG model: verification and freshness dates', () => {
  test('a non-demo listing can be verified and gets lastVerifiedAt', async () => {
    const pg = await PG.create(validPg({ name: 'Real Listing', source: 'admin-entered' }));
    pg.verificationStatus = 'verified';
    await pg.save();
    expect(pg.lastVerifiedAt).toBeInstanceOf(Date);
    expect(pg.toJSON().isVerified).toBe(true);
  });

  test('verifying via update query also sets lastVerifiedAt', async () => {
    const pg = await PG.create(validPg({ source: 'imported' }));
    const updated = await PG.findByIdAndUpdate(pg._id, { verificationStatus: 'verified' }, { returnDocument: 'after' });
    expect(updated.lastVerifiedAt).toBeInstanceOf(Date);
  });

  test('lastUpdatedAt changes when listing details change, not on verification changes', async () => {
    const old = new Date('2026-01-01T00:00:00Z');
    const pg = await PG.create(validPg({ source: 'admin-entered', lastUpdatedAt: old }));

    pg.verificationStatus = 'pending';
    await pg.save();
    expect(pg.lastUpdatedAt.getTime()).toBe(old.getTime());

    pg.monthlyRent = 9000;
    await pg.save();
    expect(pg.lastUpdatedAt.getTime()).toBeGreaterThan(old.getTime());

    await PG.updateOne({ _id: pg._id }, { lastUpdatedAt: old });
    const viaQuery = await PG.findByIdAndUpdate(pg._id, { availability: false }, { returnDocument: 'after' });
    expect(viaQuery.lastUpdatedAt.getTime()).toBeGreaterThan(old.getTime());
  });

  test('freshness reports fresh / ageing / stale', async () => {
    const daysAgo = (d) => new Date(Date.now() - d * 86400000);
    const make = (d) => new PG(validPg({ lastUpdatedAt: daysAgo(d) })).freshness.status;
    expect(make(5)).toBe('fresh');
    expect(make(45)).toBe('ageing');
    expect(make(120)).toBe('stale');
  });
});

describe('PG model: contact privacy and cascade delete', () => {
  test('contact is hidden unless explicitly selected', async () => {
    const created = await PG.create(
      validPg({ source: 'owner-submitted', contact: { name: 'Owner', phone: '9876543210' }, showContact: true })
    );
    expect((await PG.findById(created._id)).contact).toBeUndefined();
    expect((await PG.findById(created._id).select('+contact')).contact.phone).toBe('9876543210');
  });

  test('deleting a PG deletes its favourites (query and document delete)', async () => {
    const user = await User.create(validUser());
    const [pg1, pg2, keep] = await PG.create([validPg(), validPg(), validPg()]);
    await Favourite.create([{ user: user._id, pg: pg1._id }, { user: user._id, pg: pg2._id }, { user: user._id, pg: keep._id }]);

    await PG.findByIdAndDelete(pg1._id);
    await pg2.deleteOne();

    const remaining = await Favourite.find();
    expect(remaining).toHaveLength(1);
    expect(remaining[0].pg.toString()).toBe(keep._id.toString());
  });
});
