// Load every model in one place, so cross-model references (e.g. PG deleting
// its Favourites) always find the other model registered.
const PG = require('./PG');
const User = require('./User');
const Favourite = require('./Favourite');

module.exports = { PG, User, Favourite };
