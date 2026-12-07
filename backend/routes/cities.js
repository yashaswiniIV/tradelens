const router = require('express').Router();
const { body } = require('express-validator');
const City = require('../models/City');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const rules = [
  body('name').notEmpty(), body('country').notEmpty(), body('nearestPort').notEmpty(),
  body('roadCostPerKg').isFloat({ min: 0 }), body('roadDays').isInt({ min: 0 }),
  body('lat').optional({ values: 'falsy' }).isFloat({ min: -90, max: 90 }),
  body('lng').optional({ values: 'falsy' }).isFloat({ min: -180, max: 180 }),
];

router.get('/', protect, async (req, res, next) => {
  try { res.json(await City.find().sort('name')); } catch (e) { next(e); }
});

router.post('/', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try { res.status(201).json(await City.create(req.body)); } catch (e) { next(e); }
});

router.put('/:id', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try {
    const c = await City.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!c) return res.status(404).json({ message: 'Not found' });
    res.json(c);
  } catch (e) { next(e); }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res, next) => {
  try { await City.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); } catch (e) { next(e); }
});

module.exports = router;
