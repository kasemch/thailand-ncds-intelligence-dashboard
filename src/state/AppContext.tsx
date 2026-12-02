import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react';
import type { AppData } from '../domain/types';
import { createDemoData, COUNTRIES } from '../data/demo';
import { reducer, type Action } from './reducer';
import { loadData, loadPrefs, saveData, savePrefs, type Prefs } from './persistence';
import { dict, type DictKey } from '../i18n/dict';
import { uid, type Lang } from '../lib/format';
import { evaluateScenario, incrementalAnalysis, type FrontierRow, type InterventionResult } from '../domain/calculations';

type DistributiveOmit<T, K extends keyof never> = T extends unknown ? Omit<T, K> : never;
export type Command = DistributiveOmit<Action, 'at' | 'logId'>;

export type Theme = Prefs['theme'];

interface Ctx {
  data: AppData;
  ready: boolean;
  dispatch: (c: Command) => void;
  lang: Lang;
  setLang: (l: Lang) => void;
  theme: Theme;
  setTheme: (t: Theme) => void;
  t: (k: DictKey) => string;
  /** Pick Thai or English variant of free text. */
  L: (th: string, en: string) => string;
  results: InterventionResult[];
  frontier: FrontierRow[];
  countryName: (iso3: string) => string;
  indicatorName: (code: string) => string;
}

const AppCtx = createContext<Ctx | null>(null);

export function AppProvider({ children, initial }: { children: ReactNode; initial?: AppData }) {
  const [data, rawDispatch] = useReducer(reducer, initial ?? createDemoData());
  const [ready, setReady] = useState(!!initial);
  const [lang, setLangState] = useState<Lang>('th');
  const [theme, setThemeState] = useState<Theme>('light');
  const loaded = useRef(!!initial);

  useEffect(() => {
    if (initial) return;
    let cancelled = false;
    (async () => {
      const [stored, prefs] = await Promise.all([loadData(), loadPrefs()]);
      if (cancelled) return;
      if (stored) rawDispatch({ type: 'LOAD', data: stored, at: new Date().toISOString(), logId: uid('log') });
      if (prefs) {
        setLangState(prefs.lang);
        setThemeState(prefs.theme);
      } else if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
        setThemeState('dark');
      }
      loaded.current = true;
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [initial]);

  // Debounced persistence of all application data to IndexedDB.
  useEffect(() => {
    if (!loaded.current) return;
    const h = setTimeout(() => void saveData(data), 250);
    return () => clearTimeout(h);
  }, [data]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    if (loaded.current) void savePrefs({ lang, theme });
  }, [lang, theme]);

  const dispatch = useCallback((c: Command) => rawDispatch({ ...c, at: new Date().toISOString(), logId: uid('log') } as Action), []);
  const t = useCallback((k: DictKey) => dict[k][lang === 'th' ? 0 : 1], [lang]);
  const L = useCallback((th: string, en: string) => (lang === 'th' ? th : en), [lang]);

  const results = useMemo(() => evaluateScenario(data.scenario), [data.scenario]);
  const frontier = useMemo(
    () => incrementalAnalysis(results.map((r) => ({ id: r.id, cost: r.totalCost, effect: r.dalysAverted }))),
    [results],
  );
  const countryName = useCallback(
    (iso3: string) => {
      const c = COUNTRIES.find((x) => x.iso3 === iso3);
      return c ? (lang === 'th' ? c.nameTh : c.nameEn) : iso3;
    },
    [lang],
  );
  const indicatorName = useCallback(
    (code: string) => {
      const m = data.indicators.find((x) => x.code === code);
      return m ? (lang === 'th' ? m.nameTh : m.nameEn) : code;
    },
    [lang, data.indicators],
  );

  const value: Ctx = {
    data,
    ready,
    dispatch,
    lang,
    setLang: setLangState,
    theme,
    setTheme: setThemeState,
    t,
    L,
    results,
    frontier,
    countryName,
    indicatorName,
  };
  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp(): Ctx {
  const c = useContext(AppCtx);
  if (!c) throw new Error('useApp must be used inside <AppProvider>');
  return c;
}
