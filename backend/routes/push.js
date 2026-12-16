const express = require('express');
const router = express.Router();
const {
  getVapidPublic,
  subscribe,
  unsubscribe,
  sendTest,
  quickLog
} = require('../controllers/pushController');
const { protect } = require('../middleware/auth');
const { quickLogLimiter } = require('../middleware/security');

router.get('/vapid-public-key', getVapidPublic);
router.post('/subscribe', protect, subscribe);
router.post('/test', protect, sendTest);
router.delete('/subscribe', protect, unsubscribe);
router.post('/quick-log', quickLogLimiter, quickLog);

module.exports = router;