/**
 * Every successful response has the same shape, so the frontend can always
 * read `response.data.data`:
 *   { success: true, data: ..., pagination?: {...}, message?: "..." }
 */
function sendSuccess(res, { status = 200, data = null, message, pagination } = {}) {
  const body = { success: true };
  if (message) body.message = message;
  body.data = data;
  if (pagination) body.pagination = pagination;
  return res.status(status).json(body);
}

module.exports = { sendSuccess };
