# CLAUDE.md — guidance for AI coding assistants

Thailand NCDs Intelligence Dashboard: a static React + TypeScript + Vite + Tailwind SPA (ECharts, Zod, IndexedDB via `idb`). No backend.

## Commands
- `npm ci` · `npm run dev` · `npm run typecheck` · `npm test` (Vitest) · `npm run build` · `npm run e2e` (Playwright; needs `npm run build` first)
- Regenerate the synthetic dataset: `node scripts/generate-synthetic.mjs` (deterministic; update tests if the defects change)

## Non-negotiable rules
1. **Data governance.** Every number has a status: VERIFIED, SYNTHETIC, ASSUMPTION, EVIDENCE_GAP or PENDING_VERIFICATION. Never label anything VERIFIED unless a human has confirmed it against an identified source. Never present simulated outputs as empirical findings.
2. **No fabrication.** Do not invent indicator values, citations, DOIs or test results. New references go in as PENDING_VERIFICATION. Unknowns go in as EVIDENCE_GAP.
3. **Bilingual parity.** Every UI string lives in `src/i18n/dict.ts` as a `[th, en]` tuple.
4. **Pure domain layer.** Put logic in `src/domain/*` (no React) and give it unit tests with hand-derived expected values. Formulas shown in the UI come from `FORMULAS` in `calculations.ts`; keep them in sync with the code and `docs/ARCHITECTURE.md`.
5. **All state changes go through the reducer**, so they are audit-logged. Validate external input with Zod.
6. **No paid APIs, no secrets, no backend.** Do not deploy, merge to `main` or change repository visibility without explicit human approval.
7. Attribution, "Developed by Assistant Professor Dr. Kasem Chooratna (ผู้ช่วยศาสตราจารย์ ดร.เกษม ชูรัตน์)", must stay in the footer and the policy brief.

## Before committing
`npm run typecheck && npm test && npm run build && npm run e2e`. Report failures truthfully.
