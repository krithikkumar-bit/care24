const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Caregiver = require('../models/Caregiver');
const auth = require('../middleware/auth');
const {
  isNonEmptyString,
  cleanString,
  normalizeEmail,
  validatePasswordStrength,
  normalizePhone
} = require('../utils/validate');

const router = express.Router();

const BCRYPT_ROUNDS = 12;
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;
const CAREGIVER_SPECIALTIES = [
  'Nursing',
  'Elderly Care',
  'Physiotherapy',
  'Post-Hospital',
  'Dementia Care',
  'Palliative Care'
];
const DUMMY_PASSWORD_HASH = bcrypt.hashSync('Care24-Dummy-Timing-Guard!9', BCRYPT_ROUNDS);

function signAuthToken(user) {
  return jwt.sign(
    { id: String(user._id), role: user.role, tv: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '12h' }
  );
}

function buildSafeUser(user, caregiver = null) {
  return {
    id: String(user._id),
    firstName: user.firstName,
    lastName: user.lastName || '',
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    caregiverId: caregiver ? String(caregiver._id) : null,
    caregiverVerified: caregiver ? Boolean(caregiver.verified) : null
  };
}

router.post('/register', async (req, res) => {
  try {
    const firstName = isNonEmptyString(req.body.firstName, 1, 80);
    const lastName = req.body.lastName === undefined ? '' : cleanString(req.body.lastName, 80);
    const email = normalizeEmail(req.body.email);
    const phone = req.body.phone ? normalizePhone(req.body.phone) : '';
    const password = req.body.password;
    const requestedRole = req.body.role === undefined ? 'user' : req.body.role;

    if (!firstName || lastName === null || !email || !password) {
      return res.status(400).json({ success: false, message: 'Valid name, email, and password are required' });
    }
    if (req.body.phone && !phone) {
      return res.status(400).json({ success: false, message: 'Invalid phone number format' });
    }

    if (typeof requestedRole !== 'string' || !['user', 'caregiver'].includes(requestedRole)) {
      return res.status(403).json({ success: false, message: 'Registration for this role is not permitted' });
    }

    const passwordError = validatePasswordStrength(password);
    if (passwordError) {
      return res.status(400).json({ success: false, message: passwordError });
    }

    let caregiverPayload = null;
    if (requestedRole === 'caregiver') {
      const specialty = isNonEmptyString(req.body.specialty, 2, 60);
      const qualification = isNonEmptyString(req.body.qualification, 2, 150);
      const city = isNonEmptyString(req.body.city, 2, 150);
      const about = isNonEmptyString(req.body.about, 10, 1000);
      const languages = req.body.languages ? cleanString(req.body.languages, 200) : 'Hindi, English';
      const experience = Number(req.body.experience);
      const hourlyRate = Number(req.body.hourlyRate);

      if (
        !specialty ||
        !CAREGIVER_SPECIALTIES.includes(specialty) ||
        !qualification ||
        !city ||
        !about ||
        languages === null ||
        !Number.isFinite(experience) ||
        experience < 0 ||
        experience > 70 ||
        !Number.isFinite(hourlyRate) ||
        hourlyRate < 50 ||
        hourlyRate > 50000
      ) {
        return res.status(400).json({
          success: false,
          message: 'Valid caregiver specialty, qualification, experience, city, hourly rate, and bio are required'
        });
      }

      caregiverPayload = {
        name: `${firstName}${lastName ? ' ' + lastName : ''}`,
        specialty,
        qualification,
        experience,
        city,
        hourlyRate,
        about,
        languages: languages || 'Hindi, English',
        verified: false,
        available: true
      };
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = new User({
      firstName,
      lastName,
      email,
      phone: phone || '',
      password: hashedPassword,
      role: requestedRole
    });
    await user.save();

    let caregiver = null;
    if (caregiverPayload) {
      try {
        caregiver = await Caregiver.create({
          ...caregiverPayload,
          userId: user._id
        });
      } catch (cgErr) {
        await User.deleteOne({ _id: user._id });
        throw cgErr;
      }
    }

    const token = signAuthToken(user);
    return res.status(201).json({
      success: true,
      message: 'Registration successful',
      token,
      user: buildSafeUser(user, caregiver)
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = req.body.password;

    if (!email || typeof password !== 'string' || password.length === 0 || password.length > 72) {
      return res.status(400).json({ success: false, message: 'Valid email and password are required' });
    }

    const user = await User.findOne({ email }).select('+password +failedLoginAttempts +lockUntil');

    if (!user) {
      await bcrypt.compare(password, DUMMY_PASSWORD_HASH);
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.lockUntil && user.lockUntil.getTime() > Date.now()) {
      return res.status(429).json({
        success: false,
        message: 'Account temporarily locked due to failed login attempts. Please try again later.'
      });
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      const nextAttempts = (user.failedLoginAttempts || 0) + 1;
      const update = { failedLoginAttempts: nextAttempts };
      if (nextAttempts >= MAX_FAILED_ATTEMPTS) {
        update.lockUntil = new Date(Date.now() + LOCK_DURATION_MS);
        update.failedLoginAttempts = 0;
      }
      await User.updateOne({ _id: user._id }, { $set: update });
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.isActive === false) {
      return res.status(403).json({ success: false, message: 'Account is disabled' });
    }

    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await User.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0, lockUntil: null } }
      );
    }

    let caregiver = null;
    if (user.role === 'caregiver') {
      caregiver = await Caregiver.findOne({ userId: user._id }).select('_id verified');
    }

    const token = signAuthToken(user);
    return res.json({
      success: true,
      token,
      user: buildSafeUser(user, caregiver)
    });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/me', auth(), async (req, res) => {
  try {
    let caregiver = null;
    if (req.user.role === 'caregiver') {
      caregiver = await Caregiver.findOne({ userId: req.user._id }).select('-__v');
    }
    return res.json({
      success: true,
      user: buildSafeUser(req.user, caregiver),
      caregiver
    });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/change-password', auth(), async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== 'string' || !currentPassword) {
      return res.status(400).json({ success: false, message: 'Current password is required' });
    }

    const strengthError = validatePasswordStrength(newPassword);
    if (strengthError) {
      return res.status(400).json({ success: false, message: strengthError });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Account not found' });
    }

    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    user.tokenVersion = (user.tokenVersion || 0) + 1;
    await user.save();

    const token = signAuthToken(user);
    return res.json({ success: true, message: 'Password updated successfully', token });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/logout-all', auth(), async (req, res) => {
  try {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    return res.json({ success: true, message: 'All active sessions invalidated' });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
