const mongoose = require('mongoose');

const CONTROL_CHARS_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
const EMAIL_RE = /^[^\s@<>()[\]\\,;:\s"]+@[^\s@<>()[\]\\,;:\s"]+\.[^\s@<>()[\]\\,;:\s"]{2,}$/;
const PHONE_RE = /^\+?[0-9\s()-]{7,20}$/;
const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

function cleanString(value, maxLength = 500) {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(CONTROL_CHARS_RE, '').trim();
  if (cleaned.length > maxLength) return null;
  return cleaned;
}

function isNonEmptyString(value, minLength = 1, maxLength = 500) {
  const cleaned = cleanString(value, maxLength);
  return cleaned !== null && cleaned.length >= minLength ? cleaned : null;
}

function normalizeEmail(value) {
  const cleaned = cleanString(value, 254);
  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();
  return EMAIL_RE.test(lower) ? lower : null;
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string') {
    return 'Password must be a string';
  }
  const byteLength = Buffer.byteLength(password, 'utf8');
  if (password.length < 8) {
    return 'Password must be at least 8 characters long';
  }
  if (byteLength > 72) {
    return 'Password must not exceed 72 bytes';
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include uppercase, lowercase, number, and special character';
  }
  return null;
}

function normalizePhone(value) {
  const cleaned = cleanString(value, 20);
  if (!cleaned || !PHONE_RE.test(cleaned)) return null;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return cleaned;
}

function isValidObjectId(value) {
  return typeof value === 'string' && OBJECT_ID_RE.test(value) && mongoose.Types.ObjectId.isValid(value);
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function isValidTimeString(value) {
  return typeof value === 'string' && TIME_RE.test(value);
}

function isSafeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

module.exports = {
  cleanString,
  isNonEmptyString,
  normalizeEmail,
  validatePasswordStrength,
  normalizePhone,
  isValidObjectId,
  isValidDateString,
  isValidTimeString,
  isSafeHttpsUrl
};
