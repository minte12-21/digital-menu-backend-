// server.js
import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { verifyConnection } from './config/db.js';
import authRoutes from './routes/auth.js';
import { publicRouter as publicProductRoutes, adminRouter as adminProductRoutes } from './routes/products.js';

const app = express();
const PORT = process.env.PORT || 5000;

// ---------- Core middleware ----------
app.use(cors({ origin: process.env.CLIENT_ORIGIN || '*' }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ---------- Health check ----------
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// ---------- Routes ----------
app.use('/api/admin', authRoutes);              // POST /api/admin/login
app.use('/api/products', publicProductRoutes);   // GET  /api/products
app.use('/api/admin/products', adminProductRoutes); // admin CRUD + toggle

// ---------- 404 fallback ----------
app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));

// ---------- Centralized error handler ----------
// Catches multer errors (e.g. file too large, bad file type) and
// anything else that reaches next(err).
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  const status = err.status || 400;
  res.status(status).json({ message: err.message || 'Something went wrong.' });
});

async function start() {
  try {
    await verifyConnection();
    console.log('✓ MySQL connection established');
    app.listen(PORT, () => console.log(`✓ Server running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('✗ Failed to connect to MySQL. Check your .env settings.', err.message);
    process.exit(1);
  }
}

start();
