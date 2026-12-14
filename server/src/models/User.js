/**
 * User model.
 *
 * Passwords are NEVER stored in plain text. A pre-save hook replaces the
 * password with a bcrypt hash: a one-way, salted, deliberately slow
 * function. At login we hash the attempt and compare; nobody (not even the
 * database admin) can read the original password back.
 */
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const config = require('../config/env');
const { ROLES } = require('../utils/constants');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      trim: true,
      lowercase: true, // "Asha@Mail.com" and "asha@mail.com" are the same account
      maxlength: [254, 'Email is too long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
      unique: true, // creates a unique index; duplicates → error code 11000 → HTTP 409
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      // bcrypt only uses the first 72 bytes of a password, so we cap the length.
      minlength: [8, 'Password must be at least 8 characters'],
      maxlength: [72, 'Password cannot exceed 72 characters'],
      select: false, // never returned by queries unless explicitly requested
    },
    role: {
      type: String,
      enum: { values: ROLES, message: '"{VALUE}" is not a valid role' },
      default: 'user',
      // Note: the register endpoint never passes `role` through. The only way to
      // create an admin is scripts/createAdmin.js (see README).
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(doc, ret) {
        delete ret.password; // defence in depth: even if selected, never serialised
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Hash the password whenever it is set or changed.
// (Mongoose runs schema validation BEFORE this hook, so the 8–72 length rule
// is checked against the plain password, not the 60-character hash.)
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, config.bcryptRounds);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  if (typeof candidate !== 'string' || !this.password) return Promise.resolve(false);
  return bcrypt.compare(candidate, this.password);
};

module.exports = mongoose.model('User', userSchema);
