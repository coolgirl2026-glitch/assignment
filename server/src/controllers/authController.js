/**
 * Auth controller: register, login, logout, me.
 *
 * After register/login, the JWT is placed in an httpOnly cookie. The JSON
 * response only contains the public user profile, never the token or password.
 */
const bcrypt = require('bcryptjs');
const { matchedData } = require('express-validator');
const { User } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { setAuthCookie, clearAuthCookie } = require('../utils/authCookie');

const publicUser = (user) => ({ _id: user._id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt });

// A real bcrypt hash used when the email doesn't exist, so a login for an unknown
// email takes as long as a wrong password. Otherwise an attacker could time
// responses to discover which emails have accounts.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

// POST /api/auth/register
async function register(req, res) {
  const { name, email, password } = matchedData(req, { locations: ['body'] });

  if (await User.exists({ email })) throw ApiError.conflict('An account with this email already exists');

  // role is deliberately NOT passed: every self-registered account is a "user".
  const user = await User.create({ name, email, password });
  setAuthCookie(res, user);
  return sendSuccess(res, { status: 201, message: 'Account created', data: { user: publicUser(user) } });
}

// POST /api/auth/login
async function login(req, res) {
  const { email, password } = matchedData(req, { locations: ['body'] });

  const user = await User.findOne({ email }).select('+password');
  const passwordOk = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH).then(() => false);

  // Same message for "no such email" and "wrong password" (don't reveal which).
  if (!passwordOk) throw ApiError.unauthorized('Invalid email or password');

  setAuthCookie(res, user);
  return sendSuccess(res, { message: 'Logged in', data: { user: publicUser(user) } });
}

// POST /api/auth/logout
function logout(req, res) {
  clearAuthCookie(res);
  return sendSuccess(res, { message: 'Logged out' });
}

// GET /api/auth/me  (protected)
function me(req, res) {
  return sendSuccess(res, { data: { user: publicUser(req.user) } });
}

module.exports = { register, login, logout, me, publicUser };
