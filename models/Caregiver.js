const mongoose = require('mongoose');

const caregiverSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    photo: { type: String, trim: true, default: '', maxlength: 500 },
    specialty: {
      type: String,
      enum: ['Nursing', 'Elderly Care', 'Physiotherapy', 'Post-Hospital', 'Dementia Care', 'Palliative Care'],
      required: true
    },
    qualification: { type: String, required: true, trim: true, maxlength: 150 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    reviews: { type: Number, default: 0, min: 0 },
    experience: { type: Number, required: true, min: 0, max: 70 },
    city: { type: String, required: true, trim: true, maxlength: 150 },
    hourlyRate: { type: Number, required: true, min: 50, max: 50000 },
    about: { type: String, required: true, trim: true, maxlength: 1000 },
    languages: { type: String, trim: true, default: 'Hindi, English', maxlength: 200 },
    verified: { type: Boolean, default: false },
    available: { type: Boolean, default: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Caregiver', caregiverSchema);
