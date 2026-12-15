const express = require('express');
const Complaint = require('../models/Complaint');
const Booking = require('../models/Booking');
const auth = require('../middleware/auth');
const { isValidObjectId, isNonEmptyString } = require('../utils/validate');

const router = express.Router();

router.use(auth(['user']));

router.get('/my', async (req, res) => {
  try {
    const complaints = await Complaint.find({ userId: req.user._id })
      .populate('caregiverId', 'name specialty')
      .select('-__v')
      .sort({ createdAt: -1 })
      .limit(50);

    return res.json(complaints);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { bookingId } = req.body;
    const message = isNonEmptyString(req.body.message, 5, 1000);

    if (!isValidObjectId(bookingId) || !message) {
      return res.status(400).json({ success: false, message: 'Valid booking ID and complaint message (5-1000 chars) are required' });
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: 'Booking not found' });
    }
    if (!booking.userId.equals(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const complaint = await Complaint.create({
      userId: req.user._id,
      bookingId: booking._id,
      caregiverId: booking.caregiverId,
      message
    });

    return res.status(201).json({ success: true, complaint });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
