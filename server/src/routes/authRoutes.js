const { Router } = require('express');
const { register, login, logout, me } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate, allowFields } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimit');
const { registerRules, loginRules } = require('../validators');

const router = Router();

// Request flow: rate limit → reject unknown fields (e.g. "role") → validate → controller
router.post('/register', authLimiter, allowFields(['name', 'email', 'password']), registerRules, validate, register);
router.post('/login', authLimiter, allowFields(['email', 'password']), loginRules, validate, login);
router.post('/logout', logout);
router.get('/me', protect, me);

module.exports = router;
