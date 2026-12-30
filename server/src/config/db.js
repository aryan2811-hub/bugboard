const mongoose = require('mongoose');

// Connect to MongoDB using the connection string from the environment
// (MongoDB Atlas in production, an in-memory server in tests).
async function connectDb(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  }
  await mongoose.connect(mongoUri);
  console.log('Connected to MongoDB');
}

module.exports = connectDb;
