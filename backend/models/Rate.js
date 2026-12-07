const mongoose = require('mongoose');
module.exports = mongoose.model('Rate', new mongoose.Schema({
  originPort: { type: String, required: true },
  destinationPort: { type: String, required: true },
  mode: { type: String, enum: ['sea', 'air'], required: true },
  pricePerKg: { type: Number, required: true },
  transitDays: { type: Number, required: true },
  riskNote: { type: String, default: 'No known issues' }
}, { timestamps: true }));
