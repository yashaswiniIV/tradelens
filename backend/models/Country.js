const mongoose = require('mongoose');

const countrySchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  aliases: { type: [String], default: [] },
  defaultCity: { type: String, required: true, trim: true },
}, { timestamps: true });

module.exports = mongoose.model('Country', countrySchema);
