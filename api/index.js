// Vercel serverless entry point for the Express API.
//
// The same Express app also runs as a normal long-lived server through
// server/src/index.js for local development. On Vercel, each request calls
// this function instead. The MongoDB connection promise is cached at module
// scope so warm function instances reuse one connection instead of opening a
// new connection for every request.
const app = require('../server/src/app');
const connectDb = require('../server/src/config/db');

let connectionPromise = null;

function ensureDatabaseConnection() {
  if (!connectionPromise) {
    connectionPromise = connectDb().catch((error) => {
      // Do not cache a failed connection; the next request should retry.
      connectionPromise = null;
      throw error;
    });
  }
  return connectionPromise;
}

module.exports = async function handler(req, res) {
  await ensureDatabaseConnection();
  return app(req, res);
};
