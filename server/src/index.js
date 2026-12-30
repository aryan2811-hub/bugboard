require('dotenv').config();
const app = require('./app');
const connectDb = require('./config/db');

// Entry point: connect to MongoDB first, then start listening.
// If the database is unreachable we fail fast with a clear message.
const PORT = process.env.PORT || 5000;

connectDb()
  .then(() => {
    app.listen(PORT, () => console.log(`BugBoard API listening on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB:', err.message);
    process.exit(1);
  });
