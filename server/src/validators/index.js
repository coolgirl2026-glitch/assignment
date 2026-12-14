/**
 * Request body rules (express-validator).
 * Every rule checks the TYPE first (isString / isInt / isBoolean / isArray),
 * so values like { "$ne": null } or ["a"] can never slip into a string field.
 */
const { body } = require('express-validator');
const {
  LOCALITIES,
  SHARING_TYPES,
  GENDER_PREFERENCES,
  FACILITIES,
  VERIFICATION_STATUSES,
  SOURCES,
} = require('../utils/constants');

// ---------------------------------------------------------------- auth
const PASSWORD_RULE_MESSAGE = 'Password must be 8–72 characters and contain at least one letter and one number';

const registerRules = [
  body('name').isString().withMessage('Name is required').bail().trim()
    .isLength({ min: 2, max: 50 }).withMessage('Name must be 2–50 characters'),
  body('email').isString().withMessage('Email is required').bail().trim()
    .isEmail().withMessage('Please provide a valid email address').bail()
    .isLength({ max: 254 }).withMessage('Email is too long').toLowerCase(),
  body('password').isString().withMessage('Password is required').bail()
    .isLength({ min: 8, max: 72 }).withMessage(PASSWORD_RULE_MESSAGE).bail()
    .matches(/[A-Za-z]/).withMessage(PASSWORD_RULE_MESSAGE).bail()
    .matches(/\d/).withMessage(PASSWORD_RULE_MESSAGE),
];

const loginRules = [
  body('email').isString().withMessage('Email is required').bail().trim()
    .isEmail().withMessage('Please provide a valid email address').toLowerCase(),
  body('password').isString().withMessage('Password is required').bail()
    .isLength({ min: 1, max: 200 }).withMessage('Password is required'),
];

// ---------------------------------------------------------------- PG
const PG_FIELDS = [
  'name', 'description', 'locality', 'address', 'monthlyRent', 'deposit', 'sharingType',
  'genderPreference', 'facilities', 'foodAvailability', 'images', 'availability',
  'verificationStatus', 'source', 'houseRules', 'contact', 'showContact',
];

/**
 * Builds the PG rules. `partial: true` (for PUT) makes every field optional,
 * but any field that IS sent must still be valid.
 */
function pgRules({ partial = false } = {}) {
  const field = (name, requiredMessage) => {
    const chain = body(name);
    return partial ? chain.optional() : chain.exists({ values: 'null' }).withMessage(requiredMessage).bail();
  };
  const optional = (name) => body(name).optional();

  return [
    field('name', 'PG name is required').isString().withMessage('PG name must be text').bail().trim()
      .isLength({ min: 3, max: 100 }).withMessage('PG name must be 3–100 characters'),
    field('description', 'Description is required').isString().withMessage('Description must be text').bail().trim()
      .isLength({ min: 20, max: 2000 }).withMessage('Description must be 20–2000 characters'),
    field('locality', 'Locality is required').isString().bail().trim()
      .isIn(LOCALITIES).withMessage('Please choose a supported Chennai locality'),
    field('address', 'Address is required').isString().withMessage('Address must be text').bail().trim()
      .isLength({ min: 5, max: 300 }).withMessage('Address must be 5–300 characters'),
    field('monthlyRent', 'Monthly rent is required')
      .isInt({ min: 1000, max: 100000 }).withMessage('Monthly rent must be a whole number between 1000 and 100000').toInt(),
    field('deposit', 'Deposit is required')
      .isInt({ min: 0, max: 500000 }).withMessage('Deposit must be a whole number between 0 and 500000').toInt(),
    field('sharingType', 'Sharing type is required').isString().bail()
      .isIn(SHARING_TYPES).withMessage(`Sharing type must be one of: ${SHARING_TYPES.join(', ')}`),

    optional('genderPreference').isString().bail()
      .isIn(GENDER_PREFERENCES).withMessage(`Gender preference must be one of: ${GENDER_PREFERENCES.join(', ')}`),
    optional('facilities').isArray({ max: FACILITIES.length }).withMessage('Facilities must be a list'),
    body('facilities.*').isString().bail().isIn(FACILITIES).withMessage('Unknown facility'),
    optional('foodAvailability').isBoolean({ strict: true }).withMessage('foodAvailability must be true or false').toBoolean(),
    optional('availability').isBoolean({ strict: true }).withMessage('availability must be true or false').toBoolean(),
    optional('images').isArray({ max: 10 }).withMessage('Images must be a list of at most 10 URLs'),
    body('images.*').isString().bail().trim()
      .isURL({ protocols: ['https'], require_protocol: true }).withMessage('Each image must be a valid https:// URL'),
    optional('houseRules').isArray({ max: 20 }).withMessage('House rules must be a list of at most 20 items'),
    body('houseRules.*').isString().bail().trim()
      .isLength({ min: 1, max: 200 }).withMessage('Each house rule must be 1–200 characters'),
    optional('verificationStatus').isString().bail()
      .isIn(VERIFICATION_STATUSES).withMessage(`Verification status must be one of: ${VERIFICATION_STATUSES.join(', ')}`),
    // source can only be chosen when creating; the model makes it immutable after that
    partial
      ? body('source').not().exists().withMessage('Source cannot be changed after a listing is created')
      : optional('source').isString().bail().isIn(SOURCES).withMessage(`Source must be one of: ${SOURCES.join(', ')}`),
    optional('showContact').isBoolean({ strict: true }).withMessage('showContact must be true or false').toBoolean(),
    optional('contact').isObject({ strict: true }).withMessage('Contact must be an object'),
    body('contact').optional().custom((value) => {
      const extra = Object.keys(value || {}).filter((k) => !['name', 'phone', 'email'].includes(k));
      if (extra.length) throw new Error(`Unknown contact field: ${extra.join(', ')}`);
      return true;
    }),
    optional('contact.name').isString().bail().trim().isLength({ max: 100 }).withMessage('Contact name is too long'),
    optional('contact.phone').isString().bail().trim()
      .matches(/^(\+91[\s-]?)?[6-9]\d{9}$/).withMessage('Phone must be a valid 10-digit Indian mobile number'),
    optional('contact.email').isString().bail().trim().isEmail().withMessage('Contact email is invalid').toLowerCase(),
  ];
}

// ---------------------------------------------------------------- favourites & admin
const favouriteRules = [
  body('pgId').isString().withMessage('pgId is required').bail()
    .isMongoId().withMessage('pgId must be a valid PG id'),
];

const verificationRules = [
  body('status').isString().withMessage('status is required').bail()
    .isIn(VERIFICATION_STATUSES).withMessage(`status must be one of: ${VERIFICATION_STATUSES.join(', ')}`),
];

const availabilityRules = [
  body('availability').isBoolean({ strict: true }).withMessage('availability must be true or false').toBoolean(),
];

module.exports = {
  registerRules,
  loginRules,
  pgRules,
  PG_FIELDS,
  favouriteRules,
  verificationRules,
  availabilityRules,
};
