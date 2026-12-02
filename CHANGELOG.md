# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning: [SemVer](https://semver.org/).

## [1.0.0] — 2026-12-02

### Added
- Bilingual (Thai/English) single-page application: React 18, TypeScript, Vite 7, Tailwind CSS 3, Apache ECharts 6, Zod 4, IndexedDB (`idb`).
- Module 1 **Dataset & Data Quality**: CSV/JSON/World Bank (bulk CSV and API JSON) import, manual entry, schema validation, missing/duplicate/outlier detection, source classification, quality score, CSV (formula-injection safe) and JSON export.
- Module 2 **Scenario Builder**: equal-budget comparison of four physical-activity interventions, automatic recalculation, add/remove interventions, snapshots, apply assumptions.
- Module 3 **Assumption Register** with uncertainty ranges, justification, linked evidence and verification status.
- Module 4 **Calculation Table**: formulas shown in full, cost per participant / achiever / incremental achiever, DALYs, ICER, NMB, dominance analysis, budget utilisation, discounted multi-year budget impact.
- Module 5 **Sensitivity Analysis**: one-way (tornado), two-way (heat map), threshold (bisection).
- Module 6 **Charts & Interpretation**: Thailand–ASEAN comparison, trends (OLS), CE plane, cost-per-outcome, budget impact; rule-based TH/EN interpretation.
- Module 7 **Policy Brief**: auto-generated one-page Thai brief, A4 print/PDF.
- Module 8 **Evidence Register**: APA 7 formatting, in-text citations, classification, verification workflow, evidence gaps.
- Module 9 **Change Log**: audit trail, versioned snapshots, before/after comparison, restore, project export/import.
- Light, Dark and Research-lab themes; responsive desktop, tablet and mobile layouts.
- Synthetic demonstration dataset (792 records, seeded) with documented intentional defects; World Bank fetch script.
- 93 Vitest tests, 22 Playwright tests, GitHub Actions CI, manual GitHub Pages deployment workflow.
- Documentation: README, CLAUDE.md, AGENTS.md, SECURITY.md, DATA_DICTIONARY.md, docs/ARCHITECTURE.md, docs/QA_REPORT.md.

### Known gaps
- No VERIFIED data: live World Bank/WHO values were not retrievable at build time; all references are pending verification. See docs/QA_REPORT.md.
