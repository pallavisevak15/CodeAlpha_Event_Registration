const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const registrationRoutes = require('./routes/registrationRoutes');

const app = express();
const PORT = process.env.PORT || 5001;
const MONGO_URI = process.env.MONGO_URI;

// Parse incoming JSON and form bodies
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve the static frontend from /public
app.use(express.static(path.join(__dirname, 'public')));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'CodeAlpha Event Registration System' });
});

// Mount feature API routes
app.use('/api/auth', authRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/registrations', registrationRoutes);

// Catch unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Global error-handling middleware
app.use((err, req, res, next) => {
  console.error('Error:', err.message);

  // Mongoose validation error (e.g., missing required field, invalid enum)
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ error: messages.join(' ') });
  }

  // Mongoose duplicate key error (e.g., duplicate email)
  if (err.code === 11000) {
    return res.status(409).json({ error: 'Duplicate value. Record already exists.' });
  }

  // Invalid ObjectId cast error
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid ID format.' });
  }

  return res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing in the .env file');
  }

  await connectDB(MONGO_URI);

  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error(`Startup failed: ${error.message}`);
  process.exitCode = 1;
});
