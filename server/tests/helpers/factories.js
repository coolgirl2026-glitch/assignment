/** Builders for valid test data. Override any field: validPg({ monthlyRent: 9000 }) */
function validPg(overrides = {}) {
  return {
    name: '[Demo] Test Residency',
    description: 'A sample listing used only in automated tests for StayFinder.',
    locality: 'Velachery',
    address: 'Sample Street, Velachery, Chennai',
    monthlyRent: 8500,
    deposit: 17000,
    sharingType: 'double',
    genderPreference: 'any',
    facilities: ['wifi', 'laundry'],
    foodAvailability: true,
    images: ['https://images.example.com/room.jpg'],
    houseRules: ['No smoking'],
    source: 'demo',
    ...overrides,
  };
}

function validUser(overrides = {}) {
  return { name: 'Test User', email: 'user@example.com', password: 'Password123', ...overrides };
}

module.exports = { validPg, validUser };
