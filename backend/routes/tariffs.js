const router = require('express').Router();
const { body } = require('express-validator');
const Tariff = require('../models/Tariff');
const Shipment = require('../models/Shipment');
const { protect, allowRoles } = require('../middleware/auth');
const validate = require('../middleware/validate');

const rules = [
  body('hsCode').notEmpty(), body('productName').notEmpty(),
  body('destination').notEmpty(), body('dutyPercent').isFloat({ min: 0, max: 200 })
];

router.get('/', protect, async (req, res, next) => {
  try { res.json(await Tariff.find()); } catch (e) { next(e); }
});

router.post('/', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try { res.status(201).json(await Tariff.create(req.body)); } catch (e) { next(e); }
});

router.put('/:id', protect, allowRoles('admin'), rules, validate, async (req, res, next) => {
  try {
    const t = await Tariff.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!t) return res.status(404).json({ message: 'Not found' });
    // alert: mark saved shipments on this route as changed
    await Shipment.updateMany({ hsCode: t.hsCode, destinationCountry: t.destination }, { routeChanged: true });
    res.json(t);
  } catch (e) { next(e); }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res, next) => {
  try { await Tariff.findByIdAndDelete(req.params.id); res.json({ message: 'Deleted' }); } catch (e) { next(e); }
});

module.exports = router;
