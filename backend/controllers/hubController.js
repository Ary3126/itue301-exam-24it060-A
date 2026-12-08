const Hub = require('../models/Hub');
const { CACHE_KEYS, getCache, setCache, delCache } = require('../services/cacheService');

/**
 * TASK 4: Node-cache hub listing & Cache performance measurement.
 * Returns all hubs from in-memory cache when available (CACHE HIT),
 * otherwise queries MongoDB, caches the result for 60s (CACHE MISS),
 * and reports the measured response time in milliseconds.
 */
exports.getHubs = async (req, res, next) => {
  const startTime = process.hrtime.bigint();
  try {
    const cachedHubs = getCache(CACHE_KEYS.ALL_HUBS);

    if (cachedHubs) {
      const responseTimeMs = Number(process.hrtime.bigint() - startTime) / 1e6;
      console.log(`[CACHE HIT] GET /api/v1/hubs served in ${responseTimeMs.toFixed(3)} ms`);
      return res.status(200).json({
        success: true,
        source: 'cache',
        responseTimeMs: Number(responseTimeMs.toFixed(3)),
        count: cachedHubs.length,
        data: cachedHubs,
      });
    }

    const hubs = await Hub.find().sort({ city: 1, name: 1 }).lean();
    setCache(CACHE_KEYS.ALL_HUBS, hubs);

    const responseTimeMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    console.log(`[CACHE MISS] GET /api/v1/hubs served from MongoDB in ${responseTimeMs.toFixed(3)} ms`);

    return res.status(200).json({
      success: true,
      source: 'database',
      responseTimeMs: Number(responseTimeMs.toFixed(3)),
      count: hubs.length,
      data: hubs,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 4: Admin-only hub creation.
 * Invalidates the cached hub list so subsequent reads reflect the new hub.
 */
exports.createHub = async (req, res, next) => {
  try {
    const { name, city, pincode, isOperational } = req.body;

    const hub = await Hub.create({
      name,
      city,
      pincode,
      isOperational: isOperational !== undefined ? isOperational : true,
    });

    // Invalidate cached hubs after write
    delCache(CACHE_KEYS.ALL_HUBS);

    return res.status(201).json({
      success: true,
      message: 'Hub created successfully.',
      data: hub,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * TASK 3: Toggle hub operational status.
 * Agent-only handler for PATCH /api/v1/hubs/:id.
 * Finds the hub by ID, toggles isOperational (true <-> false), saves it,
 * invalidates the hub cache, and returns the updated hub.
 */
exports.toggleHubOperational = async (req, res, next) => {
  try {
    const { id } = req.params;
    const hub = await Hub.findById(id);

    if (!hub) {
      return res.status(404).json({
        success: false,
        message: 'Hub not found.',
      });
    }

    hub.isOperational = !hub.isOperational;
    await hub.save();

    // Keep cached hub list consistent after modification
    delCache(CACHE_KEYS.ALL_HUBS);

    return res.status(200).json({
      success: true,
      message: `Hub operational status toggled to ${hub.isOperational}.`,
      data: hub,
    });
  } catch (error) {
    return next(error);
  }
};
