/**
 * Insert the 20 demo listings:   npm run seed
 *
 * Safe by design:
 *  - Only listings with source "demo" (and their favourites) are removed and
 *    re-created. Real listings (admin-entered, imported, ...) are never touched.
 *  - Refuses to run when NODE_ENV=production unless --allow-production is given.
 */
const config = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { PG, Favourite } = require('../src/models');
const { buildDemoListings } = require('./data/demoListings');

async function seedDemoListings() {
  const oldDemoIds = await PG.find({ source: 'demo' }).distinct('_id');
  await Favourite.deleteMany({ pg: { $in: oldDemoIds } });
  const { deletedCount } = await PG.deleteMany({ source: 'demo' });

  // create() (not insertMany) so every document runs the full model validation & hooks.
  const created = await PG.create(buildDemoListings());
  return { removed: deletedCount, inserted: created.length };
}

async function main() {
  if (config.isProduction && !process.argv.includes('--allow-production')) {
    throw new Error('Refusing to seed demo data with NODE_ENV=production (pass --allow-production to override)');
  }
  await connectDB(config.mongoUri);
  const { removed, inserted } = await seedDemoListings();
  console.log(`✔ Removed ${removed} old demo listings, inserted ${inserted} demo listings.`);
  console.log('  All are labelled "[Demo]", source "demo", unverified, and without contact details.');
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('✖ Seeding failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDB());
}

module.exports = { seedDemoListings };
