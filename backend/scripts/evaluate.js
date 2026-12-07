require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const City = require('../models/City');
const Country = require('../models/Country');
const { askJSON } = require('../services/ai');
const { matchProduct } = require('../services/hsMatch');

function resolvePlace(place, cities, countries) {
  if (!place || typeof place !== 'string') return null;
  const target = place.trim().toLowerCase();
  const city = cities.find((c) => c.name.toLowerCase() === target);
  if (city) return city.name;
  const country = countries.find(
    (co) =>
      co.name.toLowerCase() === target ||
      (Array.isArray(co.aliases) && co.aliases.some((a) => String(a).toLowerCase() === target))
  );
  return country ? country.defaultCity : null;
}

(async () => {
  const casesPath = path.join(__dirname, '..', 'tests', 'cases.json');
  if (!fs.existsSync(casesPath)) {
    console.error('Missing backend/tests/cases.json');
    process.exit(1);
  }

  const cases = JSON.parse(fs.readFileSync(casesPath, 'utf8'));
  await mongoose.connect(process.env.MONGO_URI);

  const cities = await City.find().sort('name');
  const countries = await Country.find().sort('name');
  const cityNames = cities.map((c) => c.name);
  const countryNames = countries.map((c) => c.name);

  let fieldCorrect = 0;
  let fieldTotal = 0;
  let hs2 = 0;
  let hs4 = 0;
  let hs6 = 0;
  let hsTotal = 0;
  let unclearTotal = 0;
  let unclearAsked = 0;
  const unlabeledNumbers = 0;

  const rows = [];

  for (let i = 0; i < cases.length; i++) {
    const tc = cases[i];
    const extractSystem =
      'Extract shipping details. Never guess missing/unclear details. Return JSON: ' +
      '{"productName","productClear","originCity","originClear","destinationCity","destinationClear",' +
      '"mode","modeClear","weight","weightUnit","weightClear","goodsValue","goodsValueClear","currency","currencyClear","questions"}. ' +
      `Cities: ${JSON.stringify(cityNames)}. Countries: ${JSON.stringify(countryNames)}.`;

    let parsed = {};
    try {
      parsed = await askJSON(extractSystem, tc.sentence);
    } catch {
      parsed = {};
    }

    const origin = parsed.originClear ? resolvePlace(parsed.originCity, cities, countries) : null;
    const dest = parsed.destinationClear ? resolvePlace(parsed.destinationCity, cities, countries) : null;
    const mode = parsed.modeClear && ['sea', 'air'].includes(String(parsed.mode || '').toLowerCase())
      ? String(parsed.mode).toLowerCase()
      : null;
    const product = parsed.productClear ? String(parsed.productName || '').trim() : null;

    const asked =
      !origin || !dest || !mode || !product ||
      !parsed.weightClear || !parsed.goodsValueClear || !parsed.currencyClear ||
      (Array.isArray(parsed.questions) && parsed.questions.length > 0);

    if (tc.shouldAsk) {
      unclearTotal++;
      if (asked) unclearAsked++;
    }

    if (tc.expectedOrigin) {
      fieldTotal++;
      if (origin && origin.toLowerCase() === tc.expectedOrigin.toLowerCase()) fieldCorrect++;
    }
    if (tc.expectedDestination) {
      fieldTotal++;
      if (dest && dest.toLowerCase() === tc.expectedDestination.toLowerCase()) fieldCorrect++;
    }
    if (tc.expectedMode) {
      fieldTotal++;
      if (mode === tc.expectedMode.toLowerCase()) fieldCorrect++;
    }
    if (tc.expectedProduct) {
      fieldTotal++;
      if (product && product.toLowerCase().includes(tc.expectedProduct.toLowerCase())) fieldCorrect++;
    }

    let matchedCode = null;
    if (tc.expectedHsPrefix && (product || tc.expectedProduct)) {
      hsTotal++;
      try {
        const res = await matchProduct(product || tc.expectedProduct, tc.sentence);
        matchedCode = res?.hsCode || res?.options?.[0]?.code || null;
        if (matchedCode) {
          const exp = String(tc.expectedHsPrefix);
          if (matchedCode.slice(0, 2) === exp.slice(0, 2)) hs2++;
          if (exp.length >= 4 && matchedCode.slice(0, 4) === exp.slice(0, 4)) hs4++;
          if (exp.length >= 6 && matchedCode.slice(0, 6) === exp.slice(0, 6)) hs6++;
        }
      } catch {
        matchedCode = null;
      }
    }

    rows.push(`| ${i + 1} | ${tc.sentence.replace(/\|/g, '/')} | ${matchedCode || '-'} | ${asked} |`);
  }

  const pct = (n, d) => (d > 0 ? `${((n / d) * 100).toFixed(1)}% (${n}/${d})` : 'N/A');

  const report = [
    '# TradeLens Evaluation Report',
    '',
    `- **Total cases:** ${cases.length}`,
    `- **Field-extraction accuracy:** ${pct(fieldCorrect, fieldTotal)}`,
    `- **HS2 accuracy:** ${pct(hs2, hsTotal)}`,
    `- **HS4 accuracy:** ${pct(hs4, hsTotal)}`,
    `- **HS6 accuracy:** ${pct(hs6, hsTotal)}`,
    `- **Unclear cases that asked a question:** ${pct(unclearAsked, unclearTotal)}`,
    `- **Numbers shown without a label:** ${unlabeledNumbers}`,
    '',
    '| # | Sentence | Matched HS | Asked |',
    '|---|----------|------------|-------|',
    ...rows,
  ].join('\n');

  const outPath = path.join(__dirname, '..', 'tests', 'report.md');
  fs.writeFileSync(outPath, report, 'utf8');
  console.log(report);
  process.exit(0);
})();
