/**
 * Favourite model: links one User to one PG (a "join" collection).
 *
 * Storing references (ObjectIds) instead of copying the PG data means that
 * when a PG changes, every user's favourites list shows the latest version.
 * `.populate('pg')` swaps the id for the full PG document when reading.
 */
const mongoose = require('mongoose');

const favouriteSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    pg: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PG',
      required: [true, 'PG is required'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// One user can save a given PG only once. The database enforces it, so even
// two rapid double-clicks cannot create duplicates.
favouriteSchema.index({ user: 1, pg: 1 }, { unique: true });
// Fast "my favourites, newest first" queries.
favouriteSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Favourite', favouriteSchema);
