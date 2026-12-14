/**
 * PG listings controller.
 *
 * Public:  list, search, get one
 * Admin:   create, update, delete   (protected in routes/pgRoutes.js)
 */
const { matchedData } = require('express-validator');
const { PG } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { parsePgQuery, findPgsPaginated } = require('../utils/pgQuery');

/**
 * Contact details rule ("only when permitted"):
 *   - admins always see them
 *   - logged-in users see them only if the listing has showContact = true
 *   - guests never see them
 */
function canSeeContact(pg, viewer) {
  if (!viewer) return false;
  if (viewer.role === 'admin') return true;
  return pg.showContact === true;
}

function toPublicJson(pg, viewer) {
  const json = pg.toJSON();
  if (!canSeeContact(pg, viewer)) delete json.contact;
  delete json.score; // internal text-search relevance score
  return json;
}

// matchedData() can include keys whose value is undefined (e.g. a rule that
// checks a field is NOT sent). Drop them so they never reach the database.
function validatedBody(req) {
  const data = matchedData(req, { locations: ['body'] });
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

function parseQueryOrThrow(req, options) {
  const { value, errors } = parsePgQuery(req.query, options);
  if (errors.length) throw ApiError.badRequest('Invalid query parameters', errors);
  return value;
}

// GET /api/pgs
async function listPgs(req, res) {
  const params = parseQueryOrThrow(req);
  const { items, pagination } = await findPgsPaginated(PG, params, { defaultSort: 'newest' });
  return sendSuccess(res, { data: items.map((pg) => toPublicJson(pg)), pagination });
}

// GET /api/pgs/search?q=...   (keyword required, sorted by relevance by default)
async function searchPgs(req, res) {
  const params = parseQueryOrThrow(req);
  if (!params.filters.q) {
    throw ApiError.badRequest('Invalid query parameters', [{ field: 'q', message: 'Search text (q) is required' }]);
  }
  const { items, pagination } = await findPgsPaginated(PG, params, { defaultSort: 'relevance' });
  return sendSuccess(res, { data: items.map((pg) => toPublicJson(pg)), pagination });
}

// GET /api/pgs/:id
async function getPg(req, res) {
  const pg = await PG.findById(req.params.id).select('+contact');
  if (!pg) throw ApiError.notFound('PG not found');
  return sendSuccess(res, { data: toPublicJson(pg, req.user) });
}

// POST /api/pgs  (admin)
async function createPg(req, res) {
  const data = validatedBody(req);
  // Admin-created listings default to source "admin-entered".
  const pg = await PG.create({ source: 'admin-entered', ...data });
  const created = await PG.findById(pg._id).select('+contact');
  return sendSuccess(res, { status: 201, message: 'PG created', data: toPublicJson(created, req.user) });
}

// PUT /api/pgs/:id  (admin): updates only the fields that were sent
async function updatePg(req, res) {
  const pg = await PG.findById(req.params.id).select('+contact');
  if (!pg) throw ApiError.notFound('PG not found');

  const data = validatedBody(req);
  if (Object.keys(data).length === 0) throw ApiError.badRequest('Provide at least one field to update');

  pg.set(data);
  await pg.save(); // save() runs all validators and hooks (demo rule, freshness dates)
  return sendSuccess(res, { message: 'PG updated', data: toPublicJson(pg, req.user) });
}

// DELETE /api/pgs/:id  (admin)
async function deletePg(req, res) {
  const pg = await PG.findById(req.params.id);
  if (!pg) throw ApiError.notFound('PG not found');
  await pg.deleteOne(); // the model hook also deletes favourites of this PG
  return sendSuccess(res, { message: 'PG deleted', data: { _id: pg._id } });
}

module.exports = { listPgs, searchPgs, getPg, createPg, updatePg, deletePg, toPublicJson, parseQueryOrThrow };
