const mongoose = require('mongoose');

const dutyRateSchema = new mongoose.Schema({
  importingCountry: { type: String, required: true, trim: true },
  hsPrefix: { type: String, required: true, trim: true }, // "*", 2, 4, or 6 digits
  dutyPercent: { type: Number, default: null },
  rateType: { type: String, default: '' },
  sourceName: { type: String, default: '' },
  sourceUrl: { type: String, default: '' },
  dateChecked: { type: String, default: '' },
  note: { type: String, default: '' },
});

dutyRateSchema.index({ importingCountry: 1, hsPrefix: 1 }, { unique: true });

module.exports = mongoose.model('DutyRate', dutyRateSchema);
