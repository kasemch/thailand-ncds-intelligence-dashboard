# Thailand NCDs Intelligence Dashboard v1.0

**แดชบอร์ดข่าวกรองโรคไม่ติดต่อเรื้อรังของประเทศไทย** — Health Policy Intelligence & Decision Support Platform

Interactive, bilingual (Thai–English) health-policy intelligence dashboard for Thailand and ASEAN: NCD indicator analytics, data-quality assessment, equal-budget scenario modelling of physical-activity interventions, cost-effectiveness and budget-impact analysis, sensitivity analysis, evidence management and automated one-page Thai policy briefs. Runs entirely in the browser (no backend, no paid APIs) and deploys as a static site to GitHub Pages.

**Developed by / พัฒนาโดย:** Assistant Professor Dr. Kasem Chooratna · ผู้ช่วยศาสตราจารย์ ดร.เกษม ชูรัตน์

> [!IMPORTANT]
> **Data status.** The bundled indicator time series are **SYNTHETIC** (seeded generator, `scripts/generate-synthetic.mjs`). Live World Bank values could not be retrieved when this version was built, because the build environment had no network access to `api.worldbank.org`. All intervention parameters are synthetic or analyst assumptions. All bibliographic references are **PENDING VERIFICATION**. Nothing in v1.0 is labelled VERIFIED. Simulated outputs are **not** empirical evidence. See [Loading real data](#loading-real-data).

---

## Modules

| # | Module | What it does |
|---|--------|--------------|
| 0 | Overview | KPIs, data-governance legend, research & policy framework, headline interpretation |
| 1 | Dataset & Data Quality | CSV / JSON / World Bank (wide CSV and API JSON) import, manual entry with Zod validation, missing-data and duplicate detection, outlier flags, source classification, quality score, CSV/JSON export |
| 2 | Scenario Builder | Editable scenario and intervention parameters, equal-budget comparison with automatic recalculation, add/remove interventions, scenario snapshots, apply Assumption Register base values |
| 3 | Assumption Register | Assumptions linked to model parameters, with justification, low/base/high uncertainty range, linked evidence, verification status, and a check of current vs base value |
| 4 | Calculation Table | Formulas shown in full; step-by-step values; cost per participant, per target achiever and per incremental achiever; DALYs; ICER vs status quo; incremental analysis with strong/extended dominance; budget utilisation; multi-year discounted budget impact |
| 5 | Sensitivity Analysis | One-way (tornado chart and table, decision-flip flag), two-way heat map, threshold analysis by bisection (NMB = 0) |
| 6 | Charts & Interpretation | Thailand–ASEAN comparison, multi-country trends, cost-effectiveness plane with WTP line, cost-per-outcome bars, cumulative budget impact; rule-based TH/EN interpretation |
| 7 | Policy Brief | Auto-generated one-page Thai brief with an A4 print/PDF layout (verified to print as one page) |
| 8 | Evidence Register | APA 7 references, in-text citations, evidence classification, verification workflow, evidence-gap list, links to assumptions |
| 9 | Change Log | Audit trail of every change (with before/after JSON), versioned scenario snapshots, before/after comparison of parameters and results, restore, full project export/import |

Language switch (ไทย / English) and three themes (Light, Dark, Research lab) are in the sidebar. Preferences and all data persist in **IndexedDB** in the user's browser.

## Data governance

Every value carries exactly one status:

| Status | Meaning |
|---|---|
| `VERIFIED` | From an identified official source with a retrieval date, **and** confirmed by a human reviewer |
| `SYNTHETIC` | Generated for demonstration; no empirical meaning |
| `ASSUMPTION` | Analyst-chosen input with justification and an uncertainty range |
| `EVIDENCE_GAP` | Required information that is not yet available |
| `PENDING_VERIFICATION` | Taken from a named source but not yet confirmed by a reviewer |

Charts carry a ◇ SYNTHETIC watermark when they display synthetic data. Interpretations and the policy brief always disclose synthetic or simulated status. World Bank imports are always marked `PENDING_VERIFICATION`; only a human can promote a value to `VERIFIED`, and that change is recorded in the Change Log.

## Quick start

```bash
npm ci            # Node 20+ (CI uses Node 22)
npm run dev       # http://localhost:5173
npm test          # Vitest unit, statistical and component tests
npm run build     # static build in dist/ (relative base → works under any sub-path)
npm run e2e       # Playwright end-to-end tests (builds must exist: run npm run build first)
```

`.npmrc` sets `legacy-peer-deps=true`. This works around an npm 10 dependency-resolution crash caused by an optional peer dependency of `jsdom`.

## Loading real data

1. On a machine with internet access, run `node scripts/fetch-worldbank.mjs > worldbank-ncd.json`. This calls the free, keyless World Bank Indicators API for 5 NCD and health-financing indicators across 11 ASEAN countries. Alternatively, download a CSV from <https://data.worldbank.org> (the bulk “API_…csv” layout is supported).
2. Open **Dataset & Data Quality → Import** and choose *Replace all* or *Append*.
3. Imported rows are `PENDING_VERIFICATION`. After checking them against the source, filter them and set their status to `VERIFIED`. Mark the corresponding Evidence Register entry as verified too.
4. Physical-inactivity prevalence (`NCD_PAA`) comes from the WHO Global Health Observatory (<https://www.who.int/data/gho>). Import it as long CSV.

## Deployment (GitHub Pages)

`.github/workflows/deploy-pages.yml` is **manual only** (`workflow_dispatch`). Publishing is a human decision:

1. Settings → Pages → Source: **GitHub Actions**.
2. Actions → *Deploy to GitHub Pages* → *Run workflow*.

The build uses a relative base path and hash routing, so it works at `https://<user>.github.io/<repo>/` with no configuration.

## Repository layout

```
src/domain/     pure, tested logic: schemas, calculations, sensitivity, stats, data quality, I/O, APA, interpretation, brief
src/state/      reducer (audit trail), IndexedDB persistence, React context
src/modules/    one React component per module
src/components/ shared UI and the ECharts wrapper
src/data/       demo content (synthetic) and generated dataset
scripts/        synthetic generator, World Bank fetcher
tests/unit/     Vitest
tests/e2e/      Playwright
docs/           architecture, QA & security report
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [DATA_DICTIONARY.md](DATA_DICTIONARY.md), [SECURITY.md](SECURITY.md), [docs/QA_REPORT.md](docs/QA_REPORT.md) and [CHANGELOG.md](CHANGELOG.md).

## License

MIT © 2026 Kasem Chooratna
