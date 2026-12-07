const mongoose = require('mongoose');

const hsCodeSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, match: /^\d{6}$/ },
  description: { type: String, required: true },
  section: { type: String, default: '' },
});

hsCodeSchema.index({ description: 'text' });

module.exports = mongoose.model('HsCode', hsCodeSchema);
