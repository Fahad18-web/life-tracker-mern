'use strict';

const mongoose = require('mongoose');

/**
 * One entry of a habit's schedule history: "from this date, this schedule".
 * Shared by custom habits (CustomHabit.scheduleVersions) and the built-in
 * habits (User.preferences.habitSchedules). Rules live in utils/habitSchedule.js.
 */
const ScheduleVersionSchema = new mongoose.Schema({
  from: {
    type:     String,
    required: true,
    match:    [/^\d{4}-\d{2}-\d{2}$/, 'Invalid schedule effective date']
  },
  schedule: {
    type:   { type: String, enum: ['daily', 'weekdays', 'weekly_target'], required: true },
    days:   { type: [Number], default: undefined },
    target: { type: Number, min: 1, max: 7 }
  }
}, { _id: false });

module.exports = ScheduleVersionSchema;