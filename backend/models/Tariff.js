const mongoose = require('mongoose');
module.exports = mongoose.model('Tariff', new mongoose.Schema({
  hsCode: { type: String, required: true },
  productName: { type: String, required: true },
  destination: { type: String, required: true },
  dutyPercent: { type: Number, required: true },
  rules: [String],
  certificates: [String]
}, { timestamps: true }));
