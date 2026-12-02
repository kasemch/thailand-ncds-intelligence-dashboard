import { describe, expect, it } from 'vitest';
import { cagr, finite, linearFit, mean, median, percentChange, rankDescending, sd, zScores } from '../../src/domain/stats';

describe('descriptive statistics', () => {
  it('mean / median / sample sd', () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(mean([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    // Sample SD of [2,4,4,4,5,5,7,9]: mean 5, SS = 32, var = 32/7
    expect(sd([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(Math.sqrt(32 / 7), 12);
    expect(sd([1])).toBeNull();
  });
  it('finite filter drops null/NaN/Infinity', () => {
    expect(finite([1, null, NaN, Infinity, 2, undefined])).toEqual([1, 2]);
  });
  it('rankDescending gives ties the best rank', () => {
    expect(rankDescending([5, 3, 3, 1], 3)).toBe(2);
    expect(rankDescending([5, 3, 3, 1], 5)).toBe(1);
  });
  it('zScores are 0 when variance is 0', () => {
    expect(zScores([2, 2, 2])).toEqual([0, 0, 0]);
    const z = zScores([1, 2, 3]);
    expect(z[0]).toBeCloseTo(-1, 12);
    expect(z[2]).toBeCloseTo(1, 12);
  });
});

describe('trend statistics', () => {
  it('OLS recovers an exact line', () => {
    const f = linearFit([{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 3, y: 6 }])!;
    expect(f.slope).toBeCloseTo(2, 12);
    expect(f.intercept).toBeCloseTo(0, 12);
    expect(f.r2).toBeCloseTo(1, 12);
  });
  it('OLS on noisy data matches textbook values', () => {
    // x = 1..5, y = [2, 4, 5, 4, 5]: slope = 0.6, intercept = 2.2, R² = 0.6
    const f = linearFit([2, 4, 5, 4, 5].map((y, i) => ({ x: i + 1, y })))!;
    expect(f.slope).toBeCloseTo(0.6, 12);
    expect(f.intercept).toBeCloseTo(2.2, 12);
    expect(f.r2).toBeCloseTo(0.6, 12);
  });
  it('OLS returns null for degenerate input', () => {
    expect(linearFit([{ x: 1, y: 1 }])).toBeNull();
    expect(linearFit([{ x: 1, y: 1 }, { x: 1, y: 2 }])).toBeNull();
  });
  it('CAGR and percent change', () => {
    expect(cagr(100, 121, 2)).toBeCloseTo(0.1, 12);
    expect(cagr(0, 10, 2)).toBeNull();
    expect(percentChange(50, 75)).toBeCloseTo(0.5, 12);
    expect(percentChange(0, 1)).toBeNull();
  });
});
