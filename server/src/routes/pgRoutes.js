const { Router } = require('express');
const { listPgs, searchPgs, getPg, createPg, updatePg, deletePg } = require('../controllers/pgController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { validate, allowFields, validateObjectIdParam } = require('../middleware/validate');
const { pgRules, PG_FIELDS } = require('../validators');

const router = Router();
const adminOnly = [protect, authorize('admin')];
const checkId = validateObjectIdParam('id', 'PG id');

// Public
router.get('/', listPgs);
router.get('/search', searchPgs); // must come BEFORE '/:id', or "search" would be treated as an id
router.get('/:id', checkId, optionalAuth, getPg); // optionalAuth: contact shown only if permitted

// Admin only: checked on the server, not just hidden in the UI
router.post('/', adminOnly, allowFields(PG_FIELDS), pgRules(), validate, createPg);
router.put('/:id', adminOnly, checkId, allowFields(PG_FIELDS), pgRules({ partial: true }), validate, updatePg);
router.delete('/:id', adminOnly, checkId, deletePg);

module.exports = router;
