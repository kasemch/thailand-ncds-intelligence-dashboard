import { describe, expect, it } from 'vitest';
import { budgetImpact, evaluateIntervention, evaluateScenario, incrementalAnalysis, pairwiseIcer, safeDiv } from '../../src/domain/calculations';
import { DEMO_SCENARIO } from '../../src/data/demo';
import type { Intervention } from '../../src/domain/types';

const community = DEMO_SCENARIO.interventions.find((i) => i.id === 'community')!;
const primary = DEMO_SCENARIO.interventions.find((i) => i.id === 'primarycare')!;

describe('evaluateIntervention — hand-calculated reference values', () => {
  it('budget-constrained case (community clubs)', () => {
    const r = evaluateIntervention(community, 30_000_000, 160_000);
    // n_afford = floor((30,000,000 − 2,000,000) / 1,200) = floor(23,333.33) = 23,333
    expect(r.affordableParticipants).toBe(23_333);
    expect(r.capacity).toBe(60_000); // 400,000 × 0.15
    expect(r.participants).toBe(23_333);
    expect(r.capacityConstrained).toBe(false);
    expect(r.totalCost).toBe(29_999_600); // 2,000,000 + 23,333 × 1,200
    expect(r.budgetUtilization).toBeCloseTo(0.99998667, 8);
    expect(r.unspent).toBe(400);
    expect(r.achievers).toBeCloseTo(10_499.85, 6); // 23,333 × 0.45
    expect(r.incrementalAchievers).toBeCloseTo(4_666.6, 6); // 23,333 × 0.20
    expect(r.dalysAverted).toBeCloseTo(233.33, 6); // 4,666.6 × 0.05
    expect(r.costPerParticipant).toBeCloseTo(29_999_600 / 23_333, 6);
    expect(r.costPerAchiever).toBeCloseTo(29_999_600 / 10_499.85, 6);
    expect(r.costPerIncrementalAchiever).toBeCloseTo(29_999_600 / 4_666.6, 6);
    expect(r.costPerDaly).toBeCloseTo(29_999_600 / 233.33, 4);
    expect(r.netMonetaryBenefit).toBeCloseTo(160_000 * 233.33 - 29_999_600, 4); // 7,333,200
  });

  it('capacity-constrained case (primary care) leaves budget unspent', () => {
    const r = evaluateIntervention(primary, 30_000_000, 160_000);
    expect(r.affordableParticipants).toBe(47_500); // floor(28,500,000 / 600)
    expect(r.capacity).toBe(40_000); // 200,000 × 0.2
    expect(r.participants).toBe(40_000);
    expect(r.capacityConstrained).toBe(true);
    expect(r.totalCost).toBe(25_500_000);
    expect(r.budgetUtilization).toBeCloseTo(0.85, 12);
    expect(r.unspent).toBe(4_500_000);
    expect(r.dalysAverted).toBeCloseTo(240, 9); // 40,000 × 0.12 × 0.05
    expect(r.costPerDaly).toBeCloseTo(106_250, 6);
  });

  it('budget below fixed cost → programme not launched, ratios undefined', () => {
    const r = evaluateIntervention(community, 1_000_000, 160_000);
    expect(r.participants).toBe(0);
    expect(r.totalCost).toBe(0);
    expect(r.costPerParticipant).toBeNull();
    expect(r.costPerAchiever).toBeNull();
    expect(r.costPerDaly).toBeNull();
    expect(r.netMonetaryBenefit).toBe(0);
  });

  it('no incremental effect (a = b) → cost per DALY is null, NMB = −cost', () => {
    const iv: Intervention = { ...community, achievementRate: 0.25, baselineRate: 0.25 };
    const r = evaluateIntervention(iv, 30_000_000, 160_000);
    expect(r.incrementalAchievers).toBe(0);
    expect(r.costPerIncrementalAchiever).toBeNull();
    expect(r.costPerDaly).toBeNull();
    expect(r.netMonetaryBenefit).toBe(-r.totalCost);
  });

  it('evaluateScenario returns one result per intervention in order', () => {
    const rs = evaluateScenario(DEMO_SCENARIO);
    expect(rs.map((r) => r.id)).toEqual(DEMO_SCENARIO.interventions.map((i) => i.id));
  });

  it('safeDiv guards zero and non-finite denominators', () => {
    expect(safeDiv(1, 0)).toBeNull();
    expect(safeDiv(1, Infinity)).toBeNull();
    expect(safeDiv(6, 3)).toBe(2);
  });
});

describe('incrementalAnalysis — dominance and ICER frontier', () => {
  const rows = incrementalAnalysis([
    { id: 'A', cost: 100, effect: 10 },
    { id: 'B', cost: 200, effect: 15 },
    { id: 'C', cost: 300, effect: 30 },
    { id: 'D', cost: 150, effect: 5 },
  ]);
  const get = (id: string) => rows.find((r) => r.id === id)!;

  it('orders by cost with status quo as reference', () => {
    expect(rows.map((r) => r.id)).toEqual(['status-quo', 'A', 'D', 'B', 'C']);
    expect(get('status-quo').status).toBe('reference');
  });
  it('flags strong dominance (D costs more, yields less than A)', () => expect(get('D').status).toBe('dominated'));
  it('flags extended dominance (B: ICER 20 > next ICER 6.67)', () => expect(get('B').status).toBe('extendedly-dominated'));
  it('computes ICERs against the previous non-dominated option', () => {
    expect(get('A').icer).toBeCloseTo(10, 12); // 100/10 vs status quo
    expect(get('C').icer).toBeCloseTo(10, 12); // (300−100)/(30−10)
    expect(get('C').comparatorId).toBe('A');
  });
});

describe('pairwiseIcer', () => {
  it('labels dominance correctly', () => {
    expect(pairwiseIcer({ cost: 50, effect: 10 }, { cost: 100, effect: 5 }).label).toBe('dominant');
    expect(pairwiseIcer({ cost: 100, effect: 5 }, { cost: 50, effect: 10 }).label).toBe('dominated');
    expect(pairwiseIcer({ cost: 10, effect: 1 }, { cost: 10, effect: 1 }).label).toBe('equal');
    expect(pairwiseIcer({ cost: 200, effect: 20 }, { cost: 100, effect: 10 })).toEqual({ icer: 10, label: 'icer' });
  });
});

describe('budgetImpact', () => {
  const iv: Intervention = { ...community, fixedCost: 100, costPerParticipant: 10 };
  it('applies fixed cost once and discounts at (1+r)^(t−1)', () => {
    const b = budgetImpact(iv, 5, 3, 0.1, 0);
    expect(b.map((y) => y.nominalCost)).toEqual([150, 50, 50]);
    expect(b[1].discountedCost).toBeCloseTo(50 / 1.1, 10);
    expect(b[2].discountedCost).toBeCloseTo(50 / 1.21, 10);
    expect(b[2].cumulativeDiscounted).toBeCloseTo(150 + 50 / 1.1 + 50 / 1.21, 10);
  });
  it('applies cost growth to variable cost only', () => {
    const b = budgetImpact(iv, 5, 2, 0, 0.1);
    expect(b[0].nominalCost).toBeCloseTo(150, 10);
    expect(b[1].nominalCost).toBeCloseTo(55, 10);
  });
  it('zero participants → zero budget impact', () => {
    expect(budgetImpact(iv, 0, 3, 0.03, 0.02).every((y) => y.nominalCost === 0)).toBe(true);
  });
});
