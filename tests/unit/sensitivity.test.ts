import { describe, expect, it } from 'vitest';
import { linspace, oneWay, outcome, rangesFromAssumptions, readParameter, threshold, twoWay, withParameter } from '../../src/domain/sensitivity';
import { DEMO_ASSUMPTIONS, DEMO_SCENARIO } from '../../src/data/demo';

const s = DEMO_SCENARIO;

describe('parameter access', () => {
  it('reads and replaces intervention and scenario parameters immutably', () => {
    const s2 = withParameter(s, 'community.achievementRate', 0.5);
    expect(readParameter(s2, 'community.achievementRate')).toBe(0.5);
    expect(readParameter(s, 'community.achievementRate')).toBe(0.45);
    expect(readParameter(withParameter(s, 'scenario.budget', 1), 'scenario.budget')).toBe(1);
  });
  it('rejects unknown targets', () => {
    expect(() => withParameter(s, 'nope.achievementRate', 1)).toThrow();
    expect(() => withParameter(s, 'community.nope', 1)).toThrow();
    expect(() => withParameter(s, 'scenario.interventions', 1)).toThrow();
  });
});

describe('one-way sensitivity (tornado)', () => {
  const ranges = rangesFromAssumptions(DEMO_ASSUMPTIONS, 'community', 'en');
  const bars = oneWay(s, 'community', 'netMonetaryBenefit', ranges);
  it('uses only community and scenario-level assumptions', () => {
    expect(ranges.every((r) => r.path.startsWith('community.') || r.path.startsWith('scenario.'))).toBe(true);
    expect(bars.length).toBe(ranges.length);
  });
  it('is sorted by descending swing', () => {
    for (let i = 1; i < bars.length; i++) expect(bars[i - 1].swing).toBeGreaterThanOrEqual(bars[i].swing);
  });
  it('matches direct evaluation at range ends', () => {
    const b = bars.find((x) => x.path === 'community.achievementRate')!;
    expect(b.outcomeLow).toBeCloseTo(outcome(withParameter(s, b.path, 0.3), 'community', 'netMonetaryBenefit')!, 6);
    // NMB at a = 0.6: ΔA = 23,333 × 0.35 = 8,166.55; DALY = 408.3275; NMB = 160,000 × 408.3275 − 29,999,600
    expect(b.outcomeHigh).toBeCloseTo(160_000 * 408.3275 - 29_999_600, 3);
  });
  it('discount rate does not affect NMB (zero swing)', () => {
    expect(bars.find((x) => x.path === 'scenario.discountRate')!.swing).toBe(0);
  });
});

describe('two-way sensitivity', () => {
  it('produces a steps × steps grid', () => {
    const g = twoWay(s, 'mhealth', 'costPerDaly', { path: 'mhealth.costPerParticipant', low: 200, high: 600 }, { path: 'mhealth.achievementRate', low: 0.22, high: 0.4 }, 5);
    expect(g.xs).toEqual([200, 300, 400, 500, 600]);
    expect(g.values).toHaveLength(5);
    expect(g.values[0]).toHaveLength(5);
  });
  it('linspace endpoints are exact', () => {
    expect(linspace(0, 1, 3)).toEqual([0, 0.5, 1]);
    expect(linspace(2, 9, 1)).toEqual([2]);
  });
});

describe('threshold analysis', () => {
  it('finds the DALY-per-achiever value where NMB = 0 (analytical solution)', () => {
    // NMB = λ × ΔA × d − TC = 0  ⇒  d* = TC / (λ × ΔA) = 29,999,600 / (160,000 × 4,666.6)
    const expected = 29_999_600 / (160_000 * 4_666.6);
    const r = threshold(s, 'community', 'community.dalyPerAchiever', 0.01, 0.1);
    expect(r.found).toBe(true);
    expect(r.value!).toBeCloseTo(expected, 6);
  });
  it('finds the WTP threshold equal to cost per DALY', () => {
    const r = threshold(s, 'community', 'scenario.wtpPerDaly', 50_000, 300_000);
    expect(r.value!).toBeCloseTo(29_999_600 / 233.33, 2);
  });
  it('reports not found when sign does not change', () => {
    const r = threshold(s, 'community', 'community.dalyPerAchiever', 0.06, 0.08);
    expect(r.found).toBe(false);
    expect(r.value).toBeNull();
  });
});
