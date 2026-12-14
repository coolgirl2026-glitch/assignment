/**
 * MongoDB connection helpers (Mongoose).
 *
 * mongoose.connect() opens a connection pool to MongoDB Atlas. Every model
 * (PG, User, Favourite) then uses this shared connection automatically.
 */
const mongoose = require('mongoose');

// Global safety settings, applied before any model is used:
// - strictQuery: filters on fields that are not in the schema are dropped
//   instead of being sent to MongoDB.
// - runValidators: update queries (findOneAndUpdate, updateOne, ...) run the
//   schema validators too. By default Mongoose only validates on save().
mongoose.set('strictQuery', true);
mongoose.set('runValidators', true);

// Keep automated test output clean; log normally everywhere else.
const quiet = process.env.NODE_ENV === 'test';
const log = (...args) => !quiet && console.log(...args);
const warn = (...args) => !quiet && console.warn(...args);

let listenersAdded = false;

async function connectDB(uri) {
  if (!uri) throw new Error('connectDB: a MongoDB connection string is required');

  if (!listenersAdded) {
    mongoose.connection.on('disconnected', () => warn('[db] MongoDB disconnected'));
    mongoose.connection.on('reconnected', () => log('[db] MongoDB reconnected'));
    mongoose.connection.on('error', (err) => warn('[db] MongoDB error:', err.message));
    listenersAdded = true;
  }

  await mongoose.connect(uri, {
    // Fail after 10s instead of hanging when Atlas is unreachable
    // (wrong URI, IP not allowed in Network Access, no internet...).
    serverSelectionTimeoutMS: 10000,
  });

  const { host, name } = mongoose.connection;
  log(`[db] Connected to MongoDB: host=${host} database=${name}`);
  return mongoose.connection;
}

async function disconnectDB() {
  await mongoose.connection.close();
}

/** Human-readable connection state, used by GET /api/health. */
function dbStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}

module.exports = { connectDB, disconnectDB, dbStatus };
