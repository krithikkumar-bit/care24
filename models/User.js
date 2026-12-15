const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 80 },
    lastName: { type: String, trim: true, default: '', maxlength: 80 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    phone: { type: String, trim: true, default: '', maxlength: 20 },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'caregiver', 'admin'], default: 'user' },
    isActive: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.password;
        delete ret.__v;
        delete ret.failedLoginAttempts;
        delete ret.lockUntil;
        return ret;
      }
    }
  }
);

module.exports = mongoose.model('User', userSchema);
