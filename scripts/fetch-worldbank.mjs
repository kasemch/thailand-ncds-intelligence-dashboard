#!/usr/bin/env node
/**
 * Fetches real World Bank WDI indicator values for Thailand and ASEAN member states and writes them
 * in the dashboard's record format. Run on a machine with internet access:
 *
 *   node scripts/fetch-worldbank.mjs > worldbank-ncd.json
 *
 * Then import worldbank-ncd.json through Dataset & Data Quality → Import. Imported rows are marked
 * PENDING_VERIFICATION until a reviewer confirms them against https://data.worldbank.org and sets
 * them to VERIFIED in the dashboard (the change is recorded in the Change Log).
 *
 * No API key is required; the World Bank Indicators API is free and public.
 */
const COUNTRIES = ['THA', 'MYS', 'SGP', 'IDN', 'PHL', 'VNM', 'KHM', 'LAO', 'MMR', 'BRN', 'TLS'];
const INDICATORS = ['SH.DYN.NCOM.ZS', 'SH.DTH.NCOM.ZS', 'SH.STA.DIAB.ZS', 'SH.XPD.CHEX.GD.ZS', 'SH.XPD.CHEX.PC.CD'];
const FROM = 2000;
const TO = new Date().getFullYear();

const retrieved = new Date().toISOString().slice(0, 10);
const records = [];
for (const code of INDICATORS) {
  const url = `https://api.worldbank.org/v2/country/${COUNTRIES.join(';')}/indicator/${code}?format=json&date=${FROM}:${TO}&per_page=20000`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${code}: HTTP ${res.status}`);
  const [meta, rows] = await res.json();
  if (!Array.isArray(rows)) throw new Error(`${code}: unexpected response ${JSON.stringify(meta)}`);
  for (const r of rows) {
    if (r.value === null || !r.countryiso3code) continue;
    records.push({
      id: `wb-${r.countryiso3code}-${code}-${r.date}`,
      countryIso3: r.countryiso3code,
      indicatorCode: code,
      year: Number(r.date),
      value: r.value,
      unit: r.unit || '',
      status: 'PENDING_VERIFICATION',
      sourceId: 'ev-wb-wdi',
      note: `World Bank Indicators API; retrieved ${retrieved}; lastupdated ${meta.lastupdated ?? 'n/a'}`,
    });
  }
  console.error(`${code}: ${rows.length} rows`);
}
process.stdout.write(JSON.stringify({ retrieved, source: 'https://api.worldbank.org/v2', records }, null, 1) + '\n');
