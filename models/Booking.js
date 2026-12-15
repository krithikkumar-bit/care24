const mongoose = require('mongoose');

const progressNoteSchema = new mongoose.Schema(
  {
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Caregiver', required: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    createdAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const bookingSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Caregiver', required: true, index: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    durationType: { type: String, enum: ['hourly', 'half-day', 'daily', 'weekly', 'monthly'], required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'active', 'completed', 'rejected', 'cancelled'],
      default: 'pending'
    },
    cost: { type: Number, required: true, min: 0 },
    careNotes: { type: String, default: '', trim: true, maxlength: 1000 },
    progressNotes: [progressNoteSchema]
  },
  { timestamps: true }
);

module.exports = mongoose.model('Booking', bookingSchema);
