const HsCode = require('../models/HsCode');
const HsChoice = require('../models/HsChoice');
const { askJSON } = require('./ai');

exports.matchProduct = async (productName, details = '') => {
  const cleanName = String(productName || '').trim();
  if (!cleanName) return null;

  // Check saved user choices first
  const savedChoice = await HsChoice.findOne({ productName: cleanName.toLowerCase() }).sort('-createdAt');
  if (savedChoice) {
    const doc = await HsCode.findOne({ code: savedChoice.hsCode });
    if (doc) {
      return {
        hsCode: doc.code,
        description: doc.description,
        section: doc.section,
        confidence: 1,
        label: 'Matched by AI (please confirm)',
        fromSavedChoice: true,
      };
    }
  }

  // AI call 1: turn product words (any language) into 3-6 English search keywords
  const kwRes = await askJSON(
    'Convert the user product name (in any language, e.g. "haldi") into 3 to 6 English HS-tariff search keywords. ' +
    'Return ONLY JSON: {"keywords":["word1","word2","word3"]}.',
    `${cleanName}${details ? ' — ' + details : ''}`
  );
  const keywords = Array.isArray(kwRes?.keywords)
    ? kwRes.keywords.map((k) => String(k).trim()).filter(Boolean).slice(0, 6)
    : [cleanName];

  // MongoDB text search on HsCode, top 15 candidates
  const searchQuery = keywords.join(' ') || cleanName;
  let candidates = await HsCode.find(
    { $text: { $search: searchQuery } },
    { score: { $meta: 'textScore' } }
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(15)
    .lean();

  if (candidates.length === 0 && keywords.length > 0) {
    const safeKw = keywords[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    candidates = await HsCode.find({ description: new RegExp(safeKw, 'i') }).limit(15).lean();
  }

  if (candidates.length === 0) {
    return {
      needsChoice: true,
      options: [],
      question: `No HS6 candidates found for "${cleanName}". Please describe the product more specifically.`,
    };
  }

  const candidateMap = new Map(candidates.map((c) => [c.code, c]));
  const compactList = candidates.map((c) => ({ code: c.code, description: c.description }));

  // AI call 2: choose ONLY from the 15 candidates
  const pickRes = await askJSON(
    'Choose the best 6-digit HS code for the product ONLY from the given candidates list. ' +
    'Return ONLY JSON: {"hsCode":"123456","confidence":0.85,"alternatives":[{"code":"654321","reason":"..."}],"question":""}. ' +
    'Never invent a code outside the list. Confidence is 0 to 1.',
    JSON.stringify({ product: cleanName, details, candidates: compactList })
  );

  // Code rejects any code not in the 15 candidates
  const chosenCode = candidateMap.has(String(pickRes?.hsCode || '').trim())
    ? String(pickRes.hsCode).trim()
    : null;
  const confidence = Number(pickRes?.confidence);
  const validAlts = Array.isArray(pickRes?.alternatives)
    ? pickRes.alternatives
        .filter((a) => a && candidateMap.has(String(a.code || '').trim()))
        .map((a) => ({
          code: String(a.code).trim(),
          description: candidateMap.get(String(a.code).trim()).description,
          reason: String(a.reason || ''),
        }))
    : [];

  // Build top 3 options for needsChoice
  const top3 = [];
  if (chosenCode) {
    top3.push({
      code: chosenCode,
      description: candidateMap.get(chosenCode).description,
      reason: 'Top AI match',
    });
  }
  for (const alt of validAlts) {
    if (top3.length >= 3) break;
    if (!top3.some((o) => o.code === alt.code)) top3.push(alt);
  }
  for (const c of candidates) {
    if (top3.length >= 3) break;
    if (!top3.some((o) => o.code === c.code)) {
      top3.push({ code: c.code, description: c.description, reason: 'Candidate match' });
    }
  }

  const topTwoClose = validAlts.length > 0 && !(confidence >= 0.85);
  if (!chosenCode || !(confidence >= 0.7) || topTwoClose) {
    return {
      needsChoice: true,
      options: top3.slice(0, 3),
      question:
        (typeof pickRes?.question === 'string' && pickRes.question.trim()) ||
        `Please pick the best HS code for "${cleanName}": ${top3
          .slice(0, 3)
          .map((o) => `${o.code} (${o.description})`)
          .join('; ')}`,
    };
  }

  const chosenDoc = candidateMap.get(chosenCode);
  return {
    hsCode: chosenDoc.code,
    description: chosenDoc.description,
    section: chosenDoc.section,
    confidence,
    alternatives: validAlts,
    label: 'Matched by AI (please confirm)',
  };
};
