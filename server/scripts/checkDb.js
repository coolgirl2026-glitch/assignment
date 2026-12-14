/**
 * Database connection check:  npm run db:check
 *
 * Connects with MONGODB_URI from server/.env, pings the server, and does a
 * write → read → delete round trip in a temporary collection, so you know the
 * database user has read AND write permission. Prints nothing secret.
 */
const mongoose = require('mongoose');
const config = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');

async function main() {
  console.log('Checking MongoDB connection...');
  await connectDB(config.mongoUri);

  const db = mongoose.connection.db;
  const ping = await db.admin().command({ ping: 1 });
  console.log(`  ✔ ping: ${ping.ok === 1 ? 'ok' : JSON.stringify(ping)}`);

  const { version } = await db.admin().command({ buildInfo: 1 });
  console.log(`  ✔ MongoDB server version: ${version}`);

  const tmp = db.collection('_connection_check');
  const { insertedId } = await tmp.insertOne({ checkedAt: new Date() });
  const found = await tmp.findOne({ _id: insertedId });
  await tmp.drop();
  console.log(`  ✔ write/read/delete: ${found ? 'ok' : 'FAILED (document not found)'}`);

  const collections = (await db.listCollections().toArray()).map((c) => c.name);
  console.log(`  ✔ collections in "${db.databaseName}": ${collections.length ? collections.join(', ') : '(none yet)'}`);
}

main()
  .then(() => console.log('Database connection check passed.'))
  .catch((err) => {
    console.error('\n✖ Database connection check FAILED:', err.message);
    console.error(
      '  Common causes: wrong username/password in MONGODB_URI, your IP is not in ' +
        'Atlas > Network Access, or the cluster is paused.'
    );
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());
