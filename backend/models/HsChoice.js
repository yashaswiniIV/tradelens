const mongoose = require('mongoose');

const hsChoiceSchema = new mongoose.Schema({
  productName: { type: String, required: true, lowercase: true, trim: true },
  hsCode: { type: String, required: true },
  createdAt: { type: Date, default: Date.now },
});

hsChoiceSchema.index({ productName: 1 });

module.exports = mongoose.model('HsChoice', hsChoiceSchema);
