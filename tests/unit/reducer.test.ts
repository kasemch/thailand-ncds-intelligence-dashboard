import { describe, expect, it } from 'vitest';
import { reducer, type Action } from '../../src/state/reducer';
import { createDemoData } from '../../src/data/demo';
import type { AppData } from '../../src/domain/types';

let n = 0;
const act = (p: Record<string, unknown>): Action => ({ ...p, at: `2026-12-01T00:00:${String(n % 60).padStart(2, '0')}.000Z`, logId: `log-${++n}` }) as Action;

describe('reducer audit trail', () => {
  it('logs intervention updates with before/after values', () => {
    const s0 = createDemoData();
    const s1 = reducer(s0, act({ type: 'UPDATE_INTERVENTION', id: 'community', patch: { costPerParticipant: 1500 } }));
    expect(s1.scenario.interventions.find((i) => i.id === 'community')!.costPerParticipant).toBe(1500);
    expect(s1.changelog[0]).toMatchObject({ entity: 'scenario', action: 'update', before: { costPerParticipant: 1200 }, after: { costPerParticipant: 1500 } });
    expect(s0.scenario.interventions.find((i) => i.id === 'community')!.costPerParticipant).toBe(1200); // immutability
  });
  it('ignores no-op updates (no log noise)', () => {
    const s0 = createDemoData();
    expect(reducer(s0, act({ type: 'UPDATE_INTERVENTION', id: 'community', patch: { costPerParticipant: 1200 } }))).toBe(s0);
    expect(reducer(s0, act({ type: 'UPDATE_SCENARIO', patch: { budget: s0.scenario.budget } }))).toBe(s0);
  });
  it('snapshots are versioned, independent copies and can be restored', () => {
    let s: AppData = createDemoData();
    s = reducer(s, act({ type: 'CREATE_SNAPSHOT', label: 'baseline' }));
    s = reducer(s, act({ type: 'UPDATE_SCENARIO', patch: { budget: 10_000_000 } }));
    s = reducer(s, act({ type: 'CREATE_SNAPSHOT', label: 'low budget' }));
    expect(s.snapshots.map((x) => x.version)).toEqual([2, 1]);
    expect(s.snapshots[1].scenario.budget).toBe(30_000_000);
    s = reducer(s, act({ type: 'RESTORE_SNAPSHOT', snapshotId: s.snapshots[1].id }));
    expect(s.scenario.budget).toBe(30_000_000);
    expect(s.changelog[0].summary).toMatch(/Restored scenario from snapshot v1/);
  });
  it('removes duplicates keeping the first occurrence', () => {
    const s0 = createDemoData();
    const s1 = reducer(s0, act({ type: 'REMOVE_DUPLICATES' }));
    expect(s1.records.length).toBe(s0.records.length - 1);
    expect(s1.records.some((r) => r.id.endsWith('-dup'))).toBe(false);
  });
  it('applies assumption base values to the scenario', () => {
    let s = createDemoData();
    s = reducer(s, act({ type: 'UPDATE_INTERVENTION', id: 'mhealth', patch: { achievementRate: 0.9 } }));
    s = reducer(s, act({ type: 'APPLY_ASSUMPTIONS' }));
    expect(s.scenario.interventions.find((i) => i.id === 'mhealth')!.achievementRate).toBe(0.3);
  });
  it('refuses to delete the last intervention', () => {
    let s = createDemoData();
    for (const id of ['community', 'workplace', 'mhealth']) s = reducer(s, act({ type: 'DELETE_INTERVENTION', id }));
    expect(s.scenario.interventions).toHaveLength(1);
    expect(reducer(s, act({ type: 'DELETE_INTERVENTION', id: 'primarycare' }))).toBe(s);
  });
  it('import append vs replace', () => {
    const s0 = createDemoData();
    const r = { ...s0.records[0], id: 'new-1' };
    expect(reducer(s0, act({ type: 'IMPORT_RECORDS', records: [r], mode: 'append', source: 't' })).records).toHaveLength(s0.records.length + 1);
    expect(reducer(s0, act({ type: 'IMPORT_RECORDS', records: [r], mode: 'replace', source: 't' })).records).toEqual([r]);
  });
  it('reset keeps the prior audit trail', () => {
    let s = createDemoData();
    s = reducer(s, act({ type: 'UPDATE_SCENARIO', patch: { budget: 5 } }));
    s = reducer(s, act({ type: 'RESET_DEMO' }));
    expect(s.scenario.budget).toBe(30_000_000);
    expect(s.changelog[0].action).toBe('reset');
    expect(s.changelog.some((c) => c.summary.includes('budget'))).toBe(true);
  });
});
