const express = require('express');
const Patient = require('../models/Patient');
const auth = require('../middleware/auth');
const { isNonEmptyString, cleanString, normalizePhone } = require('../utils/validate');

const router = express.Router();

const ALLOWED_GENDERS = ['Male', 'Female', 'Other'];
const ALLOWED_BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

router.use(auth(['user']));

function assertOwnerOrReject(req, res) {
  if (req.params.userId && req.params.userId !== String(req.user._id)) {
    res.status(403).json({ success: false, message: 'Access denied' });
    return false;
  }
  return true;
}

async function getOwnPatient(req, res) {
  try {
    if (!assertOwnerOrReject(req, res)) return;
    const patient = await Patient.findOne({ userId: String(req.user._id) }).select('-__v');
    return res.json(patient || null);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error loading patient' });
  }
}

async function upsertOwnPatient(req, res) {
  try {
    if (!assertOwnerOrReject(req, res)) return;

    const name = isNonEmptyString(req.body.name, 1, 120);
    const age = Number(req.body.age);
    const gender = req.body.gender;
    const phone = req.body.phone ? normalizePhone(req.body.phone) : '';
    const bloodGroup = req.body.bloodGroup === undefined ? '' : cleanString(req.body.bloodGroup, 5);
    const conditions = req.body.conditions === undefined ? '' : cleanString(req.body.conditions, 1000);
    const specialRequirements =
      req.body.specialRequirements === undefined ? '' : cleanString(req.body.specialRequirements, 1000);
    const address = isNonEmptyString(req.body.address, 3, 500);
    const emergencyName = isNonEmptyString(req.body.emergencyName, 1, 120);
    const emergencyPhone = normalizePhone(req.body.emergencyPhone);

    if (
      !name ||
      !Number.isInteger(age) ||
      age < 1 ||
      age > 120 ||
      typeof gender !== 'string' ||
      !ALLOWED_GENDERS.includes(gender) ||
      !address ||
      !emergencyName ||
      !emergencyPhone
    ) {
      return res.status(400).json({ success: false, message: 'Valid required patient details are missing or invalid' });
    }

    if (req.body.phone && !phone) {
      return res.status(400).json({ success: false, message: 'Invalid phone number format' });
    }
    if (bloodGroup === null || !ALLOWED_BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ success: false, message: 'Invalid blood group' });
    }
    if (conditions === null || specialRequirements === null) {
      return res.status(400).json({ success: false, message: 'Invalid medical details length' });
    }

    const userId = String(req.user._id);
    const patient = await Patient.findOneAndUpdate(
      { userId },
      {
        userId,
        name,
        age,
        gender,
        phone: phone || '',
        bloodGroup,
        conditions,
        specialRequirements,
        address,
        emergencyName,
        emergencyPhone
      },
      {
        returnDocument: 'after',
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: true
      }
    ).select('-__v');

    return res.json({ success: true, patient });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error saving patient' });
  }
}

async function deleteOwnPatient(req, res) {
  try {
    if (!assertOwnerOrReject(req, res)) return;
    await Patient.deleteOne({ userId: String(req.user._id) });
    return res.json({ success: true, message: 'Patient deleted successfully' });
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error deleting patient' });
  }
}

router.get('/me', getOwnPatient);
router.post('/me', upsertOwnPatient);
router.delete('/me', deleteOwnPatient);

router.get('/:userId', getOwnPatient);
router.post('/:userId', upsertOwnPatient);
router.delete('/:userId', deleteOwnPatient);

module.exports = router;
