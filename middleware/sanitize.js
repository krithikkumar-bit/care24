const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function hasUnsafeKey(value, depth = 0) {
  if (depth > 12 || value === null || typeof value !== 'object') {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some((item) => hasUnsafeKey(item, depth + 1));
  }
  for (const key of Object.keys(value)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith('$') || key.includes('.') || /\[\s*\$/.test(key)) {
      return true;
    }
    if (hasUnsafeKey(value[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

function rejectNoSqlInjection(req, res, next) {
  if (hasUnsafeKey(req.body) || hasUnsafeKey(req.query) || hasUnsafeKey(req.params)) {
    return res.status(400).json({ success: false, message: 'Invalid request payload' });
  }
  next();
}

module.exports = {
  hasUnsafeKey,
  rejectNoSqlInjection
};
