const { Router } = require('express');
const { dashboard, listAllPgs, setVerification, setAvailability } = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const { validate, allowFields, validateObjectIdParam } = require('../middleware/validate');
const { verificationRules, availabilityRules } = require('../validators');

const router = Router();
router.use(protect, authorize('admin')); // every route below: logged in (401) AND admin (403)

const checkId = validateObjectIdParam('id', 'PG id');

router.get('/dashboard', dashboard);
router.get('/pgs', listAllPgs);
router.patch('/pgs/:id/verification', checkId, allowFields(['status']), verificationRules, validate, setVerification);
router.patch('/pgs/:id/availability', checkId, allowFields(['availability']), availabilityRules, validate, setAvailability);

module.exports = router;
