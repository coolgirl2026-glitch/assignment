/**
 * Slows down password guessing: each IP address may make a limited number of
 * login/register attempts per 15 minutes. Extra attempts get HTTP 429.
 */
const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.authRateLimit,
  standardHeaders: 'draft-8', // tells clients when they can retry
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please try again in 15 minutes.' },
});

// A generous limit for every API request, so one client can't flood the server.
// Normal browsing makes a few requests per page, far below this.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.apiRateLimit,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please slow down and try again shortly.' },
});

module.exports = { authLimiter, apiLimiter };
