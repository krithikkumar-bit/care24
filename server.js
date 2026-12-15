const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { rateLimit } = require('express-rate-limit');
require('dotenv').config();

const { validateEnv, getAllowedOrigins, isProduction } = require('./utils/env');
const { rejectNoSqlInjection } = require('./middleware/sanitize');

const authRoutes = require('./routes/auth');
const patientRoutes = require('./routes/patients');
const caregiverRoutes = require('./routes/caregivers');
const serviceRoutes = require('./routes/services');
const bookingRoutes = require('./routes/bookings');
const sosRoutes = require('./routes/sos');
const complaintRoutes = require('./routes/complaints');
const adminRoutes = require('./routes/admin');

function resolveTrustProxy() {
  const raw = process.env.TRUST_PROXY;
  if (raw === undefined || raw === '') {
    return isProduction() ? 1 : false;
  }
  if (raw === 'true') return 1;
  if (raw === 'false') return false;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 0 ? num : false;
}

function createRateLimiter(windowMs, max, message) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message }
  });
}

function createApp(options = {}) {
  const { enableLogging = true, rateLimits = {} } = options;

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', resolveTrustProxy());

  const allowedOrigins = getAllowedOrigins();
  const prod = isProduction();

  const cspDirectives = {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'", 'https://cdn.tailwindcss.com', 'https://cdn.jsdelivr.net'],
    scriptSrcAttr: ["'none'"],
    styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
    fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
    imgSrc: ["'self'", 'data:', 'https:'],
    connectSrc: Array.from(
      new Set(["'self'", ...allowedOrigins, 'https://care24.onrender.com', 'https://cdn.jsdelivr.net'])
    ),
    frameAncestors: ["'none'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    upgradeInsecureRequests: prod ? [] : null
  };

  app.use(
    helmet({
      contentSecurityPolicy: { directives: cspDirectives },
      frameguard: { action: 'deny' },
      crossOriginEmbedderPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      hsts: prod ? { maxAge: 31536000, includeSubDomains: true, preload: true } : false
    })
  );

  app.use((_req, res, next) => {
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=(), payment=()');
    next();
  });

  const corsOptions = {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const err = new Error('Origin not allowed by CORS');
      err.statusCode = 403;
      err.code = 'CORS_FORBIDDEN';
      return callback(err);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    maxAge: 600
  };

  app.use(cors(corsOptions));

  if (enableLogging) {
    app.use(morgan(prod ? 'combined' : 'short'));
  }

  app.use(express.json({ limit: '50kb' }));
  app.use(express.urlencoded({ extended: false, limit: '50kb' }));
  app.use(rejectNoSqlInjection);

  const apiLimiter = createRateLimiter(
    15 * 60 * 1000,
    rateLimits.apiMax || 150,
    'Too many requests. Please try again later.'
  );
  const authLimiter = createRateLimiter(
    15 * 60 * 1000,
    rateLimits.authMax || 15,
    'Too many authentication attempts. Please try again later.'
  );
  const sosLimiter = createRateLimiter(
    15 * 60 * 1000,
    rateLimits.sosMax || 15,
    'Too many SOS requests. Please wait before trying again.'
  );
  const adminLimiter = createRateLimiter(
    15 * 60 * 1000,
    rateLimits.adminMax || 60,
    'Too many admin requests. Please try again later.'
  );

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/register', authLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/patients', patientRoutes);
  app.use('/api/caregivers', caregiverRoutes);
  app.use('/api/services', serviceRoutes);
  app.use('/api/bookings', bookingRoutes);
  app.use('/api/sos/trigger', sosLimiter);
  app.use('/api/sos/add-contact', sosLimiter);
  app.use('/api/sos', sosRoutes);
  app.use('/api/complaints', complaintRoutes);
  app.use('/api/admin', adminLimiter, adminRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, message: 'API endpoint not found' });
  });

  app.use((req, res, next) => {
    const reqPath = req.path || '';
    if (/(^|\/)\.(?!well-known(\/|$))/.test(reqPath)) {
      return res.status(404).json({ success: false, message: 'Not found' });
    }
    return next();
  });

  app.use(
    express.static(path.join(__dirname, 'public'), {
      dotfiles: 'deny',
      etag: true,
      maxAge: prod ? '1h' : 0
    })
  );

  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  });

  app.use((err, _req, res, _next) => {
    if (err && err.type === 'entity.too.large') {
      return res.status(413).json({ success: false, message: 'Request payload too large' });
    }
    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
      return res.status(400).json({ success: false, message: 'Invalid JSON payload' });
    }
    if (err && err.code === 'CORS_FORBIDDEN') {
      return res.status(403).json({ success: false, message: 'Origin not allowed by CORS' });
    }
    if (err && (err.statusCode === 403 || err.status === 403)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    return res.status(500).json({ success: false, message: 'Internal server error' });
  });

  return app;
}

async function startServer() {
  validateEnv();
  mongoose.set('sanitizeFilter', true);
  mongoose.set('strictQuery', true);

  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const app = createApp();
  const PORT = Number(process.env.PORT) || 5000;
  return app.listen(PORT, () => {
    console.log(`Care24 server listening on port ${PORT}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start Care24 server:', err.message);
    process.exit(1);
  });
}

module.exports = {
  createApp,
  startServer
};
