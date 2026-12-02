import { openDB, type IDBPDatabase } from 'idb';
import { AppDataSchema, type AppData } from '../domain/types';

const DB_NAME = 'thai-ncds-dashboard';
const DB_VERSION = 1;
const STORE = 'kv';
const KEY_DATA = 'appData';
const KEY_PREFS = 'prefs';

export interface Prefs {
  lang: 'th' | 'en';
  theme: 'light' | 'dark' | 'lab';
}

let dbPromise: Promise<IDBPDatabase> | null = null;

function db(): Promise<IDBPDatabase> {
  if (!dbPromise)
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(d) {
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE);
      },
    });
  return dbPromise;
}

/** Loads persisted data; returns null when absent or when it fails schema validation (never trusts stored data blindly). */
export async function loadData(): Promise<AppData | null> {
  try {
    const raw = await (await db()).get(STORE, KEY_DATA);
    if (!raw) return null;
    const parsed = AppDataSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function saveData(data: AppData): Promise<void> {
  await (await db()).put(STORE, data, KEY_DATA);
}

export async function loadPrefs(): Promise<Prefs | null> {
  try {
    return ((await (await db()).get(STORE, KEY_PREFS)) as Prefs | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function savePrefs(p: Prefs): Promise<void> {
  try {
    await (await db()).put(STORE, p, KEY_PREFS);
  } catch {
    /* preferences are a convenience; failure is non-fatal */
  }
}

export async function clearAll(): Promise<void> {
  await (await db()).clear(STORE);
}

/** For tests: drop cached connection. */
export function _resetConnection() {
  dbPromise = null;
}
