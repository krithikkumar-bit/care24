const KNOWN_WEAK_SECRETS = new Set([
  'care24-super-secret-key-2025',
  'secret',
  'changeme',
  'your-secret-key',
  'jwt_secret',
  'password',
  '123456'
]);

function isProduction() {
  return process.env.NODE_ENV === 'production';
}

function validateEnv() {
  const errors = [];

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri || typeof mongoUri !== 'string' || !/^mongodb(\+srv)?:\/\/.+/.test(mongoUri.trim())) {
    errors.push('MONGODB_URI must be set to a valid mongodb:// or mongodb+srv:// connection URI.');
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || typeof jwtSecret !== 'string') {
    errors.push('JWT_SECRET must be set.');
  } else {
    const trimmed = jwtSecret.trim();
    if (trimmed.length < 32) {
      errors.push('JWT_SECRET must be at least 32 characters long.');
    }
    if (KNOWN_WEAK_SECRETS.has(trimmed)) {
      errors.push('JWT_SECRET cannot use a known leaked or default placeholder secret.');
    }
  }

  if (errors.length > 0) {
    throw new Error(`Environment validation failed:\n- ${errors.join('\n- ')}`);
  }
}

function getAllowedOrigins() {
  const raw = process.env.CORS_ORIGINS || '';
  const configured = raw
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  if (configured.length > 0) {
    return Array.from(new Set(configured));
  }

  const defaults = ['https://care24-mocha.vercel.app'];
  if (!isProduction()) {
    defaults.push('http://localhost:3000', 'http://localhost:5000', 'http://127.0.0.1:5000');
  }
  return defaults;
}

module.exports = {
  isProduction,
  validateEnv,
  getAllowedOrigins
};
