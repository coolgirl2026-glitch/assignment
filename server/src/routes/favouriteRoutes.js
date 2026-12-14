const { Router } = require('express');
const { listFavourites, addFavourite, removeFavourite } = require('../controllers/favouriteController');
const { protect } = require('../middleware/auth');
const { validate, allowFields, validateObjectIdParam } = require('../middleware/validate');
const { favouriteRules } = require('../validators');

const router = Router();
router.use(protect); // every favourites route requires login

router.get('/', listFavourites);
router.post('/', allowFields(['pgId']), favouriteRules, validate, addFavourite);
router.delete('/:id', validateObjectIdParam('id', 'PG id'), removeFavourite);

module.exports = router;
