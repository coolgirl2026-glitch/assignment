/**
 * Validation helpers.
 *
 * Routes list express-validator rules, then `validate` checks the result:
 *   router.post('/', pgCreateRules, validate, createPg)
 * If any rule failed → 400 with one message per field. Controllers then use
 * matchedData(req) so they only ever see fields that passed validation.
 */
const mongoose = require('mongoose');
const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

function validate(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const errors = result.array({ onlyFirstError: true }).map((e) => ({ field: e.path, message: e.msg }));
  throw ApiError.badRequest('Validation failed', errors);
}

/**
 * Rejects any body field that is not in the allowed list, e.g. someone sending
 * { "role": "admin" } to the register endpoint gets a clear 400, not silence.
 */
function allowFields(allowed) {
  return function onlyAllowedFields(req, res, next) {
    const body = req.body;
    if (body === undefined) return next(); // no body; field rules will report what's missing
    if (body === null || typeof body !== 'object' || Array.isArray(body)) {
      throw ApiError.badRequest('Request body must be a JSON object');
    }
    const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
    if (unknown.length) {
      throw ApiError.badRequest(
        'Validation failed',
        unknown.map((field) => ({ field, message: 'This field is not allowed' }))
      );
    }
    next();
  };
}

/** 400 for a malformed :id in the URL, before touching the database. */
function validateObjectIdParam(name = 'id', label = 'id') {
  return function checkId(req, res, next) {
    if (!mongoose.isValidObjectId(req.params[name]) || !/^[a-f\d]{24}$/i.test(req.params[name])) {
      throw ApiError.badRequest(`Invalid ${label}`, [{ field: name, message: `Invalid ${label}` }]);
    }
    next();
  };
}

module.exports = { validate, allowFields, validateObjectIdParam };
