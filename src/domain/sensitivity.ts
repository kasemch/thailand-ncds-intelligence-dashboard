import { evaluateIntervention, type InterventionResult } from './calculations';
import type { Assumption, Scenario } from './types';

export type OutcomeMetric = 'netMonetaryBenefit' | 'costPerDaly' | 'costPerAchiever' | 'dalysAverted' | 'participants';
export const OUTCOME_METRICS: OutcomeMetric[] = [
  'netMonetaryBenefit',
  'costPerDaly',
  'costPerAchiever',
  'dalysAverted',
  'participants',
];

const SCENARIO_FIELDS = ['budget', 'wtpPerDaly', 'discountRate', 'costGrowth'] as const;
type ScenarioField = (typeof SCENARIO_FIELDS)[number];

/** Returns a deep-cloned scenario with one parameter (path "ivId.param" or "scenario.field") replaced. */
export function withParameter(s: Scenario, path: string, value: number): Scenario {
  const [head, field] = path.split('.');
  if (head === 'scenario') {
    if (!SCENARIO_FIELDS.includes(field as ScenarioField)) throw new Error(`Unknown scenario field: ${field}`);
    return { ...s, [field]: value };
  }
  let found = false;
  const interventions = s.interventions.map((iv) => {
    if (iv.id !== head) return iv;
    if (!(field in iv) || typeof (iv as Record<string, unknown>)[field] !== 'number') {
      throw new Error(`Unknown intervention parameter: ${path}`);
    }
    found = true;
    return { ...iv, [field]: value };
  });
  if (!found) throw new Error(`Unknown intervention: ${head}`);
  return { ...s, interventions };
}

export function readParameter(s: Scenario, path: string): number {
  const [head, field] = path.split('.');
  if (head === 'scenario') return (s as unknown as Record<string, number>)[field];
  const iv = s.interventions.find((i) => i.id === head);
  if (!iv) throw new Error(`Unknown intervention: ${head}`);
  return (iv as unknown as Record<string, number>)[field];
}

export function outcome(s: Scenario, interventionId: string, metric: OutcomeMetric): number | null {
  const iv = s.interventions.find((i) => i.id === interventionId);
  if (!iv) throw new Error(`Unknown intervention: ${interventionId}`);
  const r: InterventionResult = evaluateIntervention(iv, s.budget, s.wtpPerDaly);
  return r[metric];
}

export interface TornadoBar {
  path: string;
  label: string;
  low: number;
  high: number;
  base: number;
  outcomeLow: number | null;
  outcomeHigh: number | null;
  outcomeBase: number | null;
  /** |outcomeHigh − outcomeLow| (null outcomes contribute 0). */
  swing: number;
  /** True when NMB changes sign within the range (decision is not robust). */
  crossesZero: boolean;
}

/**
 * One-way sensitivity analysis: each parameter varied across [low, high] holding others at base.
 * Bars are sorted by descending swing (tornado ordering).
 */
export function oneWay(
  s: Scenario,
  interventionId: string,
  metric: OutcomeMetric,
  ranges: { path: string; label: string; low: number; high: number }[],
): TornadoBar[] {
  const outcomeBase = outcome(s, interventionId, metric);
  const bars = ranges.map((r) => {
    const base = readParameter(s, r.path);
    const outcomeLow = outcome(withParameter(s, r.path, r.low), interventionId, metric);
    const outcomeHigh = outcome(withParameter(s, r.path, r.high), interventionId, metric);
    const swing = outcomeLow === null || outcomeHigh === null ? 0 : Math.abs(outcomeHigh - outcomeLow);
    const crossesZero =
      outcomeLow !== null && outcomeHigh !== null && Math.sign(outcomeLow) !== Math.sign(outcomeHigh);
    return { ...r, base, outcomeLow, outcomeHigh, outcomeBase, swing, crossesZero };
  });
  return bars.sort((a, b) => b.swing - a.swing);
}

export function linspace(a: number, b: number, n: number): number[] {
  if (n < 2) return [a];
  return Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
}

export interface TwoWayGrid {
  xPath: string;
  yPath: string;
  xs: number[];
  ys: number[];
  /** values[yi][xi] */
  values: (number | null)[][];
}

export function twoWay(
  s: Scenario,
  interventionId: string,
  metric: OutcomeMetric,
  x: { path: string; low: number; high: number },
  y: { path: string; low: number; high: number },
  steps = 11,
): TwoWayGrid {
  const xs = linspace(x.low, x.high, steps);
  const ys = linspace(y.low, y.high, steps);
  const values = ys.map((yv) =>
    xs.map((xv) => outcome(withParameter(withParameter(s, x.path, xv), y.path, yv), interventionId, metric)),
  );
  return { xPath: x.path, yPath: y.path, xs, ys, values };
}

export interface ThresholdResult {
  found: boolean;
  value: number | null;
  /** Outcome evaluated at range ends. */
  atLow: number | null;
  atHigh: number | null;
  iterations: number;
}

/**
 * Threshold analysis: finds the parameter value within [low, high] at which `metric` equals `target`
 * (default: NMB = 0, i.e. ICER equals the willingness-to-pay threshold) using bisection.
 * Requires a sign change of (metric − target) between the range ends; otherwise reports not found.
 */
export function threshold(
  s: Scenario,
  interventionId: string,
  path: string,
  low: number,
  high: number,
  metric: OutcomeMetric = 'netMonetaryBenefit',
  target = 0,
  tol = 1e-10,
  maxIter = 200,
): ThresholdResult {
  const f = (v: number) => {
    const o = outcome(withParameter(s, path, v), interventionId, metric);
    return o === null ? null : o - target;
  };
  const fl = f(low);
  const fh = f(high);
  const atLow = fl === null ? null : fl + target;
  const atHigh = fh === null ? null : fh + target;
  if (fl === null || fh === null) return { found: false, value: null, atLow, atHigh, iterations: 0 };
  if (fl === 0) return { found: true, value: low, atLow, atHigh, iterations: 0 };
  if (fh === 0) return { found: true, value: high, atLow, atHigh, iterations: 0 };
  if (Math.sign(fl) === Math.sign(fh)) return { found: false, value: null, atLow, atHigh, iterations: 0 };
  let a = low;
  let b = high;
  let fa = fl;
  let i = 0;
  for (; i < maxIter && Math.abs(b - a) > tol * Math.max(1, Math.abs(a)); i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fm === null) break;
    if (fm === 0) {
      a = b = m;
      break;
    }
    if (Math.sign(fm) === Math.sign(fa)) {
      a = m;
      fa = fm;
    } else b = m;
  }
  return { found: true, value: (a + b) / 2, atLow, atHigh, iterations: i };
}

/** Builds sensitivity ranges for one intervention from the Assumption Register (plus scenario-level ones). */
export function rangesFromAssumptions(assumptions: Assumption[], interventionId: string, lang: 'th' | 'en') {
  return assumptions
    .filter((a) => a.target.startsWith(`${interventionId}.`) || a.target.startsWith('scenario.'))
    .filter((a) => a.low < a.high)
    .map((a) => ({ path: a.target, label: lang === 'th' ? a.titleTh : a.titleEn, low: a.low, high: a.high }));
}
