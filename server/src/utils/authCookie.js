/**
 * JWT + cookie helpers.
 *
 * The token is NEVER sent in a response body: it only travels inside an
 * httpOnly cookie, which JavaScript in the browser cannot read.
 */
const jwt = require('jsonwebtoken');
const config = require('../config/env');

function signToken(user) {
  // `sub` (subject) is the standard JWT claim for "who this token is about".
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
  });
}

function verifyToken(token) {
  // Pinning the algorithm prevents "alg: none" / algorithm-confusion attacks.
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}

function cookieOptions() {
  return {
    httpOnly: true, // not readable by JavaScript → safe from XSS token theft
    secure: config.isProduction, // HTTPS-only in production
    sameSite: 'lax', // not sent on cross-site POST/PUT/PATCH/DELETE → CSRF protection
    path: '/',
  };
}

function setAuthCookie(res, user) {
  res.cookie(config.cookieName, signToken(user), { ...cookieOptions(), maxAge: config.jwtExpiresInMs });
}

function clearAuthCookie(res) {
  res.clearCookie(config.cookieName, cookieOptions());
}

module.exports = { signToken, verifyToken, setAuthCookie, clearAuthCookie };
