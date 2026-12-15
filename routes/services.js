const express = require('express');
const Service = require('../models/Service');

const router = express.Router();

router.get('/', async (_req, res) => {
  try {
    const services = await Service.find({}).select('-__v').sort({ price: 1 });
    return res.json(services);
  } catch (_err) {
    return res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
