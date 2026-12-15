const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    age: { type: Number, required: true, min: 1, max: 120 },
    phone: { type: String, trim: true, default: '', maxlength: 20 },
    gender: { type: String, enum: ['Male', 'Female', 'Other'], required: true },
    bloodGroup: {
      type: String,
      enum: ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      default: ''
    },
    conditions: { type: String, trim: true, default: '', maxlength: 1000 },
    specialRequirements: { type: String, trim: true, default: '', maxlength: 1000 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    emergencyName: { type: String, required: true, trim: true, maxlength: 120 },
    emergencyPhone: { type: String, required: true, trim: true, maxlength: 20 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Patient', patientSchema);
