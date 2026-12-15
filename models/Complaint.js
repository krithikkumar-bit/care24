const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true },
    caregiverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Caregiver', required: true },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    status: { type: String, enum: ['open', 'escalated', 'resolved'], default: 'open' },
    adminNotes: { type: String, default: '', trim: true, maxlength: 1000 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Complaint', complaintSchema);
