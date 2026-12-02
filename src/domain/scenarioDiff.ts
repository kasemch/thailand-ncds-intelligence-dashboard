import type { Scenario } from './types';
import { evaluateScenario, type InterventionResult } from './calculations';

export interface ParamDiff {
  path: string;
  before: unknown;
  after: unknown;
}

const SCALAR_FIELDS = ['name', 'budget', 'horizonYears', 'discountRate', 'costGrowth', 'wtpPerDaly'] as const;

/** Parameter-level differences between two scenarios (added/removed interventions included). */
export function diffScenarios(a: Scenario, b: Scenario): ParamDiff[] {
  const out: ParamDiff[] = [];
  for (const f of SCALAR_FIELDS) if (a[f] !== b[f]) out.push({ path: `scenario.${f}`, before: a[f], after: b[f] });
  const ids = [...new Set([...a.interventions.map((i) => i.id), ...b.interventions.map((i) => i.id)])];
  for (const id of ids) {
    const x = a.interventions.find((i) => i.id === id);
    const y = b.interventions.find((i) => i.id === id);
    if (!x || !y) {
      out.push({ path: `${id}`, before: x ? 'present' : 'absent', after: y ? 'present' : 'absent' });
      continue;
    }
    for (const k of Object.keys(y) as (keyof typeof y)[]) if (x[k] !== y[k]) out.push({ path: `${id}.${k}`, before: x[k], after: y[k] });
  }
  return out;
}

export interface ResultDiff {
  id: string;
  nameEn: string;
  nameTh: string;
  before: InterventionResult | null;
  after: InterventionResult | null;
}

export function diffResults(a: Scenario, b: Scenario): ResultDiff[] {
  const ra = evaluateScenario(a);
  const rb = evaluateScenario(b);
  const ids = [...new Set([...ra.map((r) => r.id), ...rb.map((r) => r.id)])];
  return ids.map((id) => {
    const before = ra.find((r) => r.id === id) ?? null;
    const after = rb.find((r) => r.id === id) ?? null;
    const n = (after ?? before)!;
    return { id, nameEn: n.nameEn, nameTh: n.nameTh, before, after };
  });
}
