/**
 * Admin-only controller (routes are protected by protect + authorize('admin')).
 */
const { matchedData } = require('express-validator');
const { PG } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { findPgsPaginated } = require('../utils/pgQuery');
const { parseQueryOrThrow, toPublicJson } = require('./pgController');
const { VERIFICATION_STATUSES } = require('../utils/constants');

// GET /api/admin/dashboard
// One aggregation pass computes all the numbers inside MongoDB, instead of
// downloading every listing and counting in JavaScript.
async function dashboard(req, res) {
  const [result] = await PG.aggregate([
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              total: { $sum: 1 },
              available: { $sum: { $cond: ['$availability', 1, 0] } },
              // Demo listings are never counted as verified.
              verified: {
                $sum: {
                  $cond: [{ $and: [{ $eq: ['$verificationStatus', 'verified'] }, { $ne: ['$source', 'demo'] }] }, 1, 0],
                },
              },
              demo: { $sum: { $cond: [{ $eq: ['$source', 'demo'] }, 1, 0] } },
              averageRent: { $avg: '$monthlyRent' },
              minRent: { $min: '$monthlyRent' },
              maxRent: { $max: '$monthlyRent' },
            },
          },
        ],
        byVerificationStatus: [{ $group: { _id: '$verificationStatus', count: { $sum: 1 } } }],
        byLocality: [{ $group: { _id: '$locality', count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } }],
      },
    },
  ]);

  const t = result.totals[0] || { total: 0, available: 0, verified: 0, demo: 0, averageRent: null, minRent: null, maxRent: null };
  const byStatus = Object.fromEntries(VERIFICATION_STATUSES.map((s) => [s, 0]));
  result.byVerificationStatus.forEach(({ _id, count }) => { byStatus[_id] = count; });

  return sendSuccess(res, {
    data: {
      totalListings: t.total,
      availableListings: t.available,
      unavailableListings: t.total - t.available,
      verifiedListings: t.verified,
      demoListings: t.demo,
      averageMonthlyRent: t.averageRent === null ? 0 : Math.round(t.averageRent),
      minMonthlyRent: t.minRent || 0,
      maxMonthlyRent: t.maxRent || 0,
      byVerificationStatus: byStatus,
      byLocality: result.byLocality.map(({ _id, count }) => ({ locality: _id, count })),
    },
  });
}

// GET /api/admin/pgs: all listings with contact details and admin-only filters
async function listAllPgs(req, res) {
  const params = parseQueryOrThrow(req, { admin: true });
  const { items, pagination } = await findPgsPaginated(PG, params, { defaultSort: 'recently_updated', includeContact: true });
  return sendSuccess(res, { data: items.map((pg) => toPublicJson(pg, req.user)), pagination });
}

async function loadPg(id) {
  const pg = await PG.findById(id).select('+contact');
  if (!pg) throw ApiError.notFound('PG not found');
  return pg;
}

// PATCH /api/admin/pgs/:id/verification   { status }
async function setVerification(req, res) {
  const { status } = matchedData(req, { locations: ['body'] });
  const pg = await loadPg(req.params.id);
  if (pg.source === 'demo' && status === 'verified') {
    throw ApiError.badRequest('Demo listings cannot be marked as verified', [
      { field: 'status', message: 'Demo listings cannot be marked as verified' },
    ]);
  }
  pg.verificationStatus = status;
  await pg.save(); // model sets lastVerifiedAt when verified
  return sendSuccess(res, { message: `Verification status set to ${status}`, data: toPublicJson(pg, req.user) });
}

// PATCH /api/admin/pgs/:id/availability   { availability }
async function setAvailability(req, res) {
  const { availability } = matchedData(req, { locations: ['body'] });
  const pg = await loadPg(req.params.id);
  pg.availability = availability;
  await pg.save(); // model bumps lastUpdatedAt (freshness)
  return sendSuccess(res, {
    message: availability ? 'Marked as available' : 'Marked as unavailable',
    data: toPublicJson(pg, req.user),
  });
}

module.exports = { dashboard, listAllPgs, setVerification, setAvailability };
