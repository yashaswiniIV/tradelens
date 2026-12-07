const router = require('express').Router();
const { body } = require('express-validator');
const EstimateSettings = require('../models/EstimateSettings');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const rules = [
  body('ratePerKgPerKm').isFloat({ gt: 0 }),
  body('speedKmPerDay').isFloat({ gt: 0 }),
  body('fixedDays').isFloat({ min: 0 }),
  body('rangePercent').isFloat({ min: 0, max: 100 }),
  body('note').optional().isString(),
];

router.get('/', protect, allowRoles('admin'), async (req, res, next) => {
  try { res.json(await EstimateSettings.find().sort('mode')); } catch (e) { next(e); }
});

router.put('/:mode', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try {
    const mode = req.params.mode;
    if (!['sea', 'air'].includes(mode)) {
      return res.status(400).json({ message: 'Mode must be sea or air' });
    }
    const updated = await EstimateSettings.findOneAndUpdate(
      { mode },
      { ...req.body, mode },
      { upsert: true, new: true }
    );
    res.json(updated);
  } catch (e) { next(e); }
});

module.exports = router;
