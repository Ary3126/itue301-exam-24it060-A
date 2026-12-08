const express = require('express');
const cors = require('cors');
require('dotenv').config();

const connectDB = require('./config/db');
const requestLogger = require('./middleware/requestLogger');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const hubRoutes = require('./routes/hubRoutes');
const parcelRoutes = require('./routes/parcelRoutes');

// TASK 5: Register notification listener once at server startup.
require('./listeners/notificationListener');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());

// TASK 3: Register middleware and routes in the required execution order:
// 1. requestLogger -> 2. express.json() -> 3. API routers -> 4. 404 handler -> 5. errorHandler
app.use(requestLogger);
app.use(express.json());

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'SwiftParcel Courier Booking & Tracking API is running',
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/hubs', hubRoutes);
app.use('/api/v1/parcels', parcelRoutes);

// 404 handler for unknown routes
const notFoundHandler = (req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
};
app.use(notFoundHandler);

// Must be registered last
app.use(errorHandler);

if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`SwiftParcel backend running on http://localhost:${PORT}`);
    });
  });
}

module.exports = app;
