const express = require('express');
const Booking = require('../models/Booking');
const Caregiver = require('../models/Caregiver');
const Patient = require('../models/Patient');
const Service = require('../models/Service');
const auth = require('../middleware/auth');
const {
  isValidObjectId,
  isValidDateString,
  isValidTimeString,
  cleanString,
  isNonEmptyString
} = require('../utils/validate');

const router = express.Router();

const DURATION_MULTIPLIERS = {
  hourly: 4,
  'half-day': 8,
  daily: 12,
  weekly: 70,
  monthly: 300
};

const CAREGIVER_TRANSITIONS = {
  pending: ['accepted', 'rejected'],
  accepted: ['active', 'cancelled'],
  active: ['completed']
};

const USER_TRANSITIONS = {
  pending: ['cancelled'],
  accepted: ['cancelled']
};

router.get('/', auth(['user', 'caregiver', 'admin']), async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'user') {
      query.userId = req.user._id;
    } else if (req.user.role === 'caregiver') {
      const caregiver = await Caregiver.findOne({ userId: req.user._id }).select('_id');
      if (!caregiver) {
        return res.json([]);
      }
      query.caregiverId = caregiver._id;
    }

    const bookings = await Booking.find(query)
      .populate('patientId', 'name age gender phone conditions specialRequirements address emergencyName emergencyPhone')
      .populate('serviceId', 'name category price duration icon color')
      .populate('caregiverId', 'name specialty qualification city hourlyRate rating reviews photo verified')
      .populate('userId', 'firstName lastName')
      .select('-__v')
      .sort({ createdAt: -1 })
      .limit(100);

    return res.json(bookings);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/', auth(['user']), async (req, res) => {
  try {
    const { patientId, serviceId, caregiverId, date, time, durationType } = req.body;
    const careNotes = req.body.careNotes === undefined ? '' : cleanString(req.body.careNotes, 1000);

    if (
      !isValidObjectId(patientId) ||
      !isValidObjectId(serviceId) ||
      !isValidObjectId(caregiverId) ||
      !isValidDateString(date) ||
      !isValidTimeString(time) ||
      typeof durationType !== 'string' ||
      !Object.prototype.hasOwnProperty.call(DURATION_MULTIPLIERS, durationType) ||
      careNotes === null
    ) {
      return res.status(400).json({ success: false, message: 'Invalid booking details' });
    }

    const bookingDateMs = Date.parse(`${date}T23:59:59Z`);
    if (bookingDateMs < Date.now() - 24 * 60 * 60 * 1000) {
      return res.status(400).json({ success: false, message: 'Booking date cannot be in the past' });
    }

    const patient = await Patient.findById(patientId).select('userId');
    if (!patient) {
      return res.status(404).json({ success: false, message: 'Patient profile not found' });
    }
    if (String(patient.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied for selected patient profile' });
    }

    const service = await Service.findById(serviceId);
    if (!service) {
      return res.status(404).json({ success: false, message: 'Service not found' });
    }

    const caregiver = await Caregiver.findById(caregiverId);
    if (!caregiver) {
      return res.status(404).json({ success: false, message: 'Caregiver not found' });
    }
    if (!caregiver.verified || !caregiver.available) {
      return res.status(400).json({ success: false, message: 'Selected caregiver is currently unavailable' });
    }

    const baseRate = Number.isFinite(caregiver.hourlyRate) && caregiver.hourlyRate > 0 ? caregiver.hourlyRate : service.price;
    const cost = Math.round(baseRate * DURATION_MULTIPLIERS[durationType]);

    const booking = await Booking.create({
      userId: req.user._id,
      patientId: patient._id,
      serviceId: service._id,
      caregiverId: caregiver._id,
      date,
      time,
      durationType,
      cost,
      careNotes,
      status: 'pending'
    });

    const populated = await Booking.findById(booking._id)
      .populate('patientId', 'name age gender')
      .populate('serviceId', 'name category price duration icon color')
      .populate('caregiverId', 'name specialty qualification city hourlyRate photo')
      .select('-__v');

    return res.status(201).json({ success: true, message: 'Booking created', booking: populated });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/:id/status', auth(['caregiver', 'user']), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }

    const { status } = req.body;
    if (typeof status !== 'string' || !['accepted', 'active', 'completed', 'rejected', 'cancelled'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }

    let allowedNext = [];
    if (req.user.role === 'caregiver') {
      const caregiver = await Caregiver.findOne({ userId: req.user._id }).select('_id');
      if (!caregiver || !booking.caregiverId.equals(caregiver._id)) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      allowedNext = CAREGIVER_TRANSITIONS[booking.status] || [];
    } else if (req.user.role === 'user') {
      if (!booking.userId.equals(req.user._id)) {
        return res.status(403).json({ success: false, message: 'Access denied' });
      }
      allowedNext = USER_TRANSITIONS[booking.status] || [];
    }

    if (!allowedNext.includes(status)) {
      return res.status(400).json({ success: false, message: `Cannot transition booking from ${booking.status} to ${status}` });
    }

    booking.status = status;
    await booking.save();

    return res.json({ success: true, message: 'Status updated', booking });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/:id/notes', auth(['caregiver']), async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid booking ID' });
    }

    const text = isNonEmptyString(req.body.text, 1, 1000);
    if (!text) {
      return res.status(400).json({ success: false, message: 'Valid care note text is required' });
    }

    const caregiver = await Caregiver.findOne({ userId: req.user._id }).select('_id');
    if (!caregiver) {
      return res.status(403).json({ success: false, message: 'Caregiver profile not found' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (!booking.caregiverId.equals(caregiver._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    if (!['accepted', 'active'].includes(booking.status)) {
      return res.status(400).json({ success: false, message: 'Notes can only be added to accepted or active bookings' });
    }

    booking.progressNotes.push({ caregiverId: caregiver._id, text });
    await booking.save();

    return res.status(201).json({
      success: true,
      message: 'Care note added',
      progressNotes: booking.progressNotes
    });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
