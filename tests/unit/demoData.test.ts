import { describe, expect, it } from 'vitest';
import { createDemoData, DEMO_RECORDS } from '../../src/data/demo';
import { AppDataSchema } from '../../src/domain/types';
import { readParameter } from '../../src/domain/sensitivity';

describe('synthetic demonstration dataset — governance invariants', () => {
  const d = createDemoData();
  it('validates against the application schema', () => {
    const p = AppDataSchema.safeParse(d);
    expect(p.success, p.success ? '' : JSON.stringify(p.error.issues.slice(0, 3))).toBe(true);
  });
  it('contains no value labelled VERIFIED (nothing was verified at build time)', () => {
    expect(d.records.some((r) => r.status === 'VERIFIED')).toBe(false);
    expect(d.evidence.some((e) => e.status === 'VERIFIED')).toBe(false);
    expect(d.assumptions.some((a) => a.status === 'VERIFIED')).toBe(false);
    expect(d.scenario.interventions.some((i) => i.status === 'VERIFIED')).toBe(false);
  });
  it('every indicator record is SYNTHETIC or an EVIDENCE_GAP and points to the synthetic source', () => {
    expect(DEMO_RECORDS.every((r) => (r.status === 'SYNTHETIC' || r.status === 'EVIDENCE_GAP') && r.sourceId === 'ev-synthetic')).toBe(true);
  });
  it('every assumption targets an existing parameter and base equals the scenario value', () => {
    for (const a of d.assumptions) expect(readParameter(d.scenario, a.target)).toBe(a.baseValue);
  });
  it('every evidence link in the assumption register resolves', () => {
    const ids = new Set(d.evidence.map((e) => e.id));
    for (const a of d.assumptions) for (const id of a.evidenceIds) expect(ids.has(id), `${a.id} → ${id}`).toBe(true);
  });
  it('covers Thailand and all 11 ASEAN member states for every indicator', () => {
    for (const ind of d.indicators) expect(new Set(d.records.filter((r) => r.indicatorCode === ind.code).map((r) => r.countryIso3)).size).toBe(11);
  });
  it('createDemoData returns independent copies', () => {
    const a = createDemoData();
    a.scenario.interventions[0].fixedCost = 1;
    expect(createDemoData().scenario.interventions[0].fixedCost).not.toBe(1);
  });
});
