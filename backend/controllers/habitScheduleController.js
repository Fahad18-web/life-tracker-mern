'use strict';

const habitScheduleService = require('../services/habitScheduleService');
const { success } = require('../utils/apiResponse');

const getHabitSchedules = async (req, res, next) => {
  try {
    const schedules = await habitScheduleService.getSchedules(req.user._id, {
      timeZone: req.user.timezone
    });
    return success(res, { schedules });
  } catch (err) {
    next(err);
  }
};

const setHabitSchedule = async (req, res, next) => {
  try {
    // Only `schedule` is read from the body. The owner always comes from the
    // authenticated user, never from the request.
    const result = await habitScheduleService.setSchedule(
      req.user._id,
      req.params.key,
      req.body?.schedule,
      { timeZone: req.user.timezone }
    );
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

module.exports = { getHabitSchedules, setHabitSchedule };