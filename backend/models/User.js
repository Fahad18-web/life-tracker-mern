const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const validator = require('validator');

const ScheduleVersionSchema = require('./scheduleVersionSchema');
const { GOOD_HABITS } = require('../utils/habitCatalog');

// One optional schedule history per built-in good habit.
const habitScheduleFields = Object.fromEntries(
  GOOD_HABITS.map(({ key }) => [key, { type: [ScheduleVersionSchema], default: undefined }])
);

const UserSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [60, 'Name cannot exceed 60 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    validate: [validator.isEmail, 'Please provide a valid email']
  },
  passwordHash: {
    type: String,
    required: true,
    select: false
  },
  timezone: {
    type: String,
    default: 'Asia/Karachi'
  },
  avatar: {
    type: String,
    default: null,
    maxlength: [32, 'Avatar id too long'],
    trim: true
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailVerificationToken: {
    type: String,
    select: false
  },
  emailVerificationExpires: {
    type: Date,
    select: false
  },
  passwordResetToken: {
    type: String,
    select: false
  },
  passwordResetExpires: {
    type: Date,
    select: false
  },
  onboardingCompleted: {
    type: Boolean,
    default: false
  },
  subscription: {
    plan: { type: String, enum: ['free', 'pro'], default: 'free' },
    validUntil: { type: Date }
  },
   pushSubscription: {
    type: mongoose.Schema.Types.Mixed,
    default: null,
    select: false
  },
  preferences: {
    theme: {
      type: String,
      enum: ['dark', 'light'],
      default: 'dark'
    },
    themePreset: {
      type: String,
      enum: ['teal', 'ocean', 'amber', 'forest', 'rose', 'ember'],
      default: 'teal'
    },
    activeStatusEnabled: {
      type: Boolean,
      default: true
    },
    dailyReminderEnabled: {
      type: Boolean,
      default: false
    },
    dailyReminderHour: {
      type: Number,
      min: 0,
      max: 23,
      default: 20
    },
    customHabits: {
      type: [{
        key: { type: String, required: true },
        name: { type: String, required: true, trim: true, maxlength: 40 },
        category: { type: String, enum: ['good', 'bad'], required: true }
      }],
      default: []
    },
    habitSchedules: habitScheduleFields,
    ramadanMode: {
      type: Boolean,
      default: false
    },
    // Which built-in habits are tracked. Absent / null = all of them.
    trackedHabits: {
      type: new mongoose.Schema(
        {
          good: { type: [String], default: [] },
          bad: { type: [String], default: [] }
        },
        { _id: false }
      ),
      default: undefined
    }
  }
}, { timestamps: true });

UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash')) return next();
  this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
  next();
});

UserSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.passwordHash);
};

module.exports = mongoose.model('User', UserSchema);