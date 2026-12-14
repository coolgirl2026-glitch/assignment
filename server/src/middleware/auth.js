/**
 * Authentication & authorization middleware.
 *
 *   protect          → must be logged in (else 401). Sets req.user.
 *   optionalAuth     → sets req.user if logged in, otherwise continues as a guest.
 *   authorize(roles) → must have one of the roles (else 403). Use after protect.
 *
 * Authentication = WHO are you? (401 if we can't tell)
 * Authorization  = WHAT may you do? (403 if you're known but not allowed)
 */
const config = require('../config/env');
const ApiError = require('../utils/ApiError');
const { verifyToken, clearAuthCookie } = require('../utils/authCookie');
const { User } = require('../models');

async function userFromRequest(req) {
  const token = req.cookies?.[config.cookieName];
  if (!token) return null;

  const payload = verifyToken(token); // throws if tampered with or expired
  // Always re-load the user from the database instead of trusting the token's
  // role: if an admin is demoted or a user deleted, it takes effect immediately.
  const user = await User.findById(payload.sub);
  return user || null;
}

async function protect(req, res, next) {
  let user;
  try {
    user = await userFromRequest(req);
  } catch (err) {
    clearAuthCookie(res); // remove the broken/expired cookie from the browser
    throw err; // errorHandler turns JWT errors into 401
  }
  if (!user) {
    if (req.cookies?.[config.cookieName]) clearAuthCookie(res);
    throw ApiError.unauthorized('Please log in to continue');
  }
  req.user = user;
  next();
}

async function optionalAuth(req, res, next) {
  try {
    req.user = (await userFromRequest(req)) || undefined;
  } catch {
    req.user = undefined; // an invalid cookie just means "guest" here
  }
  next();
}

function authorize(...roles) {
  return function checkRole(req, res, next) {
    if (!req.user) throw ApiError.unauthorized('Please log in to continue');
    if (!roles.includes(req.user.role)) throw ApiError.forbidden();
    next();
  };
}

module.exports = { protect, optionalAuth, authorize };
