/**
 * Request-level security checks that protect cookie-based authentication.
 *
 * WHY THIS IS NEEDED (CSRF): the login cookie is sent by the browser
 * automatically. If a malicious site could make your browser send a POST to
 * our API, the cookie would ride along and the request would run "as you".
 * That attack is called Cross-Site Request Forgery. We block it in layers:
 *
 *   1. SameSite=Lax cookie (see auth code): browsers don't attach the cookie
 *      to cross-site POST/PUT/PATCH/DELETE requests at all.
 *   2. verifyOrigin (below): for state-changing methods, the browser's Origin
 *      header must be our own frontend. Browsers always send Origin on these
 *      requests and JavaScript cannot fake it.
 *   3. requireJson (below): bodies must be JSON. An HTML <form> on another site
 *      cannot send application/json without the browser first asking our CORS
 *      policy for permission (a "preflight"), which we deny.
 *   4. GET requests never change data, so they are safe to allow cross-site.
 */
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function originOf(req) {
  if (req.get('origin')) return req.get('origin');
  const referer = req.get('referer');
  if (!referer) return null;
  try {
    return new URL(referer).origin;
  } catch {
    return 'invalid';
  }
}

function verifyOrigin(req, res, next) {
  if (!UNSAFE_METHODS.has(req.method)) return next();

  const origin = originOf(req);
  // No Origin/Referer at all = not a browser (Postman, curl, tests). A CSRF
  // attack needs a victim's browser, which always sends Origin, so this is safe.
  if (origin === null) return next();

  if (!config.clientUrls.includes(origin)) {
    return next(ApiError.forbidden('Request origin is not allowed'));
  }
  return next();
}

function requireJson(req, res, next) {
  const hasBody = Number(req.get('content-length') || 0) > 0 || req.get('transfer-encoding');
  if (UNSAFE_METHODS.has(req.method) && hasBody && !req.is('application/json')) {
    return next(new ApiError(415, 'Content-Type must be application/json'));
  }
  return next();
}

/**
 * Blocks MongoDB operator injection, e.g. a login body of
 *   { "email": { "$ne": null }, "password": "x" }
 * which could otherwise turn into "match any user". Any key starting with "$"
 * or containing "." anywhere in the body is rejected with 400.
 * (Express 5 parses query strings without nesting, so ?a[$ne]=1 is
 * already harmless there. Validators also check every field's type.)
 */
function hasOperatorKey(value, depth = 0) {
  if (depth > 10) return true; // absurdly deep nesting is suspicious too
  if (Array.isArray(value)) return value.some((v) => hasOperatorKey(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.keys(value).some(
      (key) => key.startsWith('$') || key.includes('.') || hasOperatorKey(value[key], depth + 1)
    );
  }
  return false;
}

function rejectMongoOperators(req, res, next) {
  if (req.body && hasOperatorKey(req.body)) {
    return next(ApiError.badRequest('Request body contains forbidden characters in field names'));
  }
  return next();
}

module.exports = { verifyOrigin, requireJson, rejectMongoOperators, hasOperatorKey };
