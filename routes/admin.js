const express = require('express');
const User = require('../models/User');
const Caregiver = require('../models/Caregiver');
const Booking = require('../models/Booking');
const Patient = require('../models/Patient');
const Complaint = require('../models/Complaint');
const Service = require('../models/Service');
const SOSLog = require('../models/SosLog');
const auth = require('../middleware/auth');
const { isValidObjectId, cleanString, isNonEmptyString } = require('../utils/validate');

const router = express.Router();

router.use(auth(['admin']));

router.get('/stats', async (_req, res) => {
  try {
    const [totalUsers, totalCaregivers, pendingVerify, totalBookings, completedBookings, sosCount, recentBookings] =
      await Promise.all([
        User.countDocuments({ role: 'user' }),
        Caregiver.countDocuments({ verified: true }),
        Caregiver.countDocuments({ verified: false }),
        Booking.countDocuments(),
        Booking.countDocuments({ status: 'completed' }),
        SOSLog.countDocuments(),
        Booking.find()
          .populate('serviceId', 'name category price')
          .populate('caregiverId', 'name specialty')
          .select('-__v')
          .sort({ createdAt: -1 })
          .limit(10)
      ]);

    return res.json({
      users: totalUsers,
      caregivers: totalCaregivers,
      pendingVerifications: pendingVerify,
      totalBookings,
      completedBookings,
      completionRate: totalBookings > 0 ? ((completedBookings / totalBookings) * 100).toFixed(1) + '%' : '0%',
      sosTriggers: sosCount,
      recentBookings
    });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/caregivers', async (req, res) => {
  try {
    const query = {};
    if (req.query.status === 'pending') query.verified = false;
    else if (req.query.status === 'verified') query.verified = true;

    const caregivers = await Caregiver.find(query)
      .select('-__v')
      .sort({ verified: 1, createdAt: -1 })
      .limit(200);

    return res.json(caregivers);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/caregivers/:id/verify', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid caregiver ID' });
    }
    const caregiver = await Caregiver.findByIdAndUpdate(
      req.params.id,
      { $set: { verified: true } },
      { returnDocument: 'after', runValidators: true }
    ).select('-__v');

    if (!caregiver) {
      return res.status(404).json({ success: false, message: 'Caregiver not found' });
    }
    return res.json({ success: true, message: 'Caregiver verified', caregiver });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/caregivers/:id/revoke', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid caregiver ID' });
    }
    const caregiver = await Caregiver.findByIdAndUpdate(
      req.params.id,
      { $set: { verified: false } },
      { returnDocument: 'after', runValidators: true }
    ).select('-__v');

    if (!caregiver) {
      return res.status(404).json({ success: false, message: 'Caregiver not found' });
    }
    return res.json({ success: true, message: 'Caregiver verification revoked', caregiver });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/caregivers/:id/reject', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid caregiver ID' });
    }

    const bookingCount = await Booking.countDocuments({ caregiverId: req.params.id });
    if (bookingCount > 0) {
      const caregiver = await Caregiver.findByIdAndUpdate(
        req.params.id,
        { $set: { verified: false, available: false } },
        { returnDocument: 'after' }
      ).select('-__v');
      if (!caregiver) {
        return res.status(404).json({ success: false, message: 'Caregiver not found' });
      }
      return res.json({ success: true, message: 'Caregiver deactivated (existing bookings preserved)', caregiver });
    }

    const caregiver = await Caregiver.findByIdAndDelete(req.params.id);
    if (!caregiver) {
      return res.status(404).json({ success: false, message: 'Caregiver not found' });
    }
    return res.json({ success: true, message: 'Caregiver rejected' });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/users', async (_req, res) => {
  try {
    const users = await User.find({ role: 'user' })
      .select('-password -__v -failedLoginAttempts -lockUntil')
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const userIds = users.map((u) => u._id);
    const stringIds = userIds.map((id) => String(id));

    const [bookingCounts, patients] = await Promise.all([
      Booking.aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: '$userId', count: { $sum: 1 } } }
      ]),
      Patient.find({ userId: { $in: stringIds } }).select('userId name').lean()
    ]);

    const countMap = new Map(bookingCounts.map((b) => [String(b._id), b.count]));
    const patientMap = new Map(patients.map((p) => [String(p.userId), p.name]));

    const result = users.map((u) => ({
      id: String(u._id),
      firstName: u.firstName,
      lastName: u.lastName || '',
      email: u.email,
      phone: u.phone || '',
      isActive: u.isActive !== false,
      bookingsCount: countMap.get(String(u._id)) || 0,
      patientName: patientMap.get(String(u._id)) || null,
      createdAt: u.createdAt
    }));

    return res.json(result);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.get('/complaints', async (_req, res) => {
  try {
    const complaints = await Complaint.find()
      .populate('userId', 'firstName lastName email')
      .populate('caregiverId', 'name specialty')
      .select('-__v')
      .sort({ createdAt: -1 })
      .limit(200);

    return res.json(complaints);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.put('/complaints/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint ID' });
    }

    const status = req.body.status;
    const adminNotes = req.body.adminNotes === undefined ? undefined : cleanString(req.body.adminNotes, 1000);

    if (typeof status !== 'string' || !['open', 'escalated', 'resolved'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid complaint status' });
    }
    if (adminNotes === null) {
      return res.status(400).json({ success: false, message: 'Invalid admin notes' });
    }

    const update = { status };
    if (adminNotes !== undefined) {
      update.adminNotes = adminNotes;
    }

    const complaint = await Complaint.findByIdAndUpdate(
      req.params.id,
      { $set: update },
      { returnDocument: 'after', runValidators: true }
    ).select('-__v');

    if (!complaint) {
      return res.status(404).json({ success: false, message: 'Complaint not found' });
    }

    return res.json({ success: true, complaint });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

router.post('/services', async (req, res) => {
  try {
    const name = isNonEmptyString(req.body.name, 2, 100);
    const category = isNonEmptyString(req.body.category, 2, 100);
    const price = Number(req.body.price);
    const duration = cleanString(req.body.duration || '', 50);
    const qualification = cleanString(req.body.qualification || '', 150);
    const description = cleanString(req.body.description || '', 1000);

    if (!name || !category || !Number.isFinite(price) || price < 0 || price > 100000 || duration === null || qualification === null || description === null) {
      return res.status(400).json({ success: false, message: 'Valid service fields required' });
    }

    const service = await Service.create({
      name,
      category,
      price,
      duration,
      qualification,
      description
    });

    return res.status(201).json({ success: true, service });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
