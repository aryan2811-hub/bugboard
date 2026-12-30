const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const { errorHandler } = require('./middleware/errorHandler');

// The Express app is built here and exported WITHOUT starting a server
// or connecting to the database, so tests can import it directly.
// src/index.js is the file that actually connects and listens.
const app = express();

app.use(helmet()); // sensible security headers
app.use(express.json({ limit: '1mb' }));

// CORS: only the frontend origins listed in CLIENT_URL (comma-separated)
// may call this API from a browser. With no CLIENT_URL set (local dev),
// allow any origin so the frontend just works.
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
  })
);

// Health check for Render / uptime pings (available at both paths).
app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', require('./routes/auth'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/bugs', require('./routes/bugs'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/users', require('./routes/users'));
app.use('/api/activity', require('./routes/activity'));
app.use('/api/admin', require('./routes/admin'));

// Unknown API route -> clean JSON 404 instead of an HTML page.
app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));

app.use(errorHandler);

module.exports = app;
