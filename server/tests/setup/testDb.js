/**
 * Runs inside every test file. Each file gets its OWN database name, and every
 * collection is emptied after each test, so tests can't affect each other.
 */
const mongoose = require('mongoose');
const { connectDB } = require('../../src/config/db');
const models = require('../../src/models');

beforeAll(async () => {
  const base = process.env.MONGODB_URI.replace(/\/[^/]*$/, '');
  const dbName = `test_${process.env.JEST_WORKER_ID}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await connectDB(`${base}/${dbName}`);
  // Build indexes (unique email, unique favourite, text search) before tests run.
  await Promise.all(Object.values(models).map((model) => model.init()));
});

afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
});
