const { seedDemoListings } = require('../../scripts/seed');
const { importListings } = require('../../scripts/importListings');
const { buildDemoListings, DEMO_COUNT } = require('../../scripts/data/demoListings');
const { PG } = require('../../src/models');
const { validPg } = require('../helpers/factories');
const { LOCALITIES } = require('../../src/utils/constants');

describe('Demo seed data', () => {
  test('has 20 clearly labelled, unverified demo listings without contact details', () => {
    const listings = buildDemoListings();
    expect(DEMO_COUNT).toBe(20);
    expect(listings).toHaveLength(20);
    listings.forEach((pg) => {
      expect(pg.name).toMatch(/^\[Demo\] /);
      expect(pg.description).toMatch(/not a real PG/);
      expect(pg.address).toMatch(/not a real property/);
      expect(pg.source).toBe('demo');
      expect(pg.verificationStatus).toBe('unverified');
      expect(pg.contact).toBeUndefined();
      expect(LOCALITIES).toContain(pg.locality);
    });
    // variety: several localities, all sharing types, a range of budgets
    expect(new Set(listings.map((p) => p.locality)).size).toBeGreaterThanOrEqual(15);
    expect(new Set(listings.map((p) => p.sharingType))).toEqual(new Set(['single', 'double', 'triple', 'quad']));
    const rents = listings.map((p) => p.monthlyRent);
    expect(Math.min(...rents)).toBeLessThan(6000);
    expect(Math.max(...rents)).toBeGreaterThan(15000);
  });

  test('seeding is repeatable and never touches real listings', async () => {
    const real = await PG.create(validPg({ name: 'Real Listing', source: 'admin-entered' }));
    await seedDemoListings();
    const second = await seedDemoListings();
    expect(second).toEqual({ removed: 20, inserted: 20 });
    expect(await PG.countDocuments({ source: 'demo' })).toBe(20);
    expect(await PG.countDocuments({ verificationStatus: 'verified' })).toBe(0);
    expect(await PG.findById(real._id)).not.toBeNull();
  });
});

describe('Import script', () => {
  const { source, ...base } = validPg({ name: 'Imported PG' });

  test('imports valid rows as source "imported" + status "pending", and reports invalid rows', async () => {
    const report = await importListings([
      base,
      { ...base, name: 'Tries To Be Verified', verificationStatus: 'verified', source: 'admin-entered' },
      { ...base, name: 'Bad Rent', monthlyRent: 10 },
      { name: 'Incomplete' },
    ]);
    expect(report.imported).toBe(2);
    expect(report.errors.map((e) => e.row)).toEqual([3, 4]);
    expect(report.errors[0].messages[0]).toMatch(/monthlyRent/);

    const saved = await PG.find().sort({ name: 1 });
    saved.forEach((pg) => {
      expect(pg.source).toBe('imported');
      expect(pg.verificationStatus).toBe('pending'); // never auto-verified
    });
  });

  test('dry run validates without writing', async () => {
    const report = await importListings([base, base], { dryRun: true });
    expect(report).toMatchObject({ valid: 2, imported: 0, errors: [] });
    expect(await PG.countDocuments()).toBe(0);
  });

  test('rejects a file that is not an array', async () => {
    await expect(importListings({ name: 'x' })).rejects.toThrow(/JSON array/);
  });
});
