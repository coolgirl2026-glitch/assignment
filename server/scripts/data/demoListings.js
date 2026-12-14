/**
 * 20 DEMONSTRATION listings for development.
 *
 * ⚠ These are NOT real PGs. Names, addresses and details are invented sample
 * data. Every record has source "demo", verificationStatus "unverified", no
 * contact details, and a name starting with "[Demo]". The PG model makes it
 * impossible to mark them verified.
 *
 * Images are royalty-free stock photos of generic rooms from Unsplash
 * (https://unsplash.com/license), loaded by URL. The frontend shows a
 * placeholder if an image fails to load.
 */
const img = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`;
const PHOTOS = [
  '1522708323590-d24dbb6b0267',
  '1505693416388-ac5ce068fe85',
  '1502672260266-1c1ef2d93688',
  '1560448204-e02f11c3d0e2',
  '1493809842364-78817add7ffb',
  '1484154218962-a197022b5858',
  '1586023492125-27b2c045efd7',
  '1554995207-c18c203602cb',
  '1540518614846-7eded433c457',
  '1513694203232-719a280e022f',
  '1598928506311-c55ded91a20c',
  '1616594039964-ae9021a400a0',
].map(img);
const photosFor = (i) => [0, 1, 2].map((k) => PHOTOS[(i * 3 + k) % PHOTOS.length]);

const COMMON_RULES = ['No smoking inside the premises', 'Visitors allowed in the common area only'];

// [name, locality, rent, deposit, sharing, gender, food, available, daysSinceUpdate, facilities, extraRule, blurb]
const ROWS = [
  ['Lotus Residency', 'Velachery', 8500, 17000, 'double', 'male', true, true, 5, ['wifi', 'laundry', 'power-backup', 'cctv'], 'Gate closes at 10:30 PM', 'a short walk from the MRTS station and close to the tech parks on 100 Feet Road'],
  ['Marina Breeze Stay', 'Adyar', 12000, 24000, 'single', 'female', true, true, 12, ['wifi', 'ac', 'laundry', 'housekeeping', 'cctv', 'attached-bathroom'], 'Gate closes at 10:00 PM', 'a quiet residential street with easy bus connectivity to Guindy and the beach'],
  ['Tech Corridor Nest', 'OMR - Sholinganallur', 7000, 14000, 'triple', 'male', true, true, 3, ['wifi', 'power-backup', 'hot-water', 'parking'], 'Two-wheeler parking on first-come basis', 'designed for IT professionals working along the OMR corridor'],
  ['Silk Street Comforts', 'T. Nagar', 10500, 21000, 'double', 'female', true, true, 40, ['wifi', 'ac', 'laundry', 'cctv', 'study-table'], 'Gate closes at 10:00 PM', 'close to shopping streets, the bus terminus and the suburban railway station'],
  ['Green Park Living', 'Anna Nagar', 9500, 19000, 'double', 'any', false, true, 20, ['wifi', 'laundry', 'parking', 'refrigerator'], 'Kitchen access between 7 AM and 10 PM', 'a co-living space near the tower park with a shared kitchen'],
  ['Campus Corner PG', 'Guindy', 6000, 12000, 'triple', 'male', true, true, 8, ['wifi', 'study-table', 'hot-water', 'power-backup'], 'Quiet hours after 11 PM', 'popular with students thanks to the nearby colleges and the metro station'],
  ['Lakeview Homes', 'Porur', 5500, 11000, 'quad', 'male', true, true, 65, ['wifi', 'power-backup', 'parking'], 'Monthly rent due by the 5th', 'a budget-friendly option near the lake with good connectivity to the IT parks'],
  ['Temple Town Stay', 'Mylapore', 11000, 22000, 'single', 'female', true, false, 15, ['wifi', 'ac', 'housekeeping', 'cctv', 'attached-bathroom', 'hot-water'], 'Gate closes at 9:30 PM', 'a calm, traditional neighbourhood with markets and bus routes nearby'],
  ['Station Side Rooms', 'Tambaram', 4500, 9000, 'quad', 'male', true, true, 120, ['wifi', 'hot-water'], 'Mess timings are fixed', 'an affordable stay close to the suburban railway station'],
  ['Studio Lane PG', 'Kodambakkam', 8000, 16000, 'double', 'any', false, true, 30, ['wifi', 'laundry', 'tv', 'refrigerator'], 'Kitchen access between 7 AM and 10 PM', 'a central location with quick access to Vadapalani and T. Nagar'],
  ['Cathedral Court', 'Nungambakkam', 15000, 30000, 'single', 'any', true, true, 2, ['wifi', 'ac', 'laundry', 'housekeeping', 'gym', 'cctv', 'attached-bathroom'], 'Prior notice of one month before vacating', 'a premium option in the heart of the city with business districts nearby'],
  ['Thoraipakkam Hub', 'OMR - Thoraipakkam', 9000, 18000, 'double', 'female', true, true, 25, ['wifi', 'ac', 'cctv', 'power-backup', 'laundry'], 'Gate closes at 10:30 PM', 'walking distance from several IT campuses on OMR'],
  ['Perungudi Pods', 'Perungudi', 7500, 15000, 'triple', 'male', false, true, 50, ['wifi', 'parking', 'power-backup', 'refrigerator'], 'Kitchen access between 6 AM and 11 PM', 'a self-cooking friendly space near the MRTS line'],
  ['Besant Shores PG', 'Besant Nagar', 13000, 26000, 'single', 'female', true, true, 10, ['wifi', 'ac', 'housekeeping', 'cctv', 'hot-water', 'attached-bathroom'], 'Gate closes at 10:00 PM', 'a relaxed neighbourhood close to the beach and cafes'],
  ['Vadapalani Junction Stay', 'Vadapalani', 7000, 14000, 'triple', 'any', true, false, 95, ['wifi', 'laundry', 'tv'], 'Monthly rent due by the 5th', 'close to the metro station and major bus routes'],
  ['Chromepet Budget Rooms', 'Chromepet', 5000, 10000, 'quad', 'male', true, true, 18, ['wifi', 'hot-water', 'power-backup'], 'Mess timings are fixed', 'an economical choice near the railway station and GST Road'],
  ['Medavakkam Meadows', 'Medavakkam', 6500, 13000, 'double', 'female', true, true, 35, ['wifi', 'cctv', 'laundry', 'study-table'], 'Gate closes at 9:30 PM', 'a growing residential area with easy access to Velachery and OMR'],
  ['Ashok Nagar Abode', 'Ashok Nagar', 9000, 18000, 'double', 'male', true, true, 7, ['wifi', 'ac', 'laundry', 'power-backup', 'gym'], 'Visitors must sign the register', 'well connected by metro, close to K.K. Nagar and T. Nagar'],
  ['Anna Nagar Executive', 'Anna Nagar', 16500, 33000, 'single', 'any', true, true, 1, ['wifi', 'ac', 'laundry', 'housekeeping', 'gym', 'parking', 'attached-bathroom', 'tv'], 'Prior notice of one month before vacating', 'fully furnished single rooms for working professionals'],
  ['Velachery Lakeside', 'Velachery', 6500, 13000, 'triple', 'female', false, true, 140, ['wifi', 'refrigerator', 'cctv'], 'Kitchen access between 7 AM and 10 PM', 'a self-cooking friendly option near the lake and shopping malls'],
];

const DAY = 86400000;

function buildDemoListings(now = Date.now()) {
  return ROWS.map(([name, locality, rent, deposit, sharing, gender, food, available, days, facilities, rule, blurb], i) => ({
    name: `[Demo] ${name}`,
    description:
      `Sample listing for demonstration only. This is not a real PG. It shows how a ${sharing}-sharing ` +
      `accommodation in ${locality} would appear on StayFinder: ${blurb}.`,
    locality,
    address: `Sample address (not a real property), ${locality}, Chennai`,
    monthlyRent: rent,
    deposit,
    sharingType: sharing,
    genderPreference: gender,
    facilities,
    foodAvailability: food,
    images: photosFor(i),
    availability: available,
    verificationStatus: 'unverified',
    source: 'demo',
    houseRules: [rule, ...COMMON_RULES],
    showContact: false,
    lastUpdatedAt: new Date(now - days * DAY),
  }));
}

module.exports = { buildDemoListings, DEMO_COUNT: ROWS.length };
