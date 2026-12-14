/**
 * Import REAL listings that you collected yourself with the owner's permission.
 *
 *   npm run import -- path/to/listings.json            (import)
 *   npm run import -- path/to/listings.json --dry-run  (validate only, write nothing)
 *
 * The file must be a JSON array of objects with the PG fields, e.g.
 *   [{ "name": "...", "description": "...", "locality": "Adyar", "address": "...",
 *      "monthlyRent": 9000, "deposit": 18000, "sharingType": "double", ... }]
 *
 * Every record is forced to source "imported" and verificationStatus "pending":
 * imported data must be checked by an admin before it can be shown as verified.
 * Each record runs through the same Mongoose validation as the API. Invalid
 * rows are reported with their row number and skipped.
 */
const fs = require('fs');
const path = require('path');
const config = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { PG } = require('../src/models');

const ALLOWED = [
  'name', 'description', 'locality', 'address', 'monthlyRent', 'deposit', 'sharingType', 'genderPreference',
  'facilities', 'foodAvailability', 'images', 'availability', 'houseRules', 'contact', 'showContact',
];

async function importListings(records, { dryRun = false } = {}) {
  if (!Array.isArray(records)) throw new Error('The file must contain a JSON array of listings');
  const report = { valid: 0, imported: 0, errors: [] };

  for (const [index, record] of records.entries()) {
    const clean = Object.fromEntries(Object.entries(record || {}).filter(([key]) => ALLOWED.includes(key)));
    const doc = new PG({ ...clean, source: 'imported', verificationStatus: 'pending' });
    try {
      await doc.validate();
      report.valid += 1;
      if (!dryRun) {
        await doc.save();
        report.imported += 1;
      }
    } catch (err) {
      const messages = err.errors ? Object.values(err.errors).map((e) => `${e.path}: ${e.message}`) : [err.message];
      report.errors.push({ row: index + 1, name: record?.name, messages });
    }
  }
  return report;
}

async function main() {
  const file = process.argv.slice(2).find((arg) => !arg.startsWith('--'));
  if (!file) throw new Error('Usage: npm run import -- path/to/listings.json [--dry-run]');
  const records = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8'));
  const dryRun = process.argv.includes('--dry-run');

  await connectDB(config.mongoUri);
  const report = await importListings(records, { dryRun });
  console.log(`${dryRun ? '[dry run] ' : ''}Valid: ${report.valid}, imported: ${report.imported}, rejected: ${report.errors.length}`);
  report.errors.forEach((e) => console.log(`  ✖ row ${e.row} (${e.name || 'no name'}): ${e.messages.join('; ')}`));
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('✖ Import failed:', err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDB());
}

module.exports = { importListings };
