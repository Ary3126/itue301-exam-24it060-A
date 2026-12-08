const mongoose = require('mongoose');

/**
 * TASK 3: Database connection helper.
 * Connects to MongoDB using MONGO_URI from environment variables.
 * Needed so the Express server and models can persist and query data.
 *
 * @returns {Promise<void>}
 */
const connectDB = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/swiftparcel';
  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
