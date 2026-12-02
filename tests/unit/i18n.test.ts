import { describe, expect, it } from 'vitest';
import { dict } from '../../src/i18n/dict';
import { fmtCompact, fmtNum, fmtPct, fmtTHB } from '../../src/lib/format';

describe('bilingual dictionary', () => {
  it('every key has non-empty Thai and English text', () => {
    for (const [k, [th, en]] of Object.entries(dict)) {
      expect(th.trim(), k).not.toBe('');
      expect(en.trim(), k).not.toBe('');
    }
  });
  it('developer attribution is present in both languages', () => {
    expect(dict.developerName[0]).toBe('ผู้ช่วยศาสตราจารย์ ดร.เกษม ชูรัตน์');
    expect(dict.developerName[1]).toBe('Assistant Professor Dr. Kasem Chooratna');
  });
});

describe('number formatting', () => {
  it('formats numbers, currency and percentages per locale', () => {
    expect(fmtNum(1234567.891, 'en', 2)).toBe('1,234,567.89');
    expect(fmtTHB(1500, 'en')).toBe('1,500 THB');
    expect(fmtTHB(1500, 'th')).toBe('1,500 บาท');
    expect(fmtPct(0.125, 'en')).toBe('12.5%');
    expect(fmtCompact(30_000_000, 'th')).toBe('30.00 ล้าน');
    expect(fmtNum(null, 'en')).toBe('—');
    expect(fmtNum(NaN, 'th')).toBe('—');
  });
});
