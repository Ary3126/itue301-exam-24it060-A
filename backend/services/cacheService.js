const { cache, HUBS_CACHE_KEY, HUBS_CACHE_TTL_SECONDS } = require('../config/cache');

// TASK 4 & TASK 5: Shared cache service delegating to the single NodeCache instance in config/cache.js.
const CACHE_KEYS = {
  ALL_HUBS: HUBS_CACHE_KEY,
};

function getCache(key) {
  return cache.get(key);
}

function setCache(key, value, ttl = HUBS_CACHE_TTL_SECONDS) {
  return cache.set(key, value, ttl);
}

function delCache(key) {
  return cache.del(key);
}

function flushCache() {
  cache.flushAll();
}

function getCacheStats() {
  return cache.getStats();
}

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
