/**
 * Create the first admin account:   npm run create-admin
 *
 * This script is the ONLY way to create an admin. The public register API
 * always creates normal users and ignores any "role" field sent to it.
 * Only someone with access to the server and its .env file can run this.
 *
 * Reads ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD from server/.env.
 * Safe to run twice: it won't create a duplicate.
 *
 * Options:
 *   --promote   if a normal user already has ADMIN_EMAIL, upgrade them to admin
 */
const config = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User } = require('../src/models');

// Admin passwords must be stronger than normal user passwords.
function checkAdminPassword(password) {
  const problems = [];
  if (!password || password.length < 12) problems.push('at least 12 characters');
  if (password && password.length > 72) problems.push('at most 72 characters');
  if (!/[a-z]/.test(password || '')) problems.push('a lowercase letter');
  if (!/[A-Z]/.test(password || '')) problems.push('an uppercase letter');
  if (!/\d/.test(password || '')) problems.push('a number');
  if (!/[^A-Za-z0-9]/.test(password || '')) problems.push('a symbol');
  if (/replace_with/i.test(password || '')) problems.push('a real value (not the .env.example placeholder)');
  return problems;
}

/**
 * Core logic, exported so the automated tests can call it directly.
 * Returns { status: 'created' | 'exists' | 'promoted', user }.
 */
async function createAdmin({ name, email, password, promote = false }) {
  if (!email || !name) throw new Error('ADMIN_NAME and ADMIN_EMAIL must be set in server/.env');

  const problems = checkAdminPassword(password);
  if (problems.length) throw new Error(`ADMIN_PASSWORD must contain ${problems.join(', ')}`);

  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    if (existing.role === 'admin') return { status: 'exists', user: existing };
    if (!promote) {
      throw new Error(
        `A normal user with email ${existing.email} already exists. ` +
          'Re-run with --promote to make them an admin.'
      );
    }
    existing.role = 'admin';
    await existing.save();
    return { status: 'promoted', user: existing };
  }

  const user = await User.create({ name, email, password, role: 'admin' });
  return { status: 'created', user };
}

async function main() {
  await connectDB(config.mongoUri);
  const { status, user } = await createAdmin({
    name: process.env.ADMIN_NAME,
    email: process.env.ADMIN_EMAIL,
    password: process.env.ADMIN_PASSWORD,
    promote: process.argv.includes('--promote'),
  });
  const messages = {
    created: 'Admin account created',
    exists: 'Admin account already exists (nothing changed)',
    promoted: 'Existing user promoted to admin',
  };
  console.log(`✔ ${messages[status]}: ${user.email}`);
  // The password is never printed.
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('✖ Could not create admin:', err.message);
      process.exitCode = 1;
    })
    .finally(() => disconnectDB());
}

module.exports = { createAdmin, checkAdminPassword };
