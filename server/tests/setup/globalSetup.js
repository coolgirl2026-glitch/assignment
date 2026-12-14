/**
 * Runs ONCE before all test files: starts a throwaway in-memory MongoDB.
 * Tests never touch your real Atlas database.
 * (First run downloads a mongod binary, ~100 MB, and caches it.)
 */
const { MongoMemoryServer } = require('mongodb-memory-server');

module.exports = async function globalSetup() {
  const mongod = await MongoMemoryServer.create();
  globalThis.__MONGOD__ = mongod;

  // These override anything in server/.env (dotenv never overwrites existing vars).
  process.env.NODE_ENV = 'test';
  process.env.MONGODB_URI = mongod.getUri();
  process.env.JWT_SECRET = 'test-only-secret-that-is-at-least-32-characters-long';
  process.env.CLIENT_URL = 'http://localhost:5173';
};
