const mongoose = require('mongoose');

const sosLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
  latitude: { type: Number, required: true, min: -90, max: 90 },
  longitude: { type: Number, required: true, min: -180, max: 180 },
  contactsNotified: [{ name: String, phone: String, status: String }],
  triggeredAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('SosLog', sosLogSchema);
