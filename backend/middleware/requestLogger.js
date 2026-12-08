// TASK 3: Global request logging middleware.
// Logs HTTP method, request URL, ISO timestamp, response status, and duration for every request.
const requestLogger = (req, res, next) => {
  const startTime = process.hrtime.bigint();
  const timestamp = new Date().toISOString();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
    console.log(
      `[${timestamp}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs.toFixed(2)} ms)`
    );
  });

  next();
};

module.exports = requestLogger;
