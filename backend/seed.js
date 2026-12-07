require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('./models/User');
const City = require('./models/City');
const Tariff = require('./models/Tariff');
const Rate = require('./models/Rate');
const Country = require('./models/Country');
const Currency = require('./models/Currency');
const EstimateSettings = require('./models/EstimateSettings');

// SAMPLE DATA for demo only. Replace with numbers from public sources before presenting.
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([
    User.deleteMany(),
    City.deleteMany(),
    Tariff.deleteMany(),
    Rate.deleteMany(),
    Country.deleteMany(),
    Currency.deleteMany(),
    EstimateSettings.deleteMany(),
  ]);

  const hash = await bcrypt.hash('admin123', 10);
  await User.create({
    name: 'Admin', email: 'admin@tradelens.com', password: hash, role: 'admin',
  });

  await City.create([
    { name: 'Mysore', country: 'India', nearestPort: 'Mangalore', roadCostPerKg: 0.02, roadDays: 1, lat: 12.2958, lng: 76.6394 },
    { name: 'Bengaluru', country: 'India', nearestPort: 'Chennai', roadCostPerKg: 0.03, roadDays: 1, lat: 12.9716, lng: 77.5946 },
    { name: 'Mumbai', country: 'India', nearestPort: 'Mumbai', roadCostPerKg: 0.01, roadDays: 1, lat: 19.0760, lng: 72.8777 },
    { name: 'Dubai', country: 'UAE', nearestPort: 'Jebel Ali', roadCostPerKg: 0.01, roadDays: 1, lat: 25.2048, lng: 55.2708 },
    { name: 'Hamburg', country: 'Germany', nearestPort: 'Hamburg Port', roadCostPerKg: 0.01, roadDays: 1, lat: 53.5511, lng: 9.9937 },
    { name: 'New York', country: 'USA', nearestPort: 'New York', roadCostPerKg: 0.01, roadDays: 1, lat: 40.7128, lng: -74.0060 },
    { name: 'Singapore', country: 'Singapore', nearestPort: 'Singapore', roadCostPerKg: 0.01, roadDays: 1, lat: 1.3521, lng: 103.8198 },
  ]);

  await Country.create([
    { name: 'India', aliases: ['Bharat'], defaultCity: 'Mumbai' },
    { name: 'UAE', aliases: ['United Arab Emirates', 'Emirates'], defaultCity: 'Dubai' },
    { name: 'USA', aliases: ['United States', 'US', 'America'], defaultCity: 'New York' },
    { name: 'Singapore', aliases: [], defaultCity: 'Singapore' },
    { name: 'Germany', aliases: [], defaultCity: 'Hamburg' },
  ]);

  await Currency.create([
    { code: 'USD', perUSD: 1 },
    { code: 'INR', perUSD: 96.8 },
    { code: 'AED', perUSD: 3.6725 },
    { code: 'EUR', perUSD: 0.879 },
    { code: 'SGD', perUSD: 1.274 },
    { code: 'GBP', perUSD: 0.757 },
  ]);

  await EstimateSettings.create([
    { mode: 'sea', ratePerKgPerKm: 0.00005, speedKmPerDay: 700, fixedDays: 4, rangePercent: 30, note: 'placeholder assumptions' },
    { mode: 'air', ratePerKgPerKm: 0.0004, speedKmPerDay: 3000, fixedDays: 1, rangePercent: 30, note: 'placeholder assumptions' },
  ]);

  await Tariff.create([
    { hsCode: '091030', productName: 'Turmeric', destination: 'UAE', dutyPercent: 5,
      rules: ['Needs phytosanitary certificate', 'Label must show origin'],
      certificates: ['Phytosanitary', 'Certificate of Origin'] },
    { hsCode: '090111', productName: 'Coffee beans', destination: 'Germany', dutyPercent: 7.5,
      rules: ['Pesticide limits apply'], certificates: ['Certificate of Origin'] },
  ]);

  await Rate.create([
    { originPort: 'Mangalore', destinationPort: 'Jebel Ali', mode: 'sea', pricePerKg: 0.15,
      transitDays: 10, riskNote: 'Sample note: minor port delay' },
    { originPort: 'Mangalore', destinationPort: 'Jebel Ali', mode: 'air', pricePerKg: 1.2, transitDays: 2 },
    { originPort: 'Chennai', destinationPort: 'Hamburg Port', mode: 'sea', pricePerKg: 0.25, transitDays: 25 },
  ]);

  console.log('Seeded. Admin: admin@tradelens.com / admin123');
  process.exit();
})();
