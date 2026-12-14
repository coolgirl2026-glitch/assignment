/**
 * Favourites controller. Every query is filtered by req.user._id, so a user can
 * only ever see or change THEIR OWN favourites.
 */
const { matchedData } = require('express-validator');
const { Favourite, PG } = require('../models');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { toPublicJson } = require('./pgController');

const toJson = (fav, viewer) => ({ _id: fav._id, createdAt: fav.createdAt, pg: toPublicJson(fav.pg, viewer) });

// GET /api/favourites
async function listFavourites(req, res) {
  const favourites = await Favourite.find({ user: req.user._id }).sort({ createdAt: -1 }).populate('pg');
  // populate() gives null if a PG was deleted in some other way; skip those.
  const data = favourites.filter((fav) => fav.pg).map((fav) => toJson(fav, req.user));
  return sendSuccess(res, { data });
}

// POST /api/favourites  { pgId }
async function addFavourite(req, res) {
  const { pgId } = matchedData(req, { locations: ['body'] });
  const pg = await PG.findById(pgId);
  if (!pg) throw ApiError.notFound('PG not found');

  const existing = await Favourite.findOne({ user: req.user._id, pg: pg._id });
  if (existing) {
    existing.pg = pg;
    return sendSuccess(res, { status: 200, message: 'Already in favourites', data: toJson(existing, req.user) });
  }

  try {
    const fav = await Favourite.create({ user: req.user._id, pg: pg._id });
    fav.pg = pg;
    return sendSuccess(res, { status: 201, message: 'Added to favourites', data: toJson(fav, req.user) });
  } catch (err) {
    // Two requests at the same instant: the unique index rejects the second one.
    if (err.code === 11000) {
      const fav = await Favourite.findOne({ user: req.user._id, pg: pg._id });
      fav.pg = pg;
      return sendSuccess(res, { status: 200, message: 'Already in favourites', data: toJson(fav, req.user) });
    }
    throw err;
  }
}

// DELETE /api/favourites/:id   (:id is the PG id)
async function removeFavourite(req, res) {
  const result = await Favourite.deleteOne({ user: req.user._id, pg: req.params.id });
  if (result.deletedCount === 0) throw ApiError.notFound('This PG is not in your favourites');
  return sendSuccess(res, { message: 'Removed from favourites', data: { pg: req.params.id } });
}

module.exports = { listFavourites, addFavourite, removeFavourite };
