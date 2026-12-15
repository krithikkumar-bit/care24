const express = require('express');
const Caregiver = require('../models/Caregiver');
const auth = require('../middleware/auth');
const { cleanString, isNonEmptyString, isValidObjectId } = require('../utils/validate');

const router = express.Router();

const SPECIALTIES = [
  'Nursing',
  'Elderly Care',
  'Physiotherapy',
  'Post-Hospital',
  'Dementia Care',
  'Palliative Care'
];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/', async (req, res) => {
  try {
    const query = { verified: true };

    if (req.query.specialty !== undefined && req.query.specialty !== '') {
      if (typeof req.query.specialty !== 'string' || !SPECIALTIES.includes(req.query.specialty)) {
        return res.status(400).json({ success: false, message: 'Invalid specialty filter' });
      }
      query.specialty = req.query.specialty;
    }

    if (req.query.city !== undefined && req.query.city !== '') {
      const city = cleanString(req.query.city, 100);
      if (!city) {
        return res.status(400).json({ success: false, message: 'Invalid city filter' });
      }
      query.city = new RegExp(escapeRegex(city), 'i');
    }

    if (req.query.available !== undefined) {
      if (req.query.available !== 'true' && req.query.available !== 'false') {
        return res.status(400).json({ success: false, message: 'Invalid availability filter' });
      }
      query.available = req.query.available === 'true';
    }

    if (req.query.minRating !== undefined && req.query.minRating !== '') {
      const minRating = Number(req.query.minRating);
      if (!Number.isFinite(minRating) || minRating < 0 || minRating > 5) {
        return res.status(400).json({ success: false, message: 'Invalid rating filter' });
      }
      query.rating = { $gte: minRating };
    }

    const caregivers = await Caregiver.find(query)
      .select('-__v -userId')
      .sort({ rating: -1 })
      .limit(100);

    return res.json(caregivers);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/me/profile', auth(['caregiver']), async (req, res) => {
  try {
    const cg = await Caregiver.findOne({ userId: req.user._id }).select('-__v');
    if (!cg) {
      return res.status(404).json({ success: false, message: 'Caregiver profile not found' });
    }
    return res.json(cg);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/me/availability', auth(['caregiver']), async (req, res) => {
  try {
    const updates = {};

    if (req.body.available !== undefined) {
      if (typeof req.body.available !== 'boolean') {
        return res.status(400).json({ success: false, message: 'Available must be a boolean' });
      }
      updates.available = req.body.available;
    }

    if (req.body.city !== undefined) {
      const city = isNonEmptyString(req.body.city, 2, 150);
      if (!city) {
        return res.status(400).json({ success: false, message: 'Invalid service areas' });
      }
      updates.city = city;
    }

    if (req.body.hourlyRate !== undefined) {
      const hourlyRate = Number(req.body.hourlyRate);
      if (!Number.isFinite(hourlyRate) || hourlyRate < 50 || hourlyRate > 50000) {
        return res.status(400).json({ success: false, message: 'Hourly rate must be between 50 and 50000' });
      }
      updates.hourlyRate = hourlyRate;
    }

    if (req.body.about !== undefined) {
      const about = isNonEmptyString(req.body.about, 10, 1000);
      if (!about) {
        return res.status(400).json({ success: false, message: 'About must be between 10 and 1000 characters' });
      }
      updates.about = about;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ success: false, message: 'No valid fields provided for update' });
    }

    const caregiver = await Caregiver.findOneAndUpdate(
      { userId: req.user._id },
      { $set: updates },
      { returnDocument: 'after', runValidators: true }
    ).select('-__v');

    if (!caregiver) {
      return res.status(404).json({ success: false, message: 'Caregiver profile not found' });
    }

    return res.json({ success: true, caregiver });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid caregiver ID' });
    }
    const cg = await Caregiver.findOne({ _id: req.params.id, verified: true }).select('-__v -userId');
    if (!cg) {
      return res.status(404).json({ success: false, message: 'Caregiver not found' });
    }
    return res.json(cg);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
