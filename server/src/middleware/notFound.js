const ApiError = require('../utils/ApiError');

/** Runs when no route matched: turns it into a JSON 404 instead of Express's HTML page. */
function notFound(req, res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

module.exports = notFound;
