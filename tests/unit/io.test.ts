import { describe, expect, it } from 'vitest';
import Papa from 'papaparse';
import { importText, recordsToCsv, sanitizeCell } from '../../src/domain/io';
import type { IndicatorRecord } from '../../src/domain/types';

const records: IndicatorRecord[] = [
  { id: 'r1', countryIso3: 'THA', indicatorCode: 'SH.STA.DIAB.ZS', year: 2021, value: 9.7, unit: '%', status: 'SYNTHETIC', sourceId: 'ev-synthetic', note: 'has, comma "and quotes"' },
  { id: 'r2', countryIso3: 'MYS', indicatorCode: 'SH.STA.DIAB.ZS', year: 2021, value: null, unit: '%', status: 'EVIDENCE_GAP', sourceId: '', note: '' },
];

describe('CSV export/import', () => {
  it('round-trips records including nulls, commas and quotes', () => {
    const res = importText(recordsToCsv(records), 'x.csv');
    expect(res.format).toBe('long-csv');
    expect(res.issues).toEqual([]);
    expect(res.valid).toEqual(records);
  });
  it('neutralises spreadsheet formula injection on export', () => {
    expect(sanitizeCell('=HYPERLINK("x")')).toBe(`'=HYPERLINK("x")`);
    expect(sanitizeCell('+1')).toBe(`'+1`);
    expect(sanitizeCell('normal')).toBe('normal');
    expect(sanitizeCell(-5)).toBe(-5);
    const csv = recordsToCsv([{ ...records[0], note: '=cmd|"/c calc"!A1' }]);
    const parsed = Papa.parse<Record<string, string>>(csv, { header: true });
    expect(parsed.data[0].note.startsWith("'=")).toBe(true);
  });
  it('reports malformed rows', () => {
    const res = importText('countryIso3,indicatorCode,year,value\nTHA,X,abc,1\nTHA,X,2020,2', 'bad.csv');
    expect(res.valid).toHaveLength(1);
    expect(res.issues[0].row).toBe(1);
  });
});

describe('World Bank formats', () => {
  it('parses the WDI bulk-download (wide) CSV with metadata preamble', () => {
    const text = [
      '"Data Source","World Development Indicators",',
      '',
      '"Last Updated Date","2026-01-01",',
      '',
      '"Country Name","Country Code","Indicator Name","Indicator Code","2019","2020","2021",',
      '"Thailand","THA","Diabetes prevalence","SH.STA.DIAB.ZS","1.5","","2.5",',
    ].join('\n');
    const res = importText(text, 'API_SH.STA.DIAB.ZS.csv');
    expect(res.format).toBe('worldbank-wide-csv');
    expect(res.valid.map((r) => [r.year, r.value])).toEqual([
      [2019, 1.5],
      [2021, 2.5],
    ]);
    expect(res.valid.every((r) => r.status === 'PENDING_VERIFICATION')).toBe(true);
  });
  it('parses World Bank API JSON and skips null values', () => {
    const json = JSON.stringify([
      { page: 1, pages: 1, lastupdated: '2026-01-01' },
      [
        { indicator: { id: 'SH.DYN.NCOM.ZS' }, countryiso3code: 'THA', date: '2019', value: 1.25, unit: '' },
        { indicator: { id: 'SH.DYN.NCOM.ZS' }, countryiso3code: 'THA', date: '2020', value: null, unit: '' },
      ],
    ]);
    const res = importText(json, 'wb.json');
    expect(res.format).toBe('worldbank-api-json');
    expect(res.valid).toHaveLength(1);
    expect(res.valid[0]).toMatchObject({ countryIso3: 'THA', year: 2019, value: 1.25, status: 'PENDING_VERIFICATION' });
  });
  it('accepts {"records": [...]} JSON (output of scripts/fetch-worldbank.mjs)', () => {
    const res = importText(JSON.stringify({ retrieved: '2026-12-01', records }), 'worldbank-ncd.json');
    expect(res.format).toBe('records-json');
    expect(res.valid).toHaveLength(2);
  });
  it('reports invalid JSON', () => {
    const res = importText('{oops', 'x.json');
    expect(res.valid).toHaveLength(0);
    expect(res.issues[0].message).toMatch(/Invalid JSON/);
  });
});
