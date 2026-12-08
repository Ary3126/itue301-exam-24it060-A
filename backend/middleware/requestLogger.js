// TASK 3: Global request logging middleware.
// Logs HTTP method, request path, final response status, and duration in milliseconds
// using res.on('finish') without logging sensitive headers or bodies.
const requestLogger = (req, res, next) => {
  const startTime = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Math.round(Number(process.hrtime.bigint() - startTime) / 1e6);
    console.log(`[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${durationMs}ms]`);
  });

  next();
};

module.exports = requestLogger;
