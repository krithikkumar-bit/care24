const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    category: { type: String, required: true, trim: true, maxlength: 100 },
    price: { type: Number, required: true, min: 0, max: 100000 },
    duration: { type: String, trim: true, default: '', maxlength: 50 },
    qualification: { type: String, trim: true, default: '', maxlength: 150 },
    icon: { type: String, trim: true, default: 'fa-heart-pulse', maxlength: 60 },
    color: { type: String, trim: true, default: '#0A6E72', maxlength: 20 },
    image: { type: String, trim: true, default: '', maxlength: 500 },
    description: { type: String, trim: true, default: '', maxlength: 1000 }
  },
  { collection: 'services' }
);

module.exports = mongoose.model('Service', serviceSchema);
