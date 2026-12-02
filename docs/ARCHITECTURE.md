# Architecture

## Overview

A static single-page application. There is no server: every computation runs in the browser, and the state persists in IndexedDB.

```
 ┌──────────────── Browser ────────────────────────────────────────────┐
 │  React UI (src/modules/*)  ──dispatch(Command)──►  reducer (pure)   │
 │        ▲                                            │ + audit entry │
 │        │ useApp(): data, results, frontier, t()     ▼               │
 │  AppContext (src/state/AppContext.tsx) ◄────── AppData state        │
 │        │  derived (useMemo): evaluateScenario, incrementalAnalysis  │
 │        │                                                            │
 │        └─ debounced save (250 ms) ──► IndexedDB "thai-ncds-dashboard"│
 │                                       store "kv": appData, prefs    │
 │  Domain layer (src/domain/*): pure TypeScript, no React, unit-tested│
 │  Charts: Apache ECharts (tree-shaken core) via components/Chart.tsx  │
 └─────────────────────────────────────────────────────────────────────┘
```

## Layers

| Layer | Files | Rules |
|---|---|---|
| Schemas | `domain/types.ts` | Zod schemas are the single source of truth for types; every import path (CSV, JSON, project file, IndexedDB load) is validated |
| Domain logic | `domain/calculations.ts`, `sensitivity.ts`, `stats.ts`, `dataQuality.ts`, `io.ts`, `apa.ts`, `interpretation.ts`, `policyBrief.ts`, `scenarioDiff.ts` | Pure functions; no DOM (except `downloadText`); deterministic |
| State | `state/reducer.ts` | Pure reducer; each action carries `at` (timestamp) and `logId`, so the reducer stays deterministic and testable; every mutation appends a `ChangeLogEntry` (capped at 1,000) |
| Persistence | `state/persistence.ts` | `idb` wrapper; data loaded from storage is re-validated with `AppDataSchema` and dropped if invalid |
| UI | `modules/*.tsx`, `components/*` | Bilingual via `i18n/dict.ts` (tuple `[th, en]`, so both languages are present at compile time); CSS-variable themes |

## Calculation model (equal-budget comparison)

Symbols: B budget, F fixed cost, c cost/participant, N eligible population, u max uptake, a achievement rate, b baseline rate, d DALYs per incremental achiever, λ WTP/DALY, r discount rate, g cost growth.

| Quantity | Formula |
|---|---|
| Affordable participants | n_afford = ⌊(B − F)/c⌋ (≥ 0) |
| Capacity | n_cap = ⌊N·u⌋ |
| Participants | n = min(n_afford, n_cap) |
| Total cost | TC = F + n·c (0 if n = 0) |
| Budget utilisation | BU = TC/B |
| Achievers / incremental | A = n·a; ΔA = n·(a − b) |
| Cost per participant / achiever / incremental achiever | TC/n; TC/A; TC/ΔA |
| DALYs averted | ΔA·d |
| ICER vs status quo | TC/DALY |
| Net monetary benefit | λ·DALY − TC |
| Incremental analysis | sorted by cost; strong dominance, then iterative extended dominance; ICER_i = ΔC/ΔE vs previous non-dominated option (Drummond et al., 2015) |
| Budget impact year t | [F·1(t=1) + n·c·(1+g)^(t−1)] / (1+r)^(t−1) |

Ratios with a zero or undefined denominator return `null` and display as "—". They are never shown as 0 or ∞.

## Sensitivity analysis

* **One-way:** every Assumption Register entry targeting the selected intervention, or a scenario field, is varied between low and high while the others stay at base. The bars are sorted by swing, and a sign change of NMB flags a non-robust decision.
* **Two-way:** an 11 × 11 grid over two register parameters, shown as an ECharts heat map.
* **Threshold:** bisection on (metric − target) with relative tolerance 1e-10. It requires a sign change between the range ends, and otherwise reports "not found".

## Interpretation engine

`domain/interpretation.ts` turns computed values into bilingual statements using fixed rules: rank vs ASEAN median, OLS slope with R²-based strength, best cost per DALY, the count below WTP, dominance, capacity constraints and tornado robustness. A synthetic or simulation caveat is always appended where applicable. No free-text generation and no external AI.

## Routing, build and deployment

* Hash routing (`#/module`): no server rewrites needed on GitHub Pages.
* `vite.config.ts` `base: './'` (overridable by `VITE_BASE`); chunks: `echarts`, `react`, `vendor`.
* CSP meta tag: `script-src 'self'`; `connect-src 'self'` (the app makes no network calls besides loading Google Fonts CSS).

## Testing

* `tests/unit`: Vitest + jsdom + fake-indexeddb. Calculations are checked against hand-derived values, along with statistics, dominance, threshold (analytic solution), data quality, I/O round trips and World Bank formats, APA strings, reducer audit trail, persistence, demo-data governance invariants, i18n, and component recalculation.
* `tests/e2e`: Playwright on desktop and Pixel 7 Chromium. Covers all modules rendering without console errors, language/theme persistence, recalculation, snapshots and diff, CSV import validation, sensitivity charts, synthetic watermark, one-page A4 PDF of the brief, APA output, and no horizontal scroll at 375 px.
