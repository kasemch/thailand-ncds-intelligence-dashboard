export type Lang = 'th' | 'en';

const locale = (lang: Lang) => (lang === 'th' ? 'th-TH' : 'en-US');

export function fmtNum(v: number | null | undefined, lang: Lang, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return new Intl.NumberFormat(locale(lang), { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v);
}

export function fmtTHB(v: number | null | undefined, lang: Lang, digits = 0): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${fmtNum(v, lang, digits)} ${lang === 'th' ? 'บาท' : 'THB'}`;
}

export function fmtPct(v: number | null | undefined, lang: Lang, digits = 1): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  return `${fmtNum(v * 100, lang, digits)}%`;
}

/** Compact number, e.g. 30,000,000 → "30M" / "30 ล้าน". */
export function fmtCompact(v: number | null | undefined, lang: Lang): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return '—';
  if (lang === 'th' && Math.abs(v) >= 1e6) return `${fmtNum(v / 1e6, lang, 2)} ล้าน`;
  return new Intl.NumberFormat(locale(lang), { notation: 'compact', maximumFractionDigits: 2 }).format(v);
}

export function fmtDateTime(iso: string, lang: Lang): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

export const uid = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
