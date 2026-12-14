/**
 * Central place to read environment variables.
 *
 * Why: process.env values are always strings (or undefined). Reading them in one
 * place lets us (1) fail fast with a clear message when something is missing,
 * and (2) convert them to the right types once, instead of all over the code.
 */
const path = require('path');
const dotenv = require('dotenv');

// Load server/.env no matter which folder the command is run from.
// In tests, NODE_ENV=test is set by Jest and tests provide their own values.
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';
const isTest = NODE_ENV === 'test';

function required(name) {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
        'Copy server/.env.example to server/.env and fill it in.'
    );
  }
  return value.trim();
}

// "7d" → milliseconds. Supports s (seconds), m (minutes), h (hours), d (days).
function durationToMs(value, name) {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error(`${name} must look like 30m, 12h or 7d (got "${value}")`);
  const unit = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]];
  return Number(match[1]) * unit;
}

function readConfig() {
  const jwtSecret = required('JWT_SECRET');
  if (jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long. Generate one with the command in .env.example.');
  }
  // The placeholder in .env.example is public (it's in the repo), so anyone could
  // use it to forge login tokens. Refuse to start with it in every environment.
  if (/^replace_with/i.test(jwtSecret)) {
    throw new Error('JWT_SECRET is still the placeholder from .env.example. Generate a real one with the command in that file.');
  }

  const clientUrls = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((url) => url.trim().replace(/\/$/, ''))
    .filter(Boolean);
  // In production the login cookie is Secure (HTTPS only), so an http:// frontend could never log in.
  if (isProduction && clientUrls.some((url) => !url.startsWith('https://'))) {
    throw new Error('In production every CLIENT_URL must start with https:// (e.g. https://stayfinder.vercel.app).');
  }

  // How many proxies sit in front of Express. Render adds 1; a Vercel rewrite in
  // front of Render adds another (so 2). Express uses this to find the real
  // client IP for rate limiting. Default: 1 in production, 0 (off) locally.
  const trustProxy = process.env.TRUST_PROXY === undefined ? (isProduction ? 1 : 0) : Number(process.env.TRUST_PROXY);
  if (!Number.isInteger(trustProxy) || trustProxy < 0 || trustProxy > 5) {
    throw new Error('TRUST_PROXY must be a whole number from 0 to 5.');
  }

  return Object.freeze({
    nodeEnv: NODE_ENV,
    isProduction,
    isTest,
    port: Number(process.env.PORT) || 5000,
    mongoUri: required('MONGODB_URI'),
    jwtSecret,
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    // The cookie expires at the same time as the token inside it.
    jwtExpiresInMs: durationToMs(process.env.JWT_EXPIRES_IN || '7d', 'JWT_EXPIRES_IN'),
    // One or more allowed frontend origins, comma-separated.
    clientUrls,
    trustProxy,
    // bcrypt "cost": each +1 doubles hashing time. 12 is a good production default;
    // tests use a lower value so the suite stays fast.
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS) || (isTest ? 4 : 12),
    cookieName: 'sf_token',
    // Max login/register attempts per IP per 15 minutes (brute-force protection).
    authRateLimit: Number(process.env.AUTH_RATE_LIMIT) || (isTest ? 1000 : 10),
    // Max requests to the whole API per IP per 15 minutes (basic abuse protection).
    apiRateLimit: Number(process.env.API_RATE_LIMIT) || (isTest ? 100000 : 600),
  });
}

module.exports = readConfig();
