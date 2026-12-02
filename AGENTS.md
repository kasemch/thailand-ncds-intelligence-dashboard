# AGENTS.md

Instructions for autonomous or semi-autonomous agents working in this repository. These are the same rules as [CLAUDE.md](CLAUDE.md), and they apply to any agent.

## Setup & verification
```bash
npm ci
npm run typecheck
npm test            # 93 unit/statistical/component tests at v1.0
npm run build
npm run e2e         # 22 Playwright tests (11 scenarios × desktop + mobile)
```

## Where things are
| Task | Location |
|---|---|
| Add or modify a calculation | `src/domain/calculations.ts` + `tests/unit/calculations.test.ts` + `FORMULAS` + `docs/ARCHITECTURE.md` |
| Add an indicator | `INDICATORS` in `src/data/demo.ts`, `DATA_DICTIONARY.md`, optionally `scripts/fetch-worldbank.mjs` |
| Add a UI string | `src/i18n/dict.ts` (both languages) |
| Add a state mutation | `src/state/reducer.ts` (must log a `ChangeLogEntry`) + `tests/unit/reducer.test.ts` |
| Add a reference | Evidence Register (UI) or `DEMO_EVIDENCE`, status `PENDING_VERIFICATION` |

## Guardrails
- Work on a feature branch. Do not merge to `main`, deploy to Pages, change repository visibility, enable paid services or incur costs without explicit human approval.
- Never fabricate data, citations or test results. Use the governance statuses honestly.
- Preserve existing functionality; keep the domain layer pure and tested.
- Do not commit secrets. The app needs none.
