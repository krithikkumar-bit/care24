const express = require('express');
const EmergencyContact = require('../models/EmergencyContact');
const Patient = require('../models/Patient');
const SosLog = require('../models/SosLog');
const auth = require('../middleware/auth');
const { isNonEmptyString, normalizePhone, isValidObjectId } = require('../utils/validate');

const router = express.Router();

const MAX_CONTACTS_PER_USER = 10;

router.use(auth(['user']));

async function getContacts(req, res) {
  try {
    if (req.params.userId && req.params.userId !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const contacts = await EmergencyContact.find({ userId: String(req.user._id) })
      .select('-__v')
      .sort({ createdAt: -1 });

    return res.json(contacts);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error loading emergency contacts' });
  }
}

router.get('/contacts', getContacts);
router.get('/contacts/:userId', getContacts);

router.post('/add-contact', async (req, res) => {
  try {
    if (req.body.userId && String(req.body.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const name = isNonEmptyString(req.body.name, 1, 100);
    const relation = isNonEmptyString(req.body.relation, 1, 60);
    const phone = normalizePhone(req.body.phone);

    if (!name || !relation || !phone) {
      return res.status(400).json({ success: false, message: 'Valid contact name, relation, and phone are required' });
    }

    const userId = String(req.user._id);
    const count = await EmergencyContact.countDocuments({ userId });
    if (count >= MAX_CONTACTS_PER_USER) {
      return res.status(400).json({ success: false, message: `Maximum of ${MAX_CONTACTS_PER_USER} emergency contacts allowed` });
    }

    const newContact = await EmergencyContact.create({
      userId,
      name,
      relation,
      phone
    });

    return res.status(201).json({
      success: true,
      message: 'Contact added successfully',
      contact: newContact
    });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error adding emergency contact' });
  }
});

router.delete('/delete-contact/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid contact ID' });
    }

    const deleted = await EmergencyContact.findOneAndDelete({
      _id: req.params.id,
      userId: String(req.user._id)
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Emergency contact not found' });
    }

    return res.json({ success: true, message: 'Contact deleted' });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error deleting emergency contact' });
  }
});

router.post('/trigger', async (req, res) => {
  try {
    if (req.body.userId && String(req.body.userId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const { latitude, longitude, patientId } = req.body;
    if (
      typeof latitude !== 'number' ||
      typeof longitude !== 'number' ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return res.status(400).json({ success: false, message: 'Valid numeric latitude and longitude are required' });
    }

    let verifiedPatientId;
    if (patientId !== undefined && patientId !== null && patientId !== '') {
      if (!isValidObjectId(patientId)) {
        return res.status(400).json({ success: false, message: 'Invalid patient ID' });
      }
      const patient = await Patient.findOne({ _id: patientId, userId: String(req.user._id) }).select('_id');
      if (!patient) {
        return res.status(403).json({ success: false, message: 'Access denied for patient profile' });
      }
      verifiedPatientId = patient._id;
    }

    const contacts = await EmergencyContact.find({ userId: String(req.user._id) });
    const contactsNotified = contacts.map((contact) => ({
      name: contact.name,
      phone: contact.phone,
      status: 'notified'
    }));

    await SosLog.create({
      userId: req.user._id,
      patientId: verifiedPatientId,
      latitude,
      longitude,
      contactsNotified
    });

    return res.json({
      success: true,
      message: 'SOS alert triggered successfully',
      contactsNotified
    });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error triggering SOS' });
  }
});

module.exports = router;
