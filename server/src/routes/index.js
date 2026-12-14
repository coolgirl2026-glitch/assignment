// Mounts every route group under /api
const { Router } = require('express');

const router = Router();
router.use('/auth', require('./authRoutes'));
router.use('/pgs', require('./pgRoutes'));
router.use('/favourites', require('./favouriteRoutes'));
router.use('/admin', require('./adminRoutes'));

module.exports = router;
