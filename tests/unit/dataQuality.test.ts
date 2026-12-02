import { describe, expect, it } from 'vitest';
import { classifySources, findDuplicates, findMissing, findOutliers, qualityReport, validateRecords } from '../../src/domain/dataQuality';
import type { IndicatorRecord } from '../../src/domain/types';
import { COUNTRIES, DEMO_RECORDS, INDICATORS } from '../../src/data/demo';

const rec = (p: Partial<IndicatorRecord>): IndicatorRecord => ({
  id: 'x',
  countryIso3: 'THA',
  indicatorCode: 'I1',
  year: 2020,
  value: 1,
  unit: '%',
  status: 'SYNTHETIC',
  sourceId: '',
  note: '',
  ...p,
});

describe('validateRecords', () => {
  it('coerces numeric strings, upper-cases ISO3, and defaults status to PENDING_VERIFICATION', () => {
    const r = validateRecords([{ countryIso3: 'tha', indicatorCode: 'I1', year: '2020', value: '12.5' }]);
    expect(r.issues).toEqual([]);
    expect(r.valid[0]).toMatchObject({ countryIso3: 'THA', year: 2020, value: 12.5, status: 'PENDING_VERIFICATION' });
  });
  it('treats empty / NA / ".." as missing (null), not zero', () => {
    const r = validateRecords(['', 'NA', '..'].map((v) => ({ countryIso3: 'THA', indicatorCode: 'I1', year: 2020, value: v })));
    expect(r.valid.map((x) => x.value)).toEqual([null, null, null]);
  });
  it('reports invalid rows with row numbers instead of dropping them silently', () => {
    const r = validateRecords([
      { countryIso3: 'TH', indicatorCode: 'I1', year: 2020, value: 1 },
      { countryIso3: 'THA', indicatorCode: '', year: 1800, value: 'abc', status: 'MADE_UP' },
    ]);
    expect(r.valid).toHaveLength(0);
    expect(r.issues.some((i) => i.row === 1 && i.field === 'countryIso3')).toBe(true);
    const row2 = r.issues.filter((i) => i.row === 2).map((i) => i.field);
    expect(row2).toEqual(expect.arrayContaining(['indicatorCode', 'year', 'value', 'status']));
  });
});

describe('duplicates, missing data and outliers', () => {
  const rs = [
    rec({ id: 'a', year: 2019 }),
    rec({ id: 'b', year: 2019, value: 2 }),
    rec({ id: 'c', year: 2021, value: null }),
    rec({ id: 'd', countryIso3: 'MYS', year: 2019 }),
  ];
  it('groups duplicates by country × indicator × year and flags conflicts', () => {
    expect(findDuplicates(rs)).toEqual([{ key: 'THA|I1|2019', ids: ['a', 'b'], conflictingValues: true }]);
  });
  it('finds explicit nulls and absent cells within the observed year range', () => {
    const m = findMissing(rs, ['THA', 'MYS'], ['I1']);
    expect(m).toEqual(
      expect.arrayContaining([
        { countryIso3: 'THA', indicatorCode: 'I1', year: 2020, reason: 'absent' },
        { countryIso3: 'THA', indicatorCode: 'I1', year: 2021, reason: 'null-value' },
        { countryIso3: 'MYS', indicatorCode: 'I1', year: 2020, reason: 'absent' },
        { countryIso3: 'MYS', indicatorCode: 'I1', year: 2021, reason: 'absent' },
      ]),
    );
    expect(m).toHaveLength(4);
  });
  it('flags extreme cross-sectional values', () => {
    const cs = [10, 11, 9, 10, 12, 10, 11, 9, 10, 100].map((v, i) => rec({ id: `o${i}`, countryIso3: `C${String.fromCharCode(65 + i)}A`, value: v }));
    expect(findOutliers(cs).map((o) => o.id)).toEqual(['o9']);
  });
  it('classifies sources across all five governance categories', () => {
    expect(classifySources([rec({ status: 'VERIFIED' }), rec({ status: 'VERIFIED' }), rec({ status: 'EVIDENCE_GAP' })])).toEqual({
      VERIFIED: 2,
      SYNTHETIC: 0,
      ASSUMPTION: 0,
      EVIDENCE_GAP: 1,
      PENDING_VERIFICATION: 0,
    });
  });
});

describe('quality report on the synthetic demo dataset', () => {
  const q = qualityReport(DEMO_RECORDS, COUNTRIES.map((c) => c.iso3), INDICATORS.map((i) => i.code));
  it('detects exactly the documented, intentional defects', () => {
    expect(q.duplicates).toHaveLength(1);
    expect(q.duplicates[0].key).toBe('PHL|SH.DTH.NCOM.ZS|2019');
    expect(q.missing.filter((m) => m.reason === 'null-value')).toHaveLength(3);
    expect(q.missing.filter((m) => m.reason === 'absent')).toEqual([{ countryIso3: 'KHM', indicatorCode: 'SH.DYN.NCOM.ZS', year: 2016, reason: 'absent' }]);
  });
  it('score follows the documented weights (60/25/15)', () => {
    const completeness = q.withValue / (q.withValue + 1);
    const uniqueness = 1 - 1 / q.total;
    expect(q.score).toBe(Math.round(100 * (0.6 * completeness + 0.25 * uniqueness + 0.15 * 0)));
  });
});
