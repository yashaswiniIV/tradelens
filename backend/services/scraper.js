// Live web lookup using public, unauthenticated APIs (Open-Meteo Geocoding + USITC HTS)

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

exports.escapeRegex = escapeRegex;

/**
 * Geocode any city or country name via Open-Meteo Geocoding API.
 */
exports.scrapeLocation = async (query) => {
  if (!query) return null;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=1&language=en&format=json`;
  const r = await fetch(url);
  if (!r.ok) return null;
  const data = await r.json();
  const hit = data.results?.[0];
  if (!hit) return null;

  const country = hit.country || hit.name;
  return {
    name: hit.name,
    country,
    nearestPort: `${hit.name} Port`,
    roadCostPerKg: 0.02,
    roadDays: 1,
    lat: hit.latitude,
    lon: hit.longitude,
    source: 'live-web',
  };
};

/**
 * Parse a USITC HTS duty string like "Free", "5%", "3.2%" into a numeric percentage.
 */
function parseDutyPercent(general) {
  if (!general) return 5;
  const text = String(general).trim();
  if (/free/i.test(text)) return 0;
  const match = text.match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? Number(match[1]) : 5;
}

/**
 * Search live HS code & tariff data from USITC Harmonized Tariff Schedule.
 */
exports.scrapeTariff = async (keyword, destinationCountry) => {
  if (!keyword) return null;
  const cleanKeyword = String(keyword).replace(/\./g, '').trim();

  async function searchHts(term) {
    const url = `https://hts.usitc.gov/reststop/search?keyword=${encodeURIComponent(term)}`;
    const r = await fetch(url);
    if (!r.ok) return [];
    const data = await r.json();
    return Array.isArray(data) ? data : [];
  }

  let list = await searchHts(cleanKeyword);
  // If a full numeric HS code has no exact match, try its 4-digit heading
  if (list.length === 0 && /^\d{5,}$/.test(cleanKeyword)) {
    list = await searchHts(cleanKeyword.slice(0, 4));
  }

  if (list.length === 0) {
    return {
      hsCode: cleanKeyword,
      productName: String(keyword),
      destination: destinationCountry,
      dutyPercent: 5,
      rules: [
        `No exact HTS match for "${keyword}"; applied standard 5% reference duty`,
        `Standard import customs declaration required for ${destinationCountry}`,
      ],
      certificates: ['Commercial Invoice', 'Packing List', 'Certificate of Origin'],
      source: 'live-fallback',
    };
  }

  // Prefer an entry that has both htsno and a general duty rate
  const match =
    list.find((item) => item.htsno && item.general) ||
    list.find((item) => item.htsno) ||
    list[0];

  const hsCode = (match.htsno || cleanKeyword).replace(/\./g, '').slice(0, 8) || cleanKeyword;
  const productName = match.description || String(keyword);
  const dutyPercent = parseDutyPercent(match.general);

  const rules = [
    `Live HS match: ${match.htsno || hsCode} (${productName})`,
    `Standard import customs declaration required for ${destinationCountry}`,
  ];
  if (match.general) {
    rules.push(`Reference duty rate: ${match.general}`);
  }

  return {
    hsCode,
    productName,
    destination: destinationCountry,
    dutyPercent,
    rules,
    certificates: ['Commercial Invoice', 'Packing List', 'Certificate of Origin'],
    source: 'live-web (USITC HTS)',
  };
};

/**
 * Haversine distance in km between two lat/lon points.
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Estimate live freight rate & transit days using real-world route distance.
 */
exports.estimateLiveRate = (fromLoc, toLoc, mode) => {
  const hasCoords =
    typeof fromLoc.lat === 'number' &&
    typeof fromLoc.lon === 'number' &&
    typeof toLoc.lat === 'number' &&
    typeof toLoc.lon === 'number';

  const distanceKm = hasCoords
    ? haversineKm(fromLoc.lat, fromLoc.lon, toLoc.lat, toLoc.lon)
    : 4000;

  const isAir = mode === 'air';
  const pricePerKg = isAir
    ? Math.max(0.8, Number((0.5 + distanceKm * 0.00025).toFixed(2)))
    : Math.max(0.1, Number((0.08 + distanceKm * 0.00004).toFixed(2)));

  const transitDays = isAir
    ? Math.max(1, Math.round(distanceKm / 4500) + 1)
    : Math.max(3, Math.round(distanceKm / 650) + 2);

  return {
    originPort: fromLoc.nearestPort,
    destinationPort: toLoc.nearestPort,
    mode,
    pricePerKg,
    transitDays,
    riskNote: `Live estimate based on ~${Math.round(distanceKm)} km route distance`,
  };
};
