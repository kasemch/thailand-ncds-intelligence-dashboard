import { useEffect, useState, type ComponentType } from 'react';
import { useApp, type Theme } from './state/AppContext';
import type { DictKey } from './i18n/dict';
import Overview from './modules/Overview';
import DatasetModule from './modules/DatasetModule';
import ScenarioModule from './modules/ScenarioModule';
import AssumptionModule from './modules/AssumptionModule';
import CalculationModule from './modules/CalculationModule';
import SensitivityModule from './modules/SensitivityModule';
import ChartsModule from './modules/ChartsModule';
import PolicyBriefModule from './modules/PolicyBriefModule';
import EvidenceModule from './modules/EvidenceModule';
import ChangeLogModule from './modules/ChangeLogModule';

export const MODULES: { id: string; key: DictKey; icon: string; C: ComponentType }[] = [
  { id: 'overview', key: 'nav_overview', icon: '◎', C: Overview },
  { id: 'dataset', key: 'nav_dataset', icon: '1', C: DatasetModule },
  { id: 'scenario', key: 'nav_scenario', icon: '2', C: ScenarioModule },
  { id: 'assumptions', key: 'nav_assumptions', icon: '3', C: AssumptionModule },
  { id: 'calculation', key: 'nav_calculation', icon: '4', C: CalculationModule },
  { id: 'sensitivity', key: 'nav_sensitivity', icon: '5', C: SensitivityModule },
  { id: 'charts', key: 'nav_charts', icon: '6', C: ChartsModule },
  { id: 'brief', key: 'nav_brief', icon: '7', C: PolicyBriefModule },
  { id: 'evidence', key: 'nav_evidence', icon: '8', C: EvidenceModule },
  { id: 'changelog', key: 'nav_changelog', icon: '9', C: ChangeLogModule },
];

const routeFromHash = () => {
  const id = window.location.hash.replace(/^#\/?/, '');
  return MODULES.some((m) => m.id === id) ? id : 'overview';
};

export default function App() {
  const { t, lang, setLang, theme, setTheme, ready } = useApp();
  const [route, setRoute] = useState(routeFromHash);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const on = () => {
      setRoute(routeFromHash());
      setMenuOpen(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const Active = MODULES.find((m) => m.id === route)!.C;

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-accent focus:px-3 focus:py-1 focus:text-accent-ink">
        Skip to content
      </a>
      <aside className="no-print border-b border-line bg-surface lg:sticky lg:top-0 lg:h-screen lg:w-72 lg:shrink-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-2 p-4">
          <a href="#/overview" className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent font-bold text-accent-ink" aria-hidden>
              ∿
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-bold">{lang === 'th' ? 'Thailand NCDs Intelligence' : 'Thailand NCDs Intelligence'}</span>
              <span className="block text-[11px] text-subtle">Dashboard v1.0</span>
            </span>
          </a>
          <button className="btn lg:hidden" aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => setMenuOpen((v) => !v)} data-testid="menu-toggle">
            ☰ {t('menu')}
          </button>
        </div>
        <nav id="main-nav" aria-label="Modules" className={`${menuOpen ? 'block' : 'hidden'} px-2 pb-3 lg:block`}>
          <ul className="space-y-0.5">
            {MODULES.map((m) => (
              <li key={m.id}>
                <a
                  href={`#/${m.id}`}
                  data-testid={`nav-${m.id}`}
                  aria-current={route === m.id ? 'page' : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition ${route === m.id ? 'bg-accent text-accent-ink' : 'hover:bg-muted'}`}
                >
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${route === m.id ? 'bg-accent-ink/20' : 'bg-muted'}`} aria-hidden>
                    {m.icon}
                  </span>
                  {t(m.key)}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-3 border-t border-line px-3 pt-4">
            <div>
              <div className="label">{t('language')}</div>
              <div className="flex gap-1" role="group" aria-label={t('language')}>
                {(['th', 'en'] as const).map((l) => (
                  <button key={l} className={`btn flex-1 ${lang === l ? 'btn-primary' : ''}`} aria-pressed={lang === l} onClick={() => setLang(l)} data-testid={`lang-${l}`}>
                    {l === 'th' ? 'ไทย' : 'English'}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="label">{t('theme')}</div>
              <div className="flex gap-1" role="group" aria-label={t('theme')}>
                {(
                  [
                    ['light', 'themeLight'],
                    ['dark', 'themeDark'],
                    ['lab', 'themeLab'],
                  ] as [Theme, DictKey][]
                ).map(([v, k]) => (
                  <button key={v} className={`btn flex-1 px-1.5 text-xs ${theme === v ? 'btn-primary' : ''}`} aria-pressed={theme === v} onClick={() => setTheme(v)} data-testid={`theme-${v}`}>
                    {t(k)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
        <main id="main" className="mx-auto max-w-7xl p-4 sm:p-6" data-testid={`module-${route}`}>
          {ready ? <Active /> : <p className="text-subtle">{t('loading')}</p>}
        </main>
        <footer className="no-print mx-auto max-w-7xl border-t border-line px-4 py-5 text-xs text-subtle sm:px-6">
          <p>
            {t('developedBy')}: <strong className="text-ink">{t('developerName')}</strong>
            {lang === 'th' ? ' (Assistant Professor Dr. Kasem Chooratna)' : ' (ผู้ช่วยศาสตราจารย์ ดร.เกษม ชูรัตน์)'}
          </p>
          <p className="mt-1">{t('disclaimer')}</p>
          <p className="mt-1">MIT License · v1.0.0</p>
        </footer>
      </div>
    </div>
  );
}
