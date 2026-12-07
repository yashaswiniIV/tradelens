const router = require('express').Router();
const { body } = require('express-validator');
const Shipment = require('../models/Shipment');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { calculate, SUPPORTED_UNITS, LIQUID_UNITS } = require('../services/calc');

const rules = [
  body('hsCode').notEmpty(), body('originCity').notEmpty(), body('destinationCity').notEmpty(),
  body('mode').isIn(['sea', 'air']), body('weight').isFloat({ gt: 0 }),
  body('goodsValue').isFloat({ gt: 0 }),
  body('originalUnit').optional().isIn([...SUPPORTED_UNITS]),
  body('density').optional({ values: 'null' }).isFloat({ min: 0.5, max: 2.0 }),
];

router.use(protect);

router.post('/', rules, validate, async (req, res, next) => {
  try {
    const unit = req.body.originalUnit || 'kg';
    const qty = req.body.originalQuantity !== undefined ? Number(req.body.originalQuantity) : Number(req.body.weight);
    if (LIQUID_UNITS.has(unit) && !(Number(req.body.density) >= 0.5 && Number(req.body.density) <= 2.0)) {
      return res.status(400).json({ message: 'Density (0.5 to 2.0 kg/liter) is required for liquid units' });
    }
    const out = await calculate({
      ...req.body,
      quantity: qty,
      unit,
      density: req.body.density,
    });
    if (!out) return res.status(404).json({ message: 'No data for this city, product or route yet' });

    const finalResult = { ...out.result };
    if (req.body.totalOverride !== undefined) {
      finalResult.total = req.body.totalOverride;
    }
    if (req.body.totalCurrency) {
      finalResult.totalCurrency = req.body.totalCurrency;
    }
    if (req.body.totalLabel) {
      finalResult.totalLabel = req.body.totalLabel;
    }

    res.status(201).json(await Shipment.create({
      ...req.body,
      ...out.info,
      weight: out.info.weightKg,
      result: finalResult,
      user: req.user.id,
    }));
  } catch (e) { next(e); }
});

router.get('/', async (req, res, next) => {
  try { res.json(await Shipment.find({ user: req.user.id }).sort('-createdAt')); } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const s = await Shipment.findOne({ _id: req.params.id, user: req.user.id });
    if (!s) return res.status(404).json({ message: 'Not found' });
    res.json(s);
  } catch (e) { next(e); }
});

router.put('/:id', rules, validate, async (req, res, next) => {
  try {
    const out = await calculate(req.body);
    if (!out) return res.status(404).json({ message: 'No data for this city, product or route yet' });
    const s = await Shipment.findOneAndUpdate(
      { _id: req.params.id, user: req.user.id },
      { ...req.body, ...out.info, result: out.result, routeChanged: false }, { new: true });
    if (!s) return res.status(404).json({ message: 'Not found' });
    res.json(s);
  } catch (e) { next(e); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await Shipment.findOneAndDelete({ _id: req.params.id, user: req.user.id });
    res.json({ message: 'Deleted' });
  } catch (e) { next(e); }
});

module.exports = router;
