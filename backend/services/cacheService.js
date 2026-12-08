const NodeCache = require('node-cache');

// TASK 4: In-memory caching using node-cache.
// Stores frequently read hub listings in memory for 60 seconds (TTL) to reduce
// repeated MongoDB queries during peak hours.
const cache = new NodeCache({ stdTTL: 60, checkperiod: 120 });

const CACHE_KEYS = {
  ALL_HUBS: 'hubs:all',
};

/**
 * Reads a cached entry by key.
 * @param {string} key
 * @returns {any | undefined}
 */
function getCache(key) {
  return cache.get(key);
}

/**
 * Stores a value in cache with default TTL (60s) or custom TTL.
 * @param {string} key
 * @param {any} value
 * @param {number} [ttl]
 * @returns {boolean}
 */
function setCache(key, value, ttl) {
  if (typeof ttl === 'number') {
    return cache.set(key, value, ttl);
  }
  return cache.set(key, value);
}

/**
 * Invalidates a cache key (used when hubs are created or updated).
 * @param {string} key
 * @returns {number}
 */
function delCache(key) {
  return cache.del(key);
}

/**
 * Clears all keys in the cache (useful in tests).
 */
function flushCache() {
  cache.flushAll();
}

/**
 * Returns node-cache hit/miss statistics.
 */
function getCacheStats() {
  return cache.getStats();
}

/**
 * Closes internal node-cache timer (for clean shutdown in tests).
 */
function closeCache() {
  cache.close();
}

module.exports = {
  CACHE_KEYS,
  getCache,
  setCache,
  delCache,
  flushCache,
  getCacheStats,
  closeCache,
};
