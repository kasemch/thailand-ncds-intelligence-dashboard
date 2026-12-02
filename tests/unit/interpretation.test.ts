import { describe, expect, it } from 'vitest';
import { crossSection, interpretComparison, interpretScenario, interpretTornado, interpretTrend, latestComparableYear, syntheticCaveat } from '../../src/domain/interpretation';
import { evaluateScenario, incrementalAnalysis } from '../../src/domain/calculations';
import { buildPolicyBrief } from '../../src/domain/policyBrief';
import { createDemoData, DEMO_SCENARIO } from '../../src/data/demo';
import type { IndicatorMeta, IndicatorRecord } from '../../src/domain/types';

const meta: IndicatorMeta = { code: 'I', nameEn: 'Ind', nameTh: 'ตัวชี้วัด', unit: '%', higherIsWorse: true };
const r = (c: string, y: number, v: number | null, status: IndicatorRecord['status'] = 'VERIFIED'): IndicatorRecord => ({ id: `${c}${y}`, countryIso3: c, indicatorCode: 'I', year: y, value: v, unit: '%', status, sourceId: 's', note: '' });

describe('rule-based interpretation', () => {
  const recs = [r('THA', 2020, 10), r('MYS', 2020, 20), r('SGP', 2020, 30), r('IDN', 2020, 40), r('THA', 2021, 9), r('MYS', 2021, 5), r('THA', 2019, 11)];
  it('latest comparable year requires the focus country plus ≥3 comparators', () => {
    expect(latestComparableYear(recs, 'I')).toBe(2020);
  });
  it('cross-section de-duplicates by country', () => {
    expect(crossSection([...recs, r('THA', 2020, 99)], 'I', 2020).find((x) => x.countryIso3 === 'THA')!.value).toBe(10);
  });
  it('comparison: below median on a higher-is-worse indicator is favourable', () => {
    const [i] = interpretComparison(recs, meta);
    expect(i.level).toBe('positive');
    expect(i.en).toContain('below the ASEAN median (25.0)');
    expect(i.en).toContain('ranking 4 of 4');
  });
  it('trend: falling values on a higher-is-worse indicator are favourable', () => {
    const [i] = interpretTrend(recs, meta);
    expect(i.level).toBe('positive');
    expect(i.en).toMatch(/falling by 1\.00 %\/year/);
  });
  it('trend needs at least 3 points', () => {
    expect(interpretTrend([r('THA', 2020, 1), r('THA', 2021, 2)], meta)[0].id).toBe('trend-none');
  });
  it('synthetic caveat appears only when synthetic data are present', () => {
    expect(syntheticCaveat(recs)).toBeNull();
    expect(syntheticCaveat([r('THA', 2020, 1, 'SYNTHETIC')])?.level).toBe('caution');
  });
  it('scenario insights name the lowest cost-per-DALY option and always add the simulation caveat', () => {
    const res = evaluateScenario(DEMO_SCENARIO);
    const fr = incrementalAnalysis(res.map((x) => ({ id: x.id, cost: x.totalCost, effect: x.dalysAverted })));
    const ins = interpretScenario(res, fr, DEMO_SCENARIO.wtpPerDaly, DEMO_SCENARIO.budget);
    expect(ins.find((i) => i.id === 'scn-best')!.en).toContain('Physical activity prescription in primary care');
    expect(ins.some((i) => i.id === 'scn-capacity')).toBe(true);
    expect(ins.some((i) => i.id === 'scn-model-caveat')).toBe(true);
  });
  it('tornado insight flags non-robust conclusions', () => {
    const base = { path: 'p', label: 'P', low: 0, high: 1, base: 0.5, outcomeBase: 1, swing: 10 };
    expect(interpretTornado([{ ...base, outcomeLow: -5, outcomeHigh: 5, crossesZero: true }])[1].id).toBe('sa-flip');
    expect(interpretTornado([{ ...base, outcomeLow: 1, outcomeHigh: 11, crossesZero: false }])[1].id).toBe('sa-robust');
  });
});

describe('policy brief generation', () => {
  const d = createDemoData();
  const res = evaluateScenario(d.scenario);
  const fr = incrementalAnalysis(res.map((x) => ({ id: x.id, cost: x.totalCost, effect: x.dalysAverted })));
  const b = buildPolicyBrief(d, res, fr, new Date('2026-12-01T00:00:00Z'));
  it('is Thai, lists every option and discloses synthetic status', () => {
    expect(b.title).toMatch(/[ก-๙]/);
    expect(b.options).toHaveLength(d.scenario.interventions.length);
    expect(b.governance).toContain('ข้อมูลสังเคราะห์');
    expect(b.limitations[0]).toContain('100%');
  });
  it('cites only references present in the Evidence Register', () => {
    const ids = new Set(d.evidence.map((e) => e.id));
    expect(b.referenceIds.length).toBeGreaterThan(0);
    expect(b.referenceIds.every((id) => ids.has(id))).toBe(true);
  });
  it('tags context figures with their governance status', () => {
    expect(b.context.length).toBeGreaterThan(0);
    expect(b.context.every((c) => c.includes('[ข้อมูลสังเคราะห์]'))).toBe(true);
  });
});
