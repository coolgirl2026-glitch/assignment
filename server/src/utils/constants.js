/**
 * Allowed values shared by models, validators and (later) the frontend.
 * Keeping them in one file means a new locality or facility is added in one place.
 */

const LOCALITIES = [
  'Adyar',
  'Anna Nagar',
  'Besant Nagar',
  'Guindy',
  'Kodambakkam',
  'Mylapore',
  'Nungambakkam',
  'OMR - Sholinganallur',
  'OMR - Thoraipakkam',
  'Perungudi',
  'Porur',
  'T. Nagar',
  'Tambaram',
  'Velachery',
  'Vadapalani',
  'Chromepet',
  'Medavakkam',
  'Ashok Nagar',
];

const SHARING_TYPES = ['single', 'double', 'triple', 'quad'];
const GENDER_PREFERENCES = ['male', 'female', 'any'];

const FACILITIES = [
  'wifi',
  'ac',
  'laundry',
  'parking',
  'power-backup',
  'housekeeping',
  'cctv',
  'gym',
  'hot-water',
  'attached-bathroom',
  'study-table',
  'tv',
  'refrigerator',
];

const VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'];

// Where a listing's data came from. "demo" = sample data for development:
// such listings can NEVER be marked verified (enforced in the PG model).
const SOURCES = ['demo', 'owner-submitted', 'admin-entered', 'imported'];

const ROLES = ['user', 'admin'];

// Listing freshness: how recently the listing's details were updated.
const FRESHNESS_DAYS = { fresh: 30, ageing: 90 }; // older than 90 days = "stale"

module.exports = {
  LOCALITIES,
  SHARING_TYPES,
  GENDER_PREFERENCES,
  FACILITIES,
  VERIFICATION_STATUSES,
  SOURCES,
  ROLES,
  FRESHNESS_DAYS,
};
