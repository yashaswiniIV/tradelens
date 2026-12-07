require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const DutyRate = require('../models/DutyRate');

function parseCsvLine(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

(async () => {
  const argPath = process.argv[2];
  if (!argPath) {
    console.error('Usage: npm run import:duty <csv-file-path>');
    process.exit(1);
  }

  const resolved = path.isAbsolute(argPath)
    ? argPath
    : fs.existsSync(path.resolve(process.cwd(), argPath))
      ? path.resolve(process.cwd(), argPath)
      : path.resolve(__dirname, '..', argPath);

  if (!fs.existsSync(resolved)) {
    console.error('File not found:', resolved);
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  const raw = fs.readFileSync(resolved, 'utf8');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    console.log('No data rows found.');
    process.exit(0);
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const idx = (name) => headers.indexOf(name.toLowerCase());

  const cIdx = idx('importingCountry');
  const pIdx = idx('hsPrefix');
  const dIdx = idx('dutyPercent');
  const tIdx = idx('rateType');
  const snIdx = idx('sourceName');
  const suIdx = idx('sourceUrl');
  const dcIdx = idx('dateChecked');
  const nIdx = idx('note');

  let imported = 0;
  let skipped = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const importingCountry = (cols[cIdx] || '').trim();
    const hsPrefix = (cols[pIdx] || '').trim();
    const dutyRaw = (cols[dIdx] || '').trim();
    const rateType = (cols[tIdx] || '').trim();

    if (!importingCountry || !hsPrefix) {
      skipped++;
      continue;
    }

    const isSpecific = /^specific/i.test(rateType);
    if (dutyRaw === '' && !isSpecific) {
      skipped++;
      continue;
    }

    const dutyPercent = dutyRaw === '' ? null : Number(dutyRaw);
    if (dutyPercent !== null && Number.isNaN(dutyPercent)) {
      skipped++;
      continue;
    }

    await DutyRate.findOneAndUpdate(
      { importingCountry, hsPrefix },
      {
        importingCountry,
        hsPrefix,
        dutyPercent,
        rateType,
        sourceName: snIdx !== -1 ? (cols[snIdx] || '').trim() : '',
        sourceUrl: suIdx !== -1 ? (cols[suIdx] || '').trim() : '',
        dateChecked: dcIdx !== -1 ? (cols[dcIdx] || '').trim() : '',
        note: nIdx !== -1 ? (cols[nIdx] || '').trim() : '',
      },
      { upsert: true, new: true }
    );
    imported++;
  }

  console.log(`Imported/upserted ${imported} duty rows (skipped ${skipped}).`);
  process.exit(0);
})();
