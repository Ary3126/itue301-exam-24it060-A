const Hub = require('../models/Hub');
const { cache, HUBS_CACHE_KEY, HUBS_CACHE_TTL_SECONDS } = require('../config/cache');

/**
 * TASK 5: Hub Cache on GET /api/v1/hubs.
 * Returns cached hubs with 'X-Cache: HIT' when 'hubs:all' is present in node-cache,
 * otherwise queries MongoDB, caches for 60 seconds, and returns 'X-Cache: MISS'.
 */
exports.getHubs = async (req, res, next) => {
  const startTime = process.hrtime.bigint();
  try {
    const cachedHubs = cache.get(HUBS_CACHE_KEY);

    if (cachedHubs) {
      const responseTimeMs = Number(process.hrtime.bigint() - startTime) / 1e6;
      res.set('X-Cache', 'HIT');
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
    cache.set(HUBS_CACHE_KEY, hubs, HUBS_CACHE_TTL_SECONDS);

    const responseTimeMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    res.set('X-Cache', 'MISS');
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
 * TASK 4 & TASK 5: Admin-only hub creation.
 * Invalidates 'hubs:all' cache after successful creation.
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

    cache.del(HUBS_CACHE_KEY);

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
 * TASK 3 & TASK 5: Toggle hub operational status and invalidate cache.
 * Deletes 'hubs:all' from node-cache only after the hub update succeeds.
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

    // TASK 5: Invalidate cached hub list only after successful update
    cache.del(HUBS_CACHE_KEY);

    return res.status(200).json({
      success: true,
      message: `Hub operational status toggled to ${hub.isOperational}.`,
      data: hub,
    });
  } catch (error) {
    return next(error);
  }
};
