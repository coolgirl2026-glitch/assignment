/**
 * Central error handler: the LAST middleware in app.js.
 *
 * In Express 5, an error thrown (or a rejected promise) inside any route
 * handler is forwarded here automatically. One function turns every kind of
 * error into a consistent JSON response with the right HTTP status code.
 */
const mongoose = require('mongoose');
const config = require('../config/env');
const ApiError = require('../utils/ApiError');

function normalise(err) {
  if (err instanceof ApiError) return err;

  // Schema validation failed (e.g. rent below minimum, unknown locality)
  if (err instanceof mongoose.Error.ValidationError) {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return new ApiError(400, 'Validation failed', errors);
  }

  // A value couldn't be converted to the schema type, e.g. "abc" as an ObjectId
  if (err instanceof mongoose.Error.CastError) {
    return new ApiError(400, `Invalid value for ${err.path}`, [
      { field: err.path, message: `Invalid ${err.kind === 'ObjectId' ? 'id' : err.kind}` },
    ]);
  }

  // Unique index violation (duplicate email, duplicate favourite)
  if (err && err.code === 11000) {
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0] || 'field';
    return new ApiError(409, `A record with this ${field} already exists`, [
      { field, message: 'Already exists' },
    ]);
  }

  // JWT problems (bad signature, expired) → not authenticated
  if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    return new ApiError(401, err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid authentication token');
  }

  // express.json() could not parse the body
  if (err && err.type === 'entity.parse.failed') return new ApiError(400, 'Malformed JSON in request body');
  if (err && err.type === 'entity.too.large') return new ApiError(413, 'Request body is too large');

  // Anything else is a bug or an outage: 500
  const unknown = new ApiError(500, 'Something went wrong on the server');
  unknown.original = err;
  return unknown;
}

// Express recognises error handlers by their 4 parameters, so `next` must stay.
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const apiError = normalise(err);

  if (apiError.statusCode >= 500 && !config.isTest) {
    console.error('[error]', req.method, req.originalUrl, apiError.original || err);
  }

  const body = { success: false, message: apiError.message };
  if (apiError.errors) body.errors = apiError.errors;
  // Stack traces help while developing but leak internals in production.
  if (!config.isProduction && apiError.statusCode >= 500 && apiError.original) {
    body.debug = apiError.original.message;
  }

  res.status(apiError.statusCode).json(body);
}

module.exports = errorHandler;
