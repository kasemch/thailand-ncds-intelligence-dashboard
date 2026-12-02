import { beforeEach, describe, expect, it } from 'vitest';
import { openDB } from 'idb';
import { clearAll, loadData, loadPrefs, saveData, savePrefs, _resetConnection } from '../../src/state/persistence';
import { createDemoData } from '../../src/data/demo';

describe('IndexedDB persistence', () => {
  beforeEach(async () => {
    _resetConnection();
    await clearAll();
  });
  it('returns null when nothing is stored', async () => {
    expect(await loadData()).toBeNull();
  });
  it('round-trips the full application state', async () => {
    const d = createDemoData();
    d.scenario.budget = 12_345;
    await saveData(d);
    _resetConnection();
    const back = await loadData();
    expect(back?.scenario.budget).toBe(12_345);
    expect(back?.records).toHaveLength(d.records.length);
  });
  it('rejects stored data that fails schema validation', async () => {
    const db = await openDB('thai-ncds-dashboard', 1);
    await db.put('kv', { schemaVersion: 99, junk: true }, 'appData');
    expect(await loadData()).toBeNull();
  });
  it('stores preferences', async () => {
    await savePrefs({ lang: 'en', theme: 'lab' });
    expect(await loadPrefs()).toEqual({ lang: 'en', theme: 'lab' });
  });
});
