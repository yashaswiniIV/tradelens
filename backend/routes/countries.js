const router = require('express').Router();
const { body } = require('express-validator');
const Country = require('../models/Country');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const rules = [
  body('name').notEmpty(),
  body('defaultCity').notEmpty(),
  body('aliases').optional().isArray(),
];

router.get('/', protect, async (req, res, next) => {
  try { res.json(await Country.find().sort('name')); } catch (e) { next(e); }
});

router.post('/', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try { res.status(201).json(await Country.create(req.body)); } catch (e) { next(e); }
});

router.put('/:id', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try {
    const c = await Country.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!c) return res.status(404).json({ message: 'Not found' });
    res.json(c);
  } catch (e) { next(e); }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res, next) => {
  try { await Country.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); } catch (e) { next(e); }
});

module.exports = router;
