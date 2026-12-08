const express = require('express');
const router = express.Router();
const {
  getPairs,
  createPair,
  updatePairRules,
  updatePairPlan,
  deletePair
} = require('../controllers/habitReplacementController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.get('/', getPairs);
router.post('/', createPair);
router.patch('/:id/rules', updatePairRules);
router.patch('/:id/plan', updatePairPlan);
router.delete('/:id', deletePair);

module.exports = router;