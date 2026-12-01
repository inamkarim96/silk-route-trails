const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const { sanitizeInput, errorHandler } = require('./middleware/security');
const { connectDB } = require('./config/db');
const { seedDatabase } = require('./utils/seed');

const authRoutes = require('./routes/authRoutes');
const publicCmsRoutes = require('./routes/publicCmsRoutes');
const catalogRoutes = require('./routes/catalogRoutes');
const tripRoutes = require('./routes/tripRoutes');
const staffAndOpsRoutes = require('./routes/staffAndOpsRoutes');
const phase3Routes = require('./routes/phase3Routes');
const paymentRoutes = require('./routes/paymentRoutes');
const searchRoutes = require('./routes/searchRoutes');

function createApp() {
  const app = express();
  const mongoose = require('mongoose');
  let lastDbError = '';
  let lastDbHint = '';

  function describeDbError(err) {
    const message = String((err && err.message) || '');
    if (/MONGODB_URI is not configured|MONGODB_URI_MISSING/i.test(message)) {
      return 'MONGODB_URI is missing. Add the MongoDB Atlas connection string in Vercel Project Settings.';
    }
    if (/127\.0\.0\.1|localhost/i.test(message)) {
      return 'MONGODB_URI points to localhost. Use the MongoDB Atlas mongodb+srv:// connection string instead.';
    }
    if (/bad auth|authentication failed|auth failed/i.test(message)) {
      return 'MongoDB username or password is incorrect. Verify the database user in Atlas.';
    }
    if (/whitelist|ETIMEDOUT|ECONNREFUSED|Could not connect to any servers|Server selection timed out/i.test(message)) {
      return 'MongoDB Atlas is unreachable. Resume the cluster and allow 0.0.0.0/0 under Network Access.';
    }
    if (/ENOTFOUND|querySrv|DNS/i.test(message)) {
      return 'The Atlas cluster hostname could not be resolved. Check the hostname in MONGODB_URI.';
    }
    return 'Check MONGODB_URI and confirm the MongoDB Atlas cluster is running.';
  }

  app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));

  const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5000,http://127.0.0.1:5000,http://localhost:3000')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, true); // Allow same-host previews while keeping credentials controlled
    },
    credentials: true,
  }));

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(sanitizeInput);

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 500,
  });
  app.use('/api', apiLimiter);

  // Liveness check works even when the database is unavailable, so deployments
  // can be diagnosed without reading function logs.
  app.get('/api/health', async (req, res) => {
    if (process.env.VERCEL && mongoose.connection.readyState !== 1) {
      try {
        await connectDB();
      } catch (err) {
        lastDbError = err.code || err.name || 'DATABASE_CONNECTION_FAILED';
        lastDbHint = describeDbError(err);
      }
    }
    res.json({
      success: true,
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      databaseError: mongoose.connection.readyState === 1 ? undefined : lastDbError || undefined,
      databaseHint: mongoose.connection.readyState === 1 ? undefined : lastDbHint || undefined,
      timestamp: new Date().toISOString(),
    });
  });

  if (process.env.VERCEL) {
    app.get('/', (req, res) => {
      res.json({
        success: true,
        message: 'Silk Route Trails API is running. The website is served by the client deployment.',
        health: '/api/health',
      });
    });
  }

  // Vercel runs Express in serverless functions, so connect and seed once per
  // warm instance before handling API routes. Local startup does this in server.js.
  if (process.env.VERCEL) {
    let databaseReady;
    app.use((req, res, next) => {
      if (!databaseReady) databaseReady = connectDB().then(seedDatabase);
      databaseReady
        .then(() => {
          lastDbError = '';
          next();
        })
        .catch((err) => {
          lastDbError = err.code || err.name || 'DATABASE_CONNECTION_FAILED';
          lastDbHint = describeDbError(err);
          databaseReady = null;
          console.error('Database unavailable:', lastDbError, err.message);
          if (res.headersSent) return next(err);
          res.status(503).json({
            success: false,
            message: 'The API cannot reach its database right now. Please try again shortly.',
            code: lastDbError,
          });
        });
    });
  }

  app.use('/api/auth', authRoutes);
  app.use('/api', publicCmsRoutes);
  app.use('/api', catalogRoutes);
  app.use('/api', tripRoutes);
  app.use('/api', staffAndOpsRoutes);
  app.use('/api', phase3Routes);
  app.use('/api', paymentRoutes);
  app.use('/api', searchRoutes);

  // Serve uploaded media
  if (!process.env.VERCEL) {
    const rootDir = path.join(__dirname, '..');
    app.use('/uploads', express.static(path.join(rootDir, 'uploads')));
  }

  app.use('/api', (req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found.' });
  });

  app.use(errorHandler);
  return app;
}

const app = createApp();
app.createApp = createApp;

module.exports = app;
