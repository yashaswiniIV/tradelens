const router = require('express').Router();
const { body } = require('express-validator');
const Rate = require('../models/Rate');
const Shipment = require('../models/Shipment');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const rules = [
  body('originPort').notEmpty(), body('destinationPort').notEmpty(),
  body('mode').isIn(['sea', 'air']), body('pricePerKg').isFloat({ min: 0 }),
  body('transitDays').isInt({ min: 1 })
];

router.get('/', protect, async (req, res, next) => {
  try { res.json(await Rate.find()); } catch (e) { next(e); }
});

router.post('/', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try { res.status(201).json(await Rate.create(req.body)); } catch (e) { next(e); }
});

router.put('/:id', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try {
    const r = await Rate.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!r) return res.status(404).json({ message: 'Not found' });
    await Shipment.updateMany({ originPort: r.originPort, destinationPort: r.destinationPort, mode: r.mode }, { routeChanged: true });
    res.json(r);
  } catch (e) { next(e); }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res, next) => {
  try { await Rate.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); } catch (e) { next(e); }
});

module.exports = router;
