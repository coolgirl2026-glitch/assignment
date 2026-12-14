/**
 * PG listing model.
 *
 * A Mongoose schema describes the shape of a document AND enforces rules
 * (required fields, allowed values, number ranges). These rules run on the
 * server, so they protect the database even if someone bypasses the frontend.
 */
const mongoose = require('mongoose');
const {
  LOCALITIES,
  SHARING_TYPES,
  GENDER_PREFERENCES,
  FACILITIES,
  VERIFICATION_STATUSES,
  SOURCES,
  FRESHNESS_DAYS,
} = require('../utils/constants');

const DEMO_VERIFY_MESSAGE = 'Demo listings cannot be marked as verified';

// Fields that describe the listing itself. When any of these change, we bump
// `lastUpdatedAt` (the "listing freshness" date shown to users). Admin-only
// changes like verificationStatus don't count as the listing being updated.
const CONTENT_FIELDS = [
  'name', 'description', 'locality', 'address', 'city', 'monthlyRent', 'deposit',
  'sharingType', 'genderPreference', 'facilities', 'foodAvailability', 'images',
  'availability', 'houseRules', 'contact', 'showContact',
];

// ---- small reusable validators --------------------------------------------
const isHttpsUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
};

const maxItems = (max) => ({
  validator: (arr) => !arr || arr.length <= max,
  message: `A maximum of ${max} items is allowed`,
});

// Removes duplicates and empty strings: ['wifi', 'wifi', ''] → ['wifi']
const uniqueTrimmed = (arr) =>
  Array.isArray(arr) ? [...new Set(arr.map((v) => String(v).trim()).filter(Boolean))] : arr;

// ---- contact sub-document --------------------------------------------------
const contactSchema = new mongoose.Schema(
  {
    name: { type: String, trim: true, maxlength: 100 },
    phone: {
      type: String,
      trim: true,
      // Indian mobile: optional +91, then 10 digits starting 6-9
      match: [/^(\+91[\s-]?)?[6-9]\d{9}$/, 'Phone must be a valid 10-digit Indian mobile number'],
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Contact email is invalid'],
    },
  },
  { _id: false }
);

// ---- PG schema --------------------------------------------------------------
const pgSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'PG name is required'],
      trim: true,
      minlength: [3, 'PG name must be at least 3 characters'],
      maxlength: [100, 'PG name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    locality: {
      type: String,
      required: [true, 'Locality is required'],
      trim: true,
      enum: { values: LOCALITIES, message: '"{VALUE}" is not a supported locality' },
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: [300, 'Address cannot exceed 300 characters'],
    },
    city: { type: String, trim: true, default: 'Chennai' },
    monthlyRent: {
      type: Number,
      required: [true, 'Monthly rent is required'],
      min: [1000, 'Monthly rent must be at least ₹1,000'],
      max: [100000, 'Monthly rent cannot exceed ₹1,00,000'],
      validate: { validator: Number.isInteger, message: 'Monthly rent must be a whole number' },
    },
    deposit: {
      type: Number,
      required: [true, 'Deposit is required'],
      min: [0, 'Deposit cannot be negative'],
      max: [500000, 'Deposit cannot exceed ₹5,00,000'],
      validate: { validator: Number.isInteger, message: 'Deposit must be a whole number' },
    },
    sharingType: {
      type: String,
      required: [true, 'Sharing type is required'],
      enum: { values: SHARING_TYPES, message: '"{VALUE}" is not a valid sharing type' },
    },
    genderPreference: {
      type: String,
      enum: { values: GENDER_PREFERENCES, message: '"{VALUE}" is not a valid gender preference' },
      default: 'any',
    },
    facilities: {
      type: [{ type: String, enum: { values: FACILITIES, message: '"{VALUE}" is not a supported facility' } }],
      default: [],
      set: uniqueTrimmed,
    },
    foodAvailability: { type: Boolean, default: false },
    images: {
      type: [
        {
          type: String,
          trim: true,
          validate: { validator: isHttpsUrl, message: 'Each image must be a valid https:// URL' },
        },
      ],
      default: [],
      set: uniqueTrimmed,
      validate: maxItems(10),
    },
    availability: { type: Boolean, default: true },
    verificationStatus: {
      type: String,
      enum: { values: VERIFICATION_STATUSES, message: '"{VALUE}" is not a valid verification status' },
      default: 'unverified',
    },
    source: {
      type: String,
      required: [true, 'Source is required'],
      enum: { values: SOURCES, message: '"{VALUE}" is not a valid source' },
      // immutable: once a listing is created its source can never change.
      // This stops anyone from "upgrading" a demo listing to look real.
      immutable: true,
    },
    lastVerifiedAt: { type: Date, default: null },
    // Listing freshness: when the listing's details were last updated.
    lastUpdatedAt: { type: Date, default: Date.now },
    houseRules: {
      type: [{ type: String, trim: true, maxlength: [200, 'Each house rule must be at most 200 characters'] }],
      default: [],
      set: uniqueTrimmed,
      validate: maxItems(20),
    },
    // Contact details are hidden by default: `select: false` means normal
    // queries never return them. Controllers opt in with .select('+contact')
    // only when the requester is allowed to see them.
    contact: { type: contactSchema, select: false, default: undefined },
    showContact: { type: Boolean, default: false },
  },
  {
    timestamps: true, // adds createdAt and updatedAt automatically
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        delete ret.__v;
        delete ret.id; // we keep `_id`; the duplicate `id` virtual is noise
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

// ---- virtuals (computed fields, not stored) -----------------------------------
pgSchema.virtual('isDemo').get(function isDemo() {
  return this.source === 'demo';
});

// The ONLY field the frontend should use to show a "Verified" badge.
// It is false for demo listings even if the stored status were ever wrong.
pgSchema.virtual('isVerified').get(function isVerified() {
  return this.verificationStatus === 'verified' && this.source !== 'demo';
});

pgSchema.virtual('freshness').get(function freshness() {
  if (!this.lastUpdatedAt) return undefined;
  const days = Math.floor((Date.now() - this.lastUpdatedAt.getTime()) / 86400000);
  let status = 'stale';
  if (days <= FRESHNESS_DAYS.fresh) status = 'fresh';
  else if (days <= FRESHNESS_DAYS.ageing) status = 'ageing';
  return { status, daysSinceUpdate: days };
});

// ---- document middleware (runs on doc.save() / Model.create()) ------------------
pgSchema.pre('validate', function enforceDemoRules() {
  if (this.source === 'demo' && this.verificationStatus === 'verified') {
    this.invalidate('verificationStatus', DEMO_VERIFY_MESSAGE);
  }
});

pgSchema.pre('save', function trackDates() {
  if (!this.isNew && CONTENT_FIELDS.some((field) => this.isModified(field))) {
    this.lastUpdatedAt = new Date();
  }
  if (this.isModified('verificationStatus') && this.verificationStatus === 'verified') {
    this.lastVerifiedAt = new Date();
  }
});

// ---- query middleware (runs on findOneAndUpdate / updateOne / updateMany) ------
// Controllers update via findById() + save() so the hooks above run. This is a
// safety net in case someone later writes a direct update query.
function getUpdateValue(update, field) {
  if (!update) return undefined;
  if (update.$set && field in update.$set) return update.$set[field];
  if (field in update) return update[field];
  return undefined;
}

async function guardUpdates() {
  const update = this.getUpdate();
  if (Array.isArray(update)) {
    // Aggregation-pipeline updates are not inspected, so they are not allowed.
    throw new Error('Pipeline updates are not supported on PG listings');
  }

  if (getUpdateValue(update, 'verificationStatus') === 'verified') {
    const filter = { ...this.getFilter(), source: 'demo' };
    const demoMatch = await this.model.exists(filter);
    if (demoMatch) {
      const err = new mongoose.Error.ValidationError();
      err.addError(
        'verificationStatus',
        new mongoose.Error.ValidatorError({ path: 'verificationStatus', message: DEMO_VERIFY_MESSAGE })
      );
      throw err;
    }
    this.set('lastVerifiedAt', new Date());
  }

  if (CONTENT_FIELDS.some((field) => getUpdateValue(update, field) !== undefined)) {
    this.set('lastUpdatedAt', new Date());
  }
}

pgSchema.pre(['findOneAndUpdate', 'updateOne', 'updateMany'], guardUpdates);

// Deleting a PG also deletes every favourite pointing at it (no dangling refs).
pgSchema.pre('findOneAndDelete', async function cascadeFavourites() {
  const pg = await this.model.findOne(this.getFilter()).select('_id').lean();
  if (pg) await mongoose.model('Favourite').deleteMany({ pg: pg._id });
});
pgSchema.pre('deleteOne', { document: true, query: false }, async function cascadeFavouritesDoc() {
  await mongoose.model('Favourite').deleteMany({ pg: this._id });
});

// ---- indexes ------------------------------------------------------------------
// Keyword search. Weights make a match in the name count more than one in the description.
pgSchema.index(
  { name: 'text', locality: 'text', address: 'text', description: 'text' },
  { weights: { name: 5, locality: 4, address: 2, description: 1 }, name: 'pg_text_search' }
);
pgSchema.index({ locality: 1, monthlyRent: 1 }); // "PGs in Adyar under ₹9k"
pgSchema.index({ monthlyRent: 1 }); // sort by rent
pgSchema.index({ sharingType: 1 });
pgSchema.index({ facilities: 1 }); // multikey index on an array field
pgSchema.index({ availability: 1, verificationStatus: 1 }); // dashboard stats
pgSchema.index({ createdAt: -1 }); // "newest" sort

module.exports = mongoose.model('PG', pgSchema);
module.exports.DEMO_VERIFY_MESSAGE = DEMO_VERIFY_MESSAGE;
