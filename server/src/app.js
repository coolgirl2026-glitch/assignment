/**
 * Builds the Express application: middleware, routes and error handling.
 *
 * It does NOT start listening or connect to MongoDB. server.js does that.
 * Keeping them separate lets the automated tests import the app and send
 * requests to it with Supertest, without opening a real network port.
 *
 * Order matters: each request flows top-to-bottom through this file.
 */
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const config = require('./config/env');
const { dbStatus } = require('./config/db');
const { sendSuccess } = require('./utils/response');
const { verifyOrigin, requireJson, rejectMongoOperators } = require('./middleware/security');
const { apiLimiter } = require('./middleware/rateLimit');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Behind Render (and a Vercel rewrite) the real client IP is in X-Forwarded-For.
// TRUST_PROXY says how many proxy hops to trust (see config/env.js), so rate
// limiting counts real visitors instead of the proxy's IP.
if (config.trustProxy > 0) app.set('trust proxy', config.trustProxy);
app.disable('x-powered-by'); // don't advertise "Express" to attackers

// 1. Security headers (X-Content-Type-Options, X-Frame-Options, ...)
app.use(helmet());

// 2. CORS: which websites may call this API from a browser.
//    credentials: true allows the browser to send/receive our auth cookie.
app.use(
  cors({
    origin(origin, callback) {
      // Non-browser clients (no Origin) and our own frontend are allowed.
      if (!origin || config.clientUrls.includes(origin)) return callback(null, true);
      return callback(null, false); // browser will block the response
    },
    credentials: true,
  })
);

// 3. CSRF protections for cookie auth (explained in middleware/security.js)
app.use(verifyOrigin);
app.use(requireJson);

// 4. Body & cookie parsing. The size limit stops huge payloads from exhausting memory.
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(rejectMongoOperators);

// 5. Request logging in development: "GET /api/pgs 200 12 ms"
if (config.nodeEnv === 'development') app.use(morgan('dev'));

// 6. API responses can contain personal data (your account, favourites, contact
//    details), so tell browsers and CDNs (e.g. Vercel's edge) never to cache them.
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// 7. General rate limit for the whole API (login/register have a stricter one).
app.use('/api', apiLimiter);

// ---- Routes ---------------------------------------------------------------------
app.get('/api/health', (req, res) => {
  const db = dbStatus();
  const healthy = db === 'connected';
  return sendSuccess(res, {
    status: healthy ? 200 : 503,
    data: { status: healthy ? 'ok' : 'degraded', database: db, uptimeSeconds: Math.round(process.uptime()) },
  });
});

app.use('/api', require('./routes'));

// ---- Errors (must be last) ------------------------------------------------------
app.use(notFound);
app.use(errorHandler);

module.exports = app;
