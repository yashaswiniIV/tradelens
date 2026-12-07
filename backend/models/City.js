const mongoose = require('mongoose');
// A city and the port (or airport) its goods go through
module.exports = mongoose.model('City', new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  country: { type: String, required: true },
  nearestPort: { type: String, required: true },
  roadCostPerKg: { type: Number, required: true },
  roadDays: { type: Number, required: true },
  lat: { type: Number },
  lng: { type: Number },
}, { timestamps: true }));
