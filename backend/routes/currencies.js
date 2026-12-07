const router = require('express').Router();
const { body } = require('express-validator');
const Currency = require('../models/Currency');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const rules = [
  body('code').isString().isLength({ min: 3, max: 3 }).toUpperCase(),
  body('perUSD').isFloat({ gt: 0 }),
];

router.get('/', protect, async (req, res, next) => {
  try { res.json(await Currency.find().sort('code')); } catch (e) { next(e); }
});

router.post('/', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try { res.status(201).json(await Currency.create(req.body)); } catch (e) { next(e); }
});

router.put('/:id', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try {
    const c = await Currency.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!c) return res.status(404).json({ message: 'Not found' });
    res.json(c);
  } catch (e) { next(e); }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res, next) => {
  try { await Currency.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); } catch (e) { next(e); }
});

module.exports = router;
