const mongoose = require('mongoose');

const currencySchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, trim: true },
  perUSD: { type: Number, required: true },
}, { timestamps: true });

module.exports = mongoose.model('Currency', currencySchema);
