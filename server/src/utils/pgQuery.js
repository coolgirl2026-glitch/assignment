/**
 * Turns URL query parameters into a safe MongoDB query.
 *
 *   /api/pgs?locality=Adyar,Velachery&maxRent=9000&facilities=wifi,ac&sort=rent_asc&page=2
 *      ↓ parsePgQuery()
 *   { filters: { locality: ['Adyar','Velachery'], maxRent: 9000, ... }, page: 2, ... }
 *      ↓ buildPgFilter()
 *   { locality: { $in: [...] }, monthlyRent: { $lte: 9000 }, facilities: { $all: ['wifi','ac'] } }
 *
 * Why hand-written instead of express-validator? In Express 5, `req.query` is
 * re-parsed on every access, so a validator cannot "clean" it in place. Here
 * we read it once, check every value, and only ever put known fields with
 * known types into the MongoDB filter, so user input can never inject operators.
 */
const mongoose = require('mongoose');
const {
  LOCALITIES,
  SHARING_TYPES,
  GENDER_PREFERENCES,
  FACILITIES,
  VERIFICATION_STATUSES,
  SOURCES,
} = require('./constants');

const SORTS = {
  rent_asc: { monthlyRent: 1, _id: 1 },
  rent_desc: { monthlyRent: -1, _id: 1 },
  newest: { createdAt: -1, _id: 1 },
  recently_updated: { lastUpdatedAt: -1, _id: 1 },
};
const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const MAX_IDS = 50;

// "a,b" or ?x=a&x=b  →  ['a', 'b']  (trimmed, de-duplicated)
function toList(value) {
  const values = Array.isArray(value) ? value : [value];
  return [...new Set(values.flatMap((v) => String(v).split(',')).map((v) => v.trim()).filter(Boolean))];
}

/**
 * @param {object} raw          req.query
 * @param {object} options      { admin: true } allows admin-only filters
 * @returns {{ value?: object, errors: Array<{field, message}> }}
 */
function parsePgQuery(raw = {}, { admin = false } = {}) {
  const errors = [];
  const filters = {};
  const has = (key) => raw[key] !== undefined && raw[key] !== '';

  const listParam = (key, allowed, label) => {
    if (!has(key)) return;
    const list = toList(raw[key]);
    const bad = list.filter((v) => !allowed.includes(v));
    if (bad.length) errors.push({ field: key, message: `Unknown ${label}: ${bad.join(', ')}` });
    else filters[key] = list;
  };

  const intParam = (key, { min, max }) => {
    if (!has(key)) return undefined;
    const str = String(raw[key]);
    const num = Number(str);
    if (!/^\d+$/.test(str) || num < min || num > max) {
      errors.push({ field: key, message: `${key} must be a whole number between ${min} and ${max}` });
      return undefined;
    }
    return num;
  };

  const boolParam = (key) => {
    if (!has(key)) return;
    if (raw[key] === 'true') filters[key] = true;
    else if (raw[key] === 'false') filters[key] = false;
    else errors.push({ field: key, message: `${key} must be "true" or "false"` });
  };

  // Keyword
  if (has('q')) {
    const q = String(raw.q).trim();
    if (q.length > 100) errors.push({ field: 'q', message: 'Search text cannot exceed 100 characters' });
    else if (q) filters.q = q;
  }

  listParam('locality', LOCALITIES, 'locality');
  listParam('sharingType', SHARING_TYPES, 'sharing type');
  listParam('facilities', FACILITIES, 'facility');
  listParam('gender', GENDER_PREFERENCES, 'gender preference');
  boolParam('food');
  boolParam('available');

  const minRent = intParam('minRent', { min: 0, max: 100000 });
  const maxRent = intParam('maxRent', { min: 0, max: 100000 });
  if (minRent !== undefined) filters.minRent = minRent;
  if (maxRent !== undefined) filters.maxRent = maxRent;
  if (minRent !== undefined && maxRent !== undefined && minRent > maxRent) {
    errors.push({ field: 'minRent', message: 'minRent cannot be greater than maxRent' });
  }

  if (has('ids')) {
    const ids = toList(raw.ids);
    if (ids.length > MAX_IDS) errors.push({ field: 'ids', message: `A maximum of ${MAX_IDS} ids is allowed` });
    else if (ids.some((id) => !mongoose.isValidObjectId(id) || String(new mongoose.Types.ObjectId(id)) !== id)) {
      errors.push({ field: 'ids', message: 'ids must be valid PG ids' });
    } else filters.ids = ids;
  }

  if (admin) {
    listParam('verificationStatus', VERIFICATION_STATUSES, 'verification status');
    listParam('source', SOURCES, 'source');
  } else {
    for (const key of ['verificationStatus', 'source']) {
      if (has(key)) errors.push({ field: key, message: `${key} filter is only available to admins` });
    }
  }

  let sort;
  if (has('sort')) {
    const allowed = [...Object.keys(SORTS), 'relevance'];
    if (!allowed.includes(raw.sort)) errors.push({ field: 'sort', message: `sort must be one of: ${allowed.join(', ')}` });
    else sort = raw.sort;
  }

  const page = intParam('page', { min: 1, max: 10000 }) || 1;
  const limit = intParam('limit', { min: 1, max: MAX_LIMIT }) || DEFAULT_LIMIT;

  if (errors.length) return { errors };
  return { value: { filters, sort, page, limit }, errors };
}

/** Converts validated filters into a MongoDB filter object. */
function buildPgFilter(filters) {
  const mongo = {};
  if (filters.q) mongo.$text = { $search: filters.q };
  if (filters.locality) mongo.locality = { $in: filters.locality };
  if (filters.sharingType) mongo.sharingType = { $in: filters.sharingType };
  // $all: the PG must have EVERY selected facility, not just one of them
  if (filters.facilities) mongo.facilities = { $all: filters.facilities };
  // "any" PGs accept everyone, so a "female" search should include them too
  if (filters.gender) mongo.genderPreference = { $in: [...new Set([...filters.gender, 'any'])] };
  if (filters.food !== undefined) mongo.foodAvailability = filters.food;
  if (filters.available !== undefined) mongo.availability = filters.available;
  if (filters.minRent !== undefined || filters.maxRent !== undefined) {
    mongo.monthlyRent = {};
    if (filters.minRent !== undefined) mongo.monthlyRent.$gte = filters.minRent;
    if (filters.maxRent !== undefined) mongo.monthlyRent.$lte = filters.maxRent;
  }
  if (filters.ids) mongo._id = { $in: filters.ids };
  if (filters.verificationStatus) mongo.verificationStatus = { $in: filters.verificationStatus };
  if (filters.source) mongo.source = { $in: filters.source };
  return mongo;
}

/**
 * Runs the paginated query. Used by GET /pgs, GET /pgs/search and GET /admin/pgs,
 * so filtering, sorting and pagination behave identically everywhere.
 */
async function findPgsPaginated(Model, { filters, sort, page, limit }, { defaultSort = 'newest', includeContact = false } = {}) {
  const filter = buildPgFilter(filters);
  const useRelevance = Boolean(filters.q) && (sort === 'relevance' || (!sort && defaultSort === 'relevance'));
  const sortKey = sort && sort !== 'relevance' ? sort : defaultSort === 'relevance' ? 'newest' : defaultSort;

  let query = Model.find(filter);
  if (useRelevance) {
    query = query.select({ score: { $meta: 'textScore' } }).sort({ score: { $meta: 'textScore' }, _id: 1 });
  } else {
    query = query.sort(SORTS[sortKey]);
  }
  if (includeContact) query = query.select('+contact');

  const [items, total] = await Promise.all([
    query.skip((page - 1) * limit).limit(limit),
    Model.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    pagination: { page, limit, total, totalPages, hasNextPage: page < totalPages, hasPrevPage: page > 1 },
  };
}

module.exports = { parsePgQuery, buildPgFilter, findPgsPaginated, toList, SORTS, MAX_LIMIT };
