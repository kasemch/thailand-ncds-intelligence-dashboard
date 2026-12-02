#!/usr/bin/env node
/**
 * Deterministic generator for the SYNTHETIC demonstration indicator dataset.
 *
 * IMPORTANT: every value produced here is SYNTHETIC. It is generated from a seeded pseudo-random
 * process and must never be cited as an empirical estimate for any country. The World Bank / WHO
 * indicator codes are reused only so that the same dashboard views work unchanged once real data
 * are imported (see scripts/fetch-worldbank.mjs and the Dataset module importer).
 *
 * Usage: node scripts/generate-synthetic.mjs
 * Outputs: src/data/synthetic-indicators.json, public/data/synthetic-indicators.csv
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261201);

const countries = ['THA', 'MYS', 'SGP', 'IDN', 'PHL', 'VNM', 'KHM', 'LAO', 'MMR', 'BRN', 'TLS'];
// [code, unit, synthetic level range, synthetic annual drift range, decimals]
const indicators = [
  ['SH.DYN.NCOM.ZS', '%', [12, 30], [-0.4, 0.05], 1],
  ['SH.DTH.NCOM.ZS', '%', [45, 85], [-0.2, 0.6], 1],
  ['SH.STA.DIAB.ZS', '%', [4, 14], [0, 0.25], 1],
  ['SH.XPD.CHEX.GD.ZS', '%', [2, 7], [-0.05, 0.12], 2],
  ['SH.XPD.CHEX.PC.CD', 'US$', [40, 3000], [0.01, 0.07], 0],
  ['NCD_PAA', '%', [10, 45], [-0.2, 0.4], 1],
];
const years = Array.from({ length: 12 }, (_, i) => 2010 + i);
const between = ([a, b]) => a + (b - a) * rand();
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;

const records = [];
for (const [code, unit, level, drift, dec] of indicators) {
  for (const iso3 of countries) {
    let v = between(level);
    const d = between(drift);
    for (const year of years) {
      const noise = 1 + (rand() - 0.5) * 0.03;
      v = code === 'SH.XPD.CHEX.PC.CD' ? v * (1 + d) : v + d;
      records.push({
        id: `syn-${iso3}-${code}-${year}`,
        countryIso3: iso3,
        indicatorCode: code,
        year,
        value: round(Math.max(0, v * noise), dec),
        unit,
        status: 'SYNTHETIC',
        sourceId: 'ev-synthetic',
        note: 'Synthetic demonstration value (seeded generator); not an empirical estimate.',
      });
    }
  }
}

// Intentional, documented data-quality defects so the Data Quality module can be demonstrated.
const nullTargets = [
  ['LAO', 'SH.STA.DIAB.ZS', 2014],
  ['MMR', 'SH.XPD.CHEX.GD.ZS', 2021],
  ['TLS', 'NCD_PAA', 2012],
];
for (const [c, i, y] of nullTargets) {
  const r = records.find((x) => x.countryIso3 === c && x.indicatorCode === i && x.year === y);
  r.value = null;
  r.status = 'EVIDENCE_GAP';
  r.note = 'Intentional demo defect: missing value.';
}
const absentIdx = records.findIndex((x) => x.countryIso3 === 'KHM' && x.indicatorCode === 'SH.DYN.NCOM.ZS' && x.year === 2016);
records.splice(absentIdx, 1);
const dupSource = records.find((x) => x.countryIso3 === 'PHL' && x.indicatorCode === 'SH.DTH.NCOM.ZS' && x.year === 2019);
records.push({ ...dupSource, id: `${dupSource.id}-dup`, value: round(dupSource.value + 1.3, 1), note: 'Intentional demo defect: conflicting duplicate.' });

writeFileSync(join(root, 'src/data/synthetic-indicators.json'), JSON.stringify(records, null, 0) + '\n');
const cols = ['id', 'countryIso3', 'indicatorCode', 'year', 'value', 'unit', 'status', 'sourceId', 'note'];
const esc = (v) => (v === null || v === undefined ? '' : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
writeFileSync(
  join(root, 'public/data/synthetic-indicators.csv'),
  [cols.join(','), ...records.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n') + '\n',
);
console.log(`Wrote ${records.length} SYNTHETIC records.`);
