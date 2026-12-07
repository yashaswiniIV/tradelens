const mongoose = require('mongoose');

const estimateSettingsSchema = new mongoose.Schema({
  mode: { type: String, enum: ['sea', 'air'], required: true, unique: true },
  ratePerKgPerKm: { type: Number, required: true },
  speedKmPerDay: { type: Number, required: true },
  fixedDays: { type: Number, required: true },
  rangePercent: { type: Number, required: true },
  note: { type: String, default: 'placeholder assumptions' },
}, { timestamps: true });

module.exports = mongoose.model('EstimateSettings', estimateSettingsSchema);
