import { IndicatorRecordSchema, type GovernanceStatus, type IndicatorRecord } from './types';
import { zScores } from './stats';

export interface ValidationIssue {
  row: number;
  field: string;
  message: string;
}

export interface ValidationResult {
  valid: IndicatorRecord[];
  issues: ValidationIssue[];
}

/** Coerces loosely typed rows (CSV/JSON) into validated IndicatorRecords; invalid rows are reported, not dropped silently. */
export function validateRecords(rows: Record<string, unknown>[], idPrefix = 'rec'): ValidationResult {
  const valid: IndicatorRecord[] = [];
  const issues: ValidationIssue[] = [];
  rows.forEach((raw, i) => {
    const valueRaw = raw.value;
    const value =
      valueRaw === null || valueRaw === undefined || valueRaw === '' || valueRaw === 'NA' || valueRaw === '..'
        ? null
        : Number(valueRaw);
    const candidate = {
      id: String(raw.id ?? '').trim() || `${idPrefix}-${i + 1}`,
      countryIso3: String(raw.countryIso3 ?? raw.iso3 ?? '').trim().toUpperCase(),
      indicatorCode: String(raw.indicatorCode ?? raw.indicator ?? '').trim(),
      year: Number(raw.year),
      value: value !== null && Number.isNaN(value) ? Number.NaN : value,
      unit: String(raw.unit ?? ''),
      status: String(raw.status ?? 'PENDING_VERIFICATION').trim().toUpperCase(),
      sourceId: String(raw.sourceId ?? ''),
      note: String(raw.note ?? ''),
    };
    const parsed = IndicatorRecordSchema.safeParse(candidate);
    if (parsed.success) valid.push(parsed.data);
    else
      for (const e of parsed.error.issues)
        issues.push({ row: i + 1, field: e.path.join('.') || '(row)', message: e.message });
  });
  return { valid, issues };
}

export const recordKey = (r: Pick<IndicatorRecord, 'countryIso3' | 'indicatorCode' | 'year'>) =>
  `${r.countryIso3}|${r.indicatorCode}|${r.year}`;

export interface DuplicateGroup {
  key: string;
  ids: string[];
  conflictingValues: boolean;
}

export function findDuplicates(records: IndicatorRecord[]): DuplicateGroup[] {
  const groups = new Map<string, IndicatorRecord[]>();
  for (const r of records) {
    const k = recordKey(r);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return [...groups.entries()]
    .filter(([, rs]) => rs.length > 1)
    .map(([key, rs]) => ({
      key,
      ids: rs.map((r) => r.id),
      conflictingValues: new Set(rs.map((r) => r.value)).size > 1,
    }));
}

export interface MissingCell {
  countryIso3: string;
  indicatorCode: string;
  year: number;
  reason: 'null-value' | 'absent';
}

/**
 * Detects missing data: explicit nulls plus absent country×indicator×year cells within the observed year range
 * of each indicator.
 */
export function findMissing(records: IndicatorRecord[], countries: string[], indicators: string[]): MissingCell[] {
  const present = new Map(records.map((r) => [recordKey(r), r]));
  const out: MissingCell[] = [];
  for (const ind of indicators) {
    const years = records.filter((r) => r.indicatorCode === ind).map((r) => r.year);
    if (!years.length) continue;
    const minY = Math.min(...years);
    const maxY = Math.max(...years);
    for (const c of countries)
      for (let y = minY; y <= maxY; y++) {
        const r = present.get(recordKey({ countryIso3: c, indicatorCode: ind, year: y }));
        if (!r) out.push({ countryIso3: c, indicatorCode: ind, year: y, reason: 'absent' });
        else if (r.value === null) out.push({ countryIso3: c, indicatorCode: ind, year: y, reason: 'null-value' });
      }
  }
  return out;
}

/** Flags values with |z| > threshold within each indicator×year cross-section. */
export function findOutliers(records: IndicatorRecord[], threshold = 2.5): { id: string; z: number }[] {
  const groups = new Map<string, IndicatorRecord[]>();
  for (const r of records) {
    if (r.value === null) continue;
    const k = `${r.indicatorCode}|${r.year}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const out: { id: string; z: number }[] = [];
  for (const rs of groups.values()) {
    if (rs.length < 4) continue;
    const zs = zScores(rs.map((r) => r.value as number));
    rs.forEach((r, i) => {
      if (Math.abs(zs[i]) > threshold) out.push({ id: r.id, z: zs[i] });
    });
  }
  return out;
}

export function classifySources(records: IndicatorRecord[]): Record<GovernanceStatus, number> {
  const out: Record<GovernanceStatus, number> = {
    VERIFIED: 0,
    SYNTHETIC: 0,
    ASSUMPTION: 0,
    EVIDENCE_GAP: 0,
    PENDING_VERIFICATION: 0,
  };
  for (const r of records) out[r.status]++;
  return out;
}

export interface QualityReport {
  total: number;
  withValue: number;
  completeness: number;
  duplicates: DuplicateGroup[];
  missing: MissingCell[];
  outliers: { id: string; z: number }[];
  byStatus: Record<GovernanceStatus, number>;
  /** Composite 0–100 score: completeness 60%, uniqueness 25%, verification share 15%. */
  score: number;
}

export function qualityReport(records: IndicatorRecord[], countries: string[], indicators: string[]): QualityReport {
  const duplicates = findDuplicates(records);
  const missing = findMissing(records, countries, indicators);
  const outliers = findOutliers(records);
  const byStatus = classifySources(records);
  const withValue = records.filter((r) => r.value !== null).length;
  const expectedCells = withValue + missing.filter((m) => m.reason === 'absent').length;
  const completeness = expectedCells ? withValue / expectedCells : 0;
  const dupRecords = duplicates.reduce((s, d) => s + d.ids.length - 1, 0);
  const uniqueness = records.length ? 1 - dupRecords / records.length : 1;
  const verifiedShare = records.length ? byStatus.VERIFIED / records.length : 0;
  const score = Math.round(100 * (0.6 * completeness + 0.25 * uniqueness + 0.15 * verifiedShare));
  return { total: records.length, withValue, completeness, duplicates, missing, outliers, byStatus, score };
}
