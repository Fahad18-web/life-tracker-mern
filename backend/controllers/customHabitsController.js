const customHabitsService = require('../services/customHabitsService');
const { success, created } = require('../utils/apiResponse');

const getCustomHabits = async (req, res, next) => {
  try {
    const habits = await customHabitsService.getCustomHabits(req.user._id, {
      timeZone: req.user.timezone
    });
    return success(res, { habits });
  } catch (err) {
    next(err);
  }
};

const createCustomHabit = async (req, res, next) => {
  try {
    const habit = await customHabitsService.createCustomHabit(req.user._id, req.body, {
      timeZone: req.user.timezone
    });
    return created(res, { habit });
  } catch (err) {
    next(err);
  }
};

const deleteCustomHabit = async (req, res, next) => {
  try {
    const result = await customHabitsService.deleteCustomHabit(req.user._id, req.params.id);
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const setCustomHabitSchedule = async (req, res, next) => {
  try {
    // Only `schedule` is read from the body. The owner always comes from the
    // authenticated user, never from the request.
    const result = await customHabitsService.setSchedule(
      req.user._id,
      req.params.id,
      req.body?.schedule,
      { timeZone: req.user.timezone }
    );
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCustomHabits,
  createCustomHabit,
  deleteCustomHabit,
  setCustomHabitSchedule
};