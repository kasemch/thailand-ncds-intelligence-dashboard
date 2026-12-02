import type {
  AppData,
  Assumption,
  ChangeLogEntry,
  Evidence,
  GovernanceStatus,
  IndicatorRecord,
  Intervention,
  Scenario,
} from '../domain/types';
import { findDuplicates } from '../domain/dataQuality';
import { createDemoData } from '../data/demo';
import { withParameter } from '../domain/sensitivity';

export const MAX_LOG = 1000;

type Payload =
  | { type: 'RESET_DEMO' }
  | { type: 'LOAD'; data: AppData }
  | { type: 'IMPORT_RECORDS'; records: IndicatorRecord[]; mode: 'append' | 'replace'; source: string }
  | { type: 'UPSERT_RECORD'; record: IndicatorRecord }
  | { type: 'DELETE_RECORD'; id: string }
  | { type: 'SET_RECORD_STATUS'; ids: string[]; status: GovernanceStatus }
  | { type: 'REMOVE_DUPLICATES' }
  | { type: 'UPDATE_SCENARIO'; patch: Partial<Omit<Scenario, 'interventions' | 'id'>> }
  | { type: 'UPDATE_INTERVENTION'; id: string; patch: Partial<Intervention> }
  | { type: 'ADD_INTERVENTION'; intervention: Intervention }
  | { type: 'DELETE_INTERVENTION'; id: string }
  | { type: 'RESTORE_SNAPSHOT'; snapshotId: string }
  | { type: 'UPSERT_ASSUMPTION'; assumption: Assumption }
  | { type: 'DELETE_ASSUMPTION'; id: string }
  | { type: 'APPLY_ASSUMPTIONS' }
  | { type: 'UPSERT_EVIDENCE'; evidence: Evidence }
  | { type: 'DELETE_EVIDENCE'; id: string }
  | { type: 'CREATE_SNAPSHOT'; label: string }
  | { type: 'DELETE_SNAPSHOT'; id: string }
  | { type: 'IMPORT_PROJECT'; data: AppData };

/** Every action carries a timestamp and log id so the reducer stays pure and deterministic. */
export type Action = Payload & { at: string; logId: string };

function log(
  state: AppData,
  a: Action,
  entity: ChangeLogEntry['entity'],
  action: ChangeLogEntry['action'],
  summary: string,
  before?: unknown,
  after?: unknown,
): ChangeLogEntry[] {
  const entry: ChangeLogEntry = { id: a.logId, timestamp: a.at, entity, action, summary, before, after };
  return [entry, ...state.changelog].slice(0, MAX_LOG);
}

const touch = (s: Scenario, at: string): Scenario => ({ ...s, updatedAt: at });

function diffKeys(before: object, after: object): string[] {
  const b = before as Record<string, unknown>;
  const a = after as Record<string, unknown>;
  return Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
}

export function reducer(state: AppData, a: Action): AppData {
  switch (a.type) {
    case 'LOAD':
      return a.data;
    case 'RESET_DEMO': {
      const fresh = createDemoData();
      return { ...fresh, changelog: log({ ...state, changelog: state.changelog }, a, 'system', 'reset', 'Reset to synthetic demonstration data') };
    }
    case 'IMPORT_PROJECT':
      return { ...a.data, changelog: log(a.data, a, 'system', 'import', `Imported project file (${a.data.records.length} records)`) };
    case 'IMPORT_RECORDS': {
      const records = a.mode === 'replace' ? a.records : [...state.records, ...a.records];
      return {
        ...state,
        records,
        changelog: log(state, a, 'dataset', 'import', `${a.mode === 'replace' ? 'Replaced dataset with' : 'Appended'} ${a.records.length} records from ${a.source}`),
      };
    }
    case 'UPSERT_RECORD': {
      const prev = state.records.find((r) => r.id === a.record.id);
      const records = prev ? state.records.map((r) => (r.id === a.record.id ? a.record : r)) : [...state.records, a.record];
      return {
        ...state,
        records,
        changelog: log(state, a, 'dataset', prev ? 'update' : 'create', `${prev ? 'Updated' : 'Added'} record ${a.record.countryIso3} ${a.record.indicatorCode} ${a.record.year}`, prev, a.record),
      };
    }
    case 'DELETE_RECORD': {
      const prev = state.records.find((r) => r.id === a.id);
      if (!prev) return state;
      return { ...state, records: state.records.filter((r) => r.id !== a.id), changelog: log(state, a, 'dataset', 'delete', `Deleted record ${a.id}`, prev) };
    }
    case 'SET_RECORD_STATUS': {
      const ids = new Set(a.ids);
      return {
        ...state,
        records: state.records.map((r) => (ids.has(r.id) ? { ...r, status: a.status } : r)),
        changelog: log(state, a, 'dataset', 'update', `Set status ${a.status} on ${ids.size} record(s)`),
      };
    }
    case 'REMOVE_DUPLICATES': {
      const drop = new Set(findDuplicates(state.records).flatMap((g) => g.ids.slice(1)));
      if (!drop.size) return state;
      return {
        ...state,
        records: state.records.filter((r) => !drop.has(r.id)),
        changelog: log(state, a, 'dataset', 'delete', `Removed ${drop.size} duplicate record(s) (kept first occurrence)`, [...drop]),
      };
    }
    case 'UPDATE_SCENARIO': {
      const after = touch({ ...state.scenario, ...a.patch }, a.at);
      const keys = diffKeys(state.scenario, a.patch);
      if (!keys.length) return state;
      const before = Object.fromEntries(keys.map((k) => [k, (state.scenario as Record<string, unknown>)[k]]));
      return { ...state, scenario: after, changelog: log(state, a, 'scenario', 'update', `Scenario: ${keys.join(', ')} changed`, before, a.patch) };
    }
    case 'UPDATE_INTERVENTION': {
      const prev = state.scenario.interventions.find((i) => i.id === a.id);
      if (!prev) return state;
      const keys = diffKeys(prev, a.patch);
      if (!keys.length) return state;
      const next = { ...prev, ...a.patch, id: prev.id };
      return {
        ...state,
        scenario: touch({ ...state.scenario, interventions: state.scenario.interventions.map((i) => (i.id === a.id ? next : i)) }, a.at),
        changelog: log(state, a, 'scenario', 'update', `Intervention ${a.id}: ${keys.join(', ')} changed`, Object.fromEntries(keys.map((k) => [k, (prev as Record<string, unknown>)[k]])), a.patch),
      };
    }
    case 'ADD_INTERVENTION':
      return {
        ...state,
        scenario: touch({ ...state.scenario, interventions: [...state.scenario.interventions, a.intervention] }, a.at),
        changelog: log(state, a, 'scenario', 'create', `Added intervention ${a.intervention.id}`, undefined, a.intervention),
      };
    case 'DELETE_INTERVENTION': {
      if (state.scenario.interventions.length <= 1) return state;
      const prev = state.scenario.interventions.find((i) => i.id === a.id);
      if (!prev) return state;
      return {
        ...state,
        scenario: touch({ ...state.scenario, interventions: state.scenario.interventions.filter((i) => i.id !== a.id) }, a.at),
        changelog: log(state, a, 'scenario', 'delete', `Deleted intervention ${a.id}`, prev),
      };
    }
    case 'UPSERT_ASSUMPTION': {
      const prev = state.assumptions.find((x) => x.id === a.assumption.id);
      const assumption = { ...a.assumption, updatedAt: a.at };
      return {
        ...state,
        assumptions: prev ? state.assumptions.map((x) => (x.id === assumption.id ? assumption : x)) : [...state.assumptions, assumption],
        changelog: log(state, a, 'assumption', prev ? 'update' : 'create', `${prev ? 'Updated' : 'Added'} assumption ${assumption.id}`, prev, assumption),
      };
    }
    case 'DELETE_ASSUMPTION': {
      const prev = state.assumptions.find((x) => x.id === a.id);
      if (!prev) return state;
      return { ...state, assumptions: state.assumptions.filter((x) => x.id !== a.id), changelog: log(state, a, 'assumption', 'delete', `Deleted assumption ${a.id}`, prev) };
    }
    case 'APPLY_ASSUMPTIONS': {
      let s = state.scenario;
      const applied: string[] = [];
      for (const as of state.assumptions) {
        try {
          s = withParameter(s, as.target, as.baseValue);
          applied.push(as.target);
        } catch {
          /* assumption targets a parameter not present in this scenario; skipped and reported */
        }
      }
      return { ...state, scenario: touch(s, a.at), changelog: log(state, a, 'scenario', 'update', `Applied ${applied.length} assumption base values to scenario`, state.scenario, s) };
    }
    case 'UPSERT_EVIDENCE': {
      const prev = state.evidence.find((x) => x.id === a.evidence.id);
      return {
        ...state,
        evidence: prev ? state.evidence.map((x) => (x.id === a.evidence.id ? a.evidence : x)) : [...state.evidence, a.evidence],
        changelog: log(state, a, 'evidence', prev ? 'update' : 'create', `${prev ? 'Updated' : 'Added'} evidence ${a.evidence.id}`, prev, a.evidence),
      };
    }
    case 'DELETE_EVIDENCE': {
      const prev = state.evidence.find((x) => x.id === a.id);
      if (!prev) return state;
      return { ...state, evidence: state.evidence.filter((x) => x.id !== a.id), changelog: log(state, a, 'evidence', 'delete', `Deleted evidence ${a.id}`, prev) };
    }
    case 'CREATE_SNAPSHOT': {
      const version = state.snapshots.reduce((m, s) => Math.max(m, s.version), 0) + 1;
      const snap = { id: a.logId, label: a.label, timestamp: a.at, version, scenario: structuredClone(state.scenario) };
      return { ...state, snapshots: [snap, ...state.snapshots], changelog: log(state, a, 'snapshot', 'snapshot', `Snapshot v${version}: ${a.label}`) };
    }
    case 'DELETE_SNAPSHOT': {
      const prev = state.snapshots.find((s) => s.id === a.id);
      if (!prev) return state;
      return { ...state, snapshots: state.snapshots.filter((s) => s.id !== a.id), changelog: log(state, a, 'snapshot', 'delete', `Deleted snapshot v${prev.version}`) };
    }
    case 'RESTORE_SNAPSHOT': {
      const snap = state.snapshots.find((s) => s.id === a.snapshotId);
      if (!snap) return state;
      return {
        ...state,
        scenario: touch(structuredClone(snap.scenario), a.at),
        changelog: log(state, a, 'scenario', 'update', `Restored scenario from snapshot v${snap.version}: ${snap.label}`, state.scenario, snap.scenario),
      };
    }
  }
}
