require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const HsCode = require('../models/HsCode');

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
  await mongoose.connect(process.env.MONGO_URI);
  const csvPath = path.join(__dirname, '..', 'data', 'hs.csv');
  const raw = fs.readFileSync(csvPath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    console.log('No data rows in hs.csv');
    process.exit(0);
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const codeIdx = headers.indexOf('hscode');
  const descIdx = headers.indexOf('description');
  const secIdx = headers.indexOf('section');
  if (codeIdx === -1 || descIdx === -1) {
    throw new Error('CSV must have hscode and description columns');
  }

  const ops = [];
  let skipped = 0;
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const code = (cols[codeIdx] || '').replace(/\./g, '').trim();
    const description = (cols[descIdx] || '').trim();
    const section = secIdx !== -1 ? (cols[secIdx] || '').trim() : '';

    if (!/^\d{6}$/.test(code) || !description) {
      skipped++;
      continue;
    }

    ops.push({
      updateOne: {
        filter: { code },
        update: { $set: { code, description, section } },
        upsert: true,
      },
    });
  }

  const BATCH = 1000;
  for (let i = 0; i < ops.length; i += BATCH) {
    await HsCode.bulkWrite(ops.slice(i, i + BATCH), { ordered: false });
  }

  console.log(`Imported/upserted ${ops.length} 6-digit HS codes (skipped ${skipped}).`);
  process.exit(0);
})();
