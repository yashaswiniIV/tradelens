const Tariff = require('../models/Tariff');
const DutyRate = require('../models/DutyRate');
const Rate = require('../models/Rate');
const City = require('../models/City');
const EstimateSettings = require('../models/EstimateSettings');

const SUPPORTED_UNITS = new Set(['kg', 'tonne', 'lb', 'liter', 'barrel', 'm3']);
const LIQUID_UNITS = new Set(['liter', 'barrel', 'm3']);
const LB_TO_KG = 0.45359237;
const BARREL_TO_LITERS = 158.987294928;

function convertToKg(quantity, unit, density) {
  const q = Number(quantity);
  if (!(q > 0)) return null;
  const u = String(unit || 'kg').trim().toLowerCase();
  if (u === 'kg') return q;
  if (u === 'tonne') return q * 1000;
  if (u === 'lb') return q * LB_TO_KG;
  if (LIQUID_UNITS.has(u)) {
    const d = Number(density);
    if (!(d >= 0.5 && d <= 2.0)) return null;
    if (u === 'liter') return q * d;
    if (u === 'm3') return q * 1000 * d;
    if (u === 'barrel') return q * BARREL_TO_LITERS * d;
  }
  return null;
}

exports.SUPPORTED_UNITS = SUPPORTED_UNITS;
exports.LIQUID_UNITS = LIQUID_UNITS;
exports.convertToKg = convertToKg;

function escapeRegex(str) {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function findDuty(hsCode, country, goodsValue) {
  const countryRegex = new RegExp(`^${escapeRegex(country)}$`, 'i');
  const code = String(hsCode || '').trim();

  // (a) Admin-verified Tariff
  if (code) {
    const tariff = await Tariff.findOne({ hsCode: code, destination: countryRegex });
    if (tariff) {
      return {
        duty: Number(((tariff.dutyPercent / 100) * goodsValue).toFixed(2)),
        dutyPercent: tariff.dutyPercent,
        dutyLabel: 'Verified',
        dutyNote: null,
        dutySource: null,
        rules: tariff.rules || [],
        certificates: tariff.certificates || [],
      };
    }
  }

  // (b) Official DutyRate by longest hsPrefix match: 6 -> 4 -> 2 -> "*"
  const prefixes = [];
  if (code.length >= 6) prefixes.push(code.slice(0, 6));
  if (code.length >= 4) prefixes.push(code.slice(0, 4));
  if (code.length >= 2) prefixes.push(code.slice(0, 2));
  prefixes.push('*');

  const allMatches = await DutyRate.find({
    importingCountry: countryRegex,
    hsPrefix: { $in: prefixes },
  }).lean();

  let matched = null;
  for (const p of prefixes) {
    matched = allMatches.find((m) => m.hsPrefix === p);
    if (matched) break;
  }

  if (matched) {
    const dutySource = {
      rateType: matched.rateType,
      sourceName: matched.sourceName,
      sourceUrl: matched.sourceUrl,
      dateChecked: matched.dateChecked,
      hsPrefix: matched.hsPrefix,
    };
    if (matched.dutyPercent === null || matched.dutyPercent === undefined) {
      return {
        duty: null,
        dutyPercent: null,
        dutyLabel: 'Not calculated',
        dutyNote: matched.note || 'Specific duty per unit — not calculated from value',
        dutySource,
        rules: [],
        certificates: [],
      };
    }
    return {
      duty: Number(((matched.dutyPercent / 100) * goodsValue).toFixed(2)),
      dutyPercent: matched.dutyPercent,
      dutyLabel: 'Official data',
      dutyNote: matched.note || '',
      dutySource,
      rules: [],
      certificates: [],
    };
  }

  // (c) Not available
  return {
    duty: null,
    dutyPercent: null,
    dutyLabel: 'Not available',
    dutyNote: null,
    dutySource: null,
    rules: [],
    certificates: [],
  };
}

async function findFreight(from, to, mode, weight, freightQuote) {
  const quote = Number(freightQuote);
  if (quote > 0) {
    return {
      freightCost: Number(quote.toFixed(2)),
      freightMin: null,
      freightMax: null,
      roadCost: null,
      transitDays: null,
      freightLabel: 'Your quote',
      freightFormula: null,
      riskNote: 'User-provided freight quote',
    };
  }

  const rate = await Rate.findOne({
    originPort: from.nearestPort,
    destinationPort: to.nearestPort,
    mode,
  });

  if (rate) {
    const hasRoad = typeof from.roadCostPerKg === 'number' && typeof to.roadCostPerKg === 'number';
    const roadCost = hasRoad ? Number(((from.roadCostPerKg + to.roadCostPerKg) * weight).toFixed(2)) : 0;
    const freightCost = Number((rate.pricePerKg * weight + roadCost).toFixed(2));
    const transitDays = (from.roadDays || 0) + rate.transitDays + (to.roadDays || 0);
    return {
      freightCost,
      freightMin: null,
      freightMax: null,
      roadCost,
      transitDays,
      freightLabel: 'Verified',
      freightFormula: null,
      riskNote: rate.riskNote || 'No known issues',
    };
  }

  if (
    typeof from.lat === 'number' &&
    typeof from.lng === 'number' &&
    typeof to.lat === 'number' &&
    typeof to.lng === 'number'
  ) {
    const settings = await EstimateSettings.findOne({ mode });
    if (settings) {
      const distanceKm = haversineKm(from.lat, from.lng, to.lat, to.lng);
      const hasRoad = typeof from.roadCostPerKg === 'number' && typeof to.roadCostPerKg === 'number';
      const roadCost = hasRoad ? Number(((from.roadCostPerKg + to.roadCostPerKg) * weight).toFixed(2)) : 0;
      const base = distanceKm * settings.ratePerKgPerKm * weight;
      const mid = Number((base + roadCost).toFixed(2));
      const freightMin = Number((mid * (1 - settings.rangePercent / 100)).toFixed(2));
      const freightMax = Number((mid * (1 + settings.rangePercent / 100)).toFixed(2));
      const transitDays = Math.round(
        distanceKm / settings.speedKmPerDay +
        settings.fixedDays +
        (from.roadDays || 0) +
        (to.roadDays || 0)
      );
      return {
        freightCost: mid,
        freightMin,
        freightMax,
        roadCost,
        transitDays,
        freightLabel: 'Estimate',
        freightFormula: `${Math.round(distanceKm)} km × ${settings.ratePerKgPerKm}/kg/km × ${weight} kg (±${settings.rangePercent}%)` + (hasRoad ? ` + road legs ($${roadCost})` : ''),
        riskNote: settings.note || 'Estimated from great-circle distance',
      };
    }
  }

  return {
    freightCost: null,
    freightMin: null,
    freightMax: null,
    roadCost: null,
    transitDays: null,
    freightLabel: 'Not available',
    freightFormula: null,
    riskNote: 'Not available',
  };
}

exports.calculate = async ({
  hsCode,
  originCity,
  destinationCity,
  mode,
  weight,
  quantity,
  unit = 'kg',
  density,
  goodsValue,
  freightQuote,
}) => {
  const from = await City.findOne({ name: new RegExp(`^${escapeRegex(originCity)}$`, 'i') });
  const to = await City.findOne({ name: new RegExp(`^${escapeRegex(destinationCity)}$`, 'i') });
  if (!from || !to) return null;

  const qty = quantity !== undefined ? Number(quantity) : Number(weight);
  const weightKg = convertToKg(qty, unit, density);
  if (!(weightKg > 0)) return null;

  const dutyInfo = await findDuty(hsCode, to.country, goodsValue);
  const freightInfo = await findFreight(from, to, mode, weightKg, freightQuote);

  const missingParts = [];
  if (dutyInfo.duty === null) missingParts.push('duty');
  if (freightInfo.freightCost === null) missingParts.push('freight');

  // Total only from parts that exist; labeled by weakest part
  let total = null;
  let totalLabel = 'Not available';
  if (freightInfo.freightCost !== null || dutyInfo.duty !== null) {
    total = Number(((freightInfo.freightCost || 0) + (dutyInfo.duty || 0)).toFixed(2));
    if (freightInfo.freightLabel === 'Estimate' || dutyInfo.dutyLabel === 'Not calculated' || missingParts.length > 0) {
      totalLabel = 'Estimated total, unverified';
    } else if (freightInfo.freightLabel === 'Your quote' || dutyInfo.dutyLabel === 'Official data') {
      totalLabel = 'Estimated total, unverified';
    } else {
      totalLabel = 'Verified';
    }
  }

  return {
    info: {
      originCity: from.name,
      destinationCity: to.name,
      destinationCountry: to.country,
      originPort: from.nearestPort,
      destinationPort: to.nearestPort,
      originalQuantity: qty,
      originalUnit: unit,
      density: LIQUID_UNITS.has(unit) ? Number(density) : null,
      weightKg: Number(weightKg.toFixed(4)),
    },
    result: {
      freightCost: freightInfo.freightCost,
      freightMin: freightInfo.freightMin,
      freightMax: freightInfo.freightMax,
      freightLabel: freightInfo.freightLabel,
      freightFormula: freightInfo.freightFormula,
      roadCost: freightInfo.roadCost,
      duty: dutyInfo.duty,
      dutyPercent: dutyInfo.dutyPercent,
      dutyLabel: dutyInfo.dutyLabel,
      dutyNote: dutyInfo.dutyNote,
      dutySource: dutyInfo.dutySource,
      total,
      totalLabel,
      missingParts,
      transitDays: freightInfo.transitDays,
      rules: dutyInfo.rules,
      certificates: dutyInfo.certificates,
      riskNote: freightInfo.riskNote,
    },
  };
};
