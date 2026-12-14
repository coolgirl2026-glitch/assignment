/**
 * Allowed values. These MUST match server/src/utils/constants.js. The server
 * rejects anything else with 400, so a mismatch shows up immediately.
 */
export const LOCALITIES = [
  'Adyar', 'Anna Nagar', 'Ashok Nagar', 'Besant Nagar', 'Chromepet', 'Guindy', 'Kodambakkam',
  'Medavakkam', 'Mylapore', 'Nungambakkam', 'OMR - Sholinganallur', 'OMR - Thoraipakkam',
  'Perungudi', 'Porur', 'T. Nagar', 'Tambaram', 'Vadapalani', 'Velachery',
];

export const SHARING_TYPES = [
  { value: 'single', label: 'Single', long: 'Single room' },
  { value: 'double', label: 'Double', long: '2 sharing' },
  { value: 'triple', label: 'Triple', long: '3 sharing' },
  { value: 'quad', label: '4 sharing', long: '4 sharing' },
];

export const GENDER_LABELS = { male: 'Men', female: 'Women', any: 'Co-living' };

export const FACILITIES = [
  { value: 'wifi', label: 'Wi-Fi' },
  { value: 'ac', label: 'Air conditioning' },
  { value: 'laundry', label: 'Laundry' },
  { value: 'power-backup', label: 'Power backup' },
  { value: 'housekeeping', label: 'Housekeeping' },
  { value: 'cctv', label: 'CCTV' },
  { value: 'hot-water', label: 'Hot water' },
  { value: 'attached-bathroom', label: 'Attached bathroom' },
  { value: 'parking', label: 'Parking' },
  { value: 'gym', label: 'Gym' },
  { value: 'study-table', label: 'Study table' },
  { value: 'tv', label: 'TV' },
  { value: 'refrigerator', label: 'Refrigerator' },
];

export const BUDGETS = [
  { value: '0-6000', label: 'Under ₹6,000', min: undefined, max: 6000 },
  { value: '6000-9000', label: '₹6,000 – ₹9,000', min: 6000, max: 9000 },
  { value: '9000-12000', label: '₹9,000 – ₹12,000', min: 9000, max: 12000 },
  { value: '12000-', label: '₹12,000 and above', min: 12000, max: undefined },
];

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'rent_asc', label: 'Rent: low to high' },
  { value: 'rent_desc', label: 'Rent: high to low' },
  { value: 'recently_updated', label: 'Recently updated' },
];

export const PAGE_SIZE = 12;

export const sharingLabel = (value) => SHARING_TYPES.find((s) => s.value === value)?.long || value;
export const facilityLabel = (value) => FACILITIES.find((f) => f.value === value)?.label || value;
