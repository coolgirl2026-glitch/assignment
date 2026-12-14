/**
 * Entry point: connect to MongoDB first, THEN start accepting HTTP requests.
 * If the database is unreachable, the server exits with a clear error instead
 * of running "half-alive" and failing on every request.
 */
const config = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
require('./models'); // register all models (and build their indexes) at startup
const app = require('./app');

async function start() {
  await connectDB(config.mongoUri);

  const server = app.listen(config.port, () => {
    console.log(`[server] StayFinder API running on http://localhost:${config.port} (${config.nodeEnv})`);
  });

  // Graceful shutdown: finish in-flight requests, then close the DB connection.
  const shutdown = (signal) => {
    console.log(`[server] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown); // Ctrl+C
  process.on('SIGTERM', shutdown); // hosting platform stopping the app
}

start().catch((err) => {
  console.error('[server] Failed to start:', err.message);
  process.exit(1);
});
