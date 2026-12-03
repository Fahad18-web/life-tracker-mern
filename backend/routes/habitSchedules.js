const express = require('express');
const router = express.Router();
const {
  getHabitSchedules,
  setHabitSchedule
} = require('../controllers/habitScheduleController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', getHabitSchedules);
router.put('/:key', setHabitSchedule);

module.exports = router;