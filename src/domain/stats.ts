/** Descriptive and trend statistics used by charts and rule-based interpretation. */

export const finite = (xs: (number | null | undefined)[]): number[] =>
  xs.filter((x): x is number => typeof x === 'number' && Number.isFinite(x));

export function mean(xs: number[]): number | null {
  return xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null;
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Sample standard deviation (n − 1). */
export function sd(xs: number[]): number | null {
  if (xs.length < 2) return null;
  const m = mean(xs) as number;
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
}

export interface LinearFit {
  slope: number;
  intercept: number;
  r2: number;
  n: number;
}

/** Ordinary least squares y = a + b·x. Returns null for fewer than 2 points or zero x-variance. */
export function linearFit(points: { x: number; y: number }[]): LinearFit | null {
  const n = points.length;
  if (n < 2) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of points) {
    sxx += (p.x - mx) ** 2;
    sxy += (p.x - mx) * (p.y - my);
    syy += (p.y - my) ** 2;
  }
  if (sxx === 0) return null;
  const slope = sxy / sxx;
  const intercept = my - slope * mx;
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);
  return { slope, intercept, r2, n };
}

/** Compound annual growth rate between first and last observation. */
export function cagr(first: number, last: number, years: number): number | null {
  if (years <= 0 || first <= 0 || last <= 0) return null;
  return Math.pow(last / first, 1 / years) - 1;
}

export function percentChange(from: number, to: number): number | null {
  return from === 0 ? null : (to - from) / Math.abs(from);
}

/** Rank (1 = highest value) of `target` within `values`; ties share the best rank. */
export function rankDescending(values: number[], target: number): number {
  return values.filter((v) => v > target).length + 1;
}

/** z-scores; empty when sd is 0 or undefined. */
export function zScores(xs: number[]): number[] {
  const m = mean(xs);
  const s = sd(xs);
  if (m === null || s === null || s === 0) return xs.map(() => 0);
  return xs.map((x) => (x - m) / s);
}
