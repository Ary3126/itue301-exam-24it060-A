const NodeCache = require('node-cache');

// TASK 5: Hub Cache — single shared node-cache instance with 60-second TTL.
// Stores the public hub listing under key 'hubs:all' to avoid repeated MongoDB queries.
const HUBS_CACHE_KEY = 'hubs:all';
const HUBS_CACHE_TTL_SECONDS = 60;

const cache = new NodeCache({
  stdTTL: HUBS_CACHE_TTL_SECONDS,
  checkperiod: 120,
});

module.exports = {
  cache,
  HUBS_CACHE_KEY,
  HUBS_CACHE_TTL_SECONDS,
};
