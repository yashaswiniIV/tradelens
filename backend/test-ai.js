require('dotenv').config();
console.log('key loaded:', !!process.env.AI_API_KEY, '| model:', process.env.AI_MODEL);
const { askJSON } = require('./services/ai');
askJSON('Reply with JSON {"ok": true}', 'hi')
    .then(r => console.log('WORKS', r))
    .catch(e => console.log('FAIL', e.message));