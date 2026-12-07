require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const logger = require('./middleware/logger');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.use(cors());
app.use(express.json());
app.use(logger);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/tariffs', require('./routes/tariffs'));
app.use('/api/cities', require('./routes/cities'));
app.use('/api/assistant', require('./routes/assistant'));
app.use('/api/rates', require('./routes/rates'));
app.use('/api/shipments', require('./routes/shipments'));
app.use('/api/countries', require('./routes/countries'));
app.use('/api/currencies', require('./routes/currencies'));
app.use('/api/estimate-settings', require('./routes/estimateSettings'));

app.use(errorHandler);

connectDB().then(() =>
  app.listen(process.env.PORT || 5000, () => console.log('Server running'))
);
