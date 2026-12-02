import Papa from 'papaparse';
import type { IndicatorRecord } from './types';
import { validateRecords, type ValidationResult } from './dataQuality';

export const RECORD_COLUMNS = [
  'id',
  'countryIso3',
  'indicatorCode',
  'year',
  'value',
  'unit',
  'status',
  'sourceId',
  'note',
] as const;

/** Neutralises spreadsheet formula injection (CWE-1236) in exported text cells. */
export function sanitizeCell(v: unknown): unknown {
  if (typeof v !== 'string') return v;
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function recordsToCsv(records: IndicatorRecord[]): string {
  return Papa.unparse({
    fields: [...RECORD_COLUMNS],
    data: records.map((r) => RECORD_COLUMNS.map((c) => sanitizeCell(r[c] ?? ''))),
  });
}

export type ImportFormat = 'long-csv' | 'worldbank-wide-csv' | 'worldbank-api-json' | 'records-json';

export interface ImportResult extends ValidationResult {
  format: ImportFormat;
}

/** Detects the World Bank bulk-download layout ("Country Name","Country Code","Indicator Name","Indicator Code",years…). */
function isWorldBankWide(text: string): boolean {
  return /"?Country Name"?\s*,\s*"?Country Code"?\s*,\s*"?Indicator Name"?\s*,\s*"?Indicator Code"?/.test(text);
}

function parseWorldBankWide(text: string, sourceId: string): Record<string, unknown>[] {
  const start = text.search(/"?Country Name"?\s*,/);
  const parsed = Papa.parse<string[]>(text.slice(start), { skipEmptyLines: true });
  const [header, ...rows] = parsed.data;
  const yearCols = header
    .map((h, i) => ({ y: Number(h), i }))
    .filter((c) => Number.isInteger(c.y) && c.y >= 1960 && c.y <= 2100);
  const out: Record<string, unknown>[] = [];
  for (const row of rows) {
    const iso3 = row[1];
    const code = row[3];
    if (!iso3 || !code) continue;
    for (const { y, i } of yearCols) {
      const cell = row[i];
      if (cell === undefined || cell === '') continue;
      out.push({
        id: `wb-${iso3}-${code}-${y}`,
        countryIso3: iso3,
        indicatorCode: code,
        year: y,
        value: cell,
        status: 'PENDING_VERIFICATION',
        sourceId,
        note: 'Imported from World Bank WDI bulk CSV; requires reviewer confirmation before VERIFIED.',
      });
    }
  }
  return out;
}

interface WbApiRow {
  indicator?: { id?: string };
  countryiso3code?: string;
  date?: string;
  value?: number | null;
  unit?: string;
}

function parseWorldBankApi(json: unknown, sourceId: string): Record<string, unknown>[] | null {
  if (!Array.isArray(json) || json.length < 2 || !Array.isArray(json[1])) return null;
  const rows = json[1] as WbApiRow[];
  if (!rows.every((r) => r && typeof r === 'object' && 'countryiso3code' in r && 'date' in r)) return null;
  return rows
    .filter((r) => r.value !== null && r.value !== undefined && r.countryiso3code)
    .map((r) => ({
      id: `wb-${r.countryiso3code}-${r.indicator?.id}-${r.date}`,
      countryIso3: r.countryiso3code,
      indicatorCode: r.indicator?.id ?? '',
      year: Number(r.date),
      value: r.value,
      unit: r.unit ?? '',
      status: 'PENDING_VERIFICATION',
      sourceId,
      note: 'Imported from World Bank Indicators API JSON; requires reviewer confirmation before VERIFIED.',
    }));
}

export function importText(text: string, fileName: string, sourceId = 'ev-wb-wdi'): ImportResult {
  const trimmed = text.replace(/^﻿/, '').trim();
  if (/\.json$/i.test(fileName) || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    let json: unknown;
    try {
      json = JSON.parse(trimmed);
    } catch (e) {
      return { format: 'records-json', valid: [], issues: [{ row: 0, field: '(file)', message: `Invalid JSON: ${(e as Error).message}` }] };
    }
    const wb = parseWorldBankApi(json, sourceId);
    if (wb) return { format: 'worldbank-api-json', ...validateRecords(wb, 'wb') };
    const arr = Array.isArray(json) ? json : (json as { records?: unknown }).records;
    if (!Array.isArray(arr))
      return { format: 'records-json', valid: [], issues: [{ row: 0, field: '(file)', message: 'JSON must be an array of records or {"records": [...]}' }] };
    return { format: 'records-json', ...validateRecords(arr as Record<string, unknown>[], 'json') };
  }
  if (isWorldBankWide(trimmed)) {
    return { format: 'worldbank-wide-csv', ...validateRecords(parseWorldBankWide(trimmed, sourceId), 'wb') };
  }
  const parsed = Papa.parse<Record<string, string>>(trimmed, { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim() });
  const result = validateRecords(parsed.data, 'csv');
  for (const e of parsed.errors) result.issues.push({ row: (e.row ?? -1) + 1, field: '(csv)', message: e.message });
  return { format: 'long-csv', ...result };
}

export function downloadText(content: string, fileName: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
