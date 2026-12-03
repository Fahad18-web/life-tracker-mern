const mongoose = require('mongoose');
const ScheduleVersionSchema = require('./scheduleVersionSchema');

const CustomHabitSchema = new mongoose.Schema({
  userId: {
    type:     mongoose.Schema.Types.ObjectId,
    ref:      'User',
    required: true
  },
  name: {
    type:      String,
    required:  [true, 'Habit name is required'],
    trim:      true,
    maxlength: [50, 'Name cannot exceed 50 characters']
  },
  emoji: {
    type:    String,
    default: '⭐',
    trim:    true
  },
  type: {
    type:     String,
    enum:     ['good', 'bad'],
    required: [true, 'Habit type (good or bad) is required']
  },
  scheduleVersions: {
    type:     [ScheduleVersionSchema],
    default:  undefined,
    validate: [
      (versions) => !versions || versions.length <= 50,
      'Too many schedule changes'
    ]
  }
}, { timestamps: true });

// Indexes
CustomHabitSchema.index({ userId: 1, createdAt: 1 });
CustomHabitSchema.index({ userId: 1, type: 1 });

// Max 10 custom habits per user
CustomHabitSchema.statics.countForUser = function (userId) {
  return this.countDocuments({ userId });
};

module.exports = mongoose.model('CustomHabit', CustomHabitSchema);