# Data Dictionary / พจนานุกรมข้อมูล

All schemas are defined in `src/domain/types.ts` (Zod) and enforced on every import and on load from IndexedDB.

## Governance status (`status`)

| Value | Thai | Definition |
|---|---|---|
| `VERIFIED` | ข้อเท็จจริงที่ตรวจสอบแล้ว | From an identified official source, with a retrieval date, confirmed by a reviewer |
| `SYNTHETIC` | ข้อมูลสังเคราะห์ | Generated for demonstration; no empirical meaning |
| `ASSUMPTION` | ข้อสมมติ | Analyst-chosen input with justification and range |
| `EVIDENCE_GAP` | ช่องว่างหลักฐาน | Required information not available |
| `PENDING_VERIFICATION` | รอการตรวจสอบ | Sourced, not yet confirmed |

## IndicatorRecord (dataset rows; CSV/JSON import & export)

| Field | Type | Rules | Description |
|---|---|---|---|
| `id` | string | non-empty, auto-generated if blank | Record identifier |
| `countryIso3` | string | `^[A-Z]{3}$` | ISO 3166-1 alpha-3 code |
| `indicatorCode` | string | non-empty | World Bank / WHO indicator code |
| `year` | integer | 1960–2100 | Reference year |
| `value` | number \| null | finite; `""`, `NA` and `..` are read as null | Observed / synthetic value |
| `unit` | string | | Unit of measure |
| `status` | enum | see above; default on import `PENDING_VERIFICATION` | Governance status |
| `sourceId` | string | should reference an Evidence Register `id` (required for manual `VERIFIED`) | Source |
| `note` | string | | Free text |

Uniqueness key: `countryIso3 × indicatorCode × year`. Records sharing it are reported as duplicates, and flagged *conflicting* when their values differ.

### Indicators (metadata)

| Code | Name | Unit | Higher is worse | Source |
|---|---|---|---|---|
| `SH.DYN.NCOM.ZS` | Mortality from CVD, cancer, diabetes or CRD between exact ages 30 and 70 | % | yes | World Bank WDI |
| `SH.DTH.NCOM.ZS` | Cause of death, by non-communicable diseases (% of total) | % | yes | World Bank WDI |
| `SH.STA.DIAB.ZS` | Diabetes prevalence (% of population ages 20 to 79) | % | yes | World Bank WDI |
| `SH.XPD.CHEX.GD.ZS` | Current health expenditure (% of GDP) | % | no | World Bank WDI |
| `SH.XPD.CHEX.PC.CD` | Current health expenditure per capita (current US$) | US$ | no | World Bank WDI |
| `NCD_PAA` | Prevalence of insufficient physical activity among adults | % | yes | WHO GHO |

Countries: THA, MYS, SGP, IDN, PHL, VNM, KHM, LAO, MMR, BRN, TLS (11 ASEAN member states).

### Synthetic demo dataset (`src/data/synthetic-indicators.json`, `public/data/synthetic-indicators.csv`)

792 records = 6 indicators × 11 countries × 12 years (2010–2021), minus 1 deliberately removed cell, plus 1 deliberately added duplicate. They come from a seeded generator (seed 20261201) and are all `SYNTHETIC`, except 3 deliberate null values marked `EVIDENCE_GAP`. The documented defects let the Data Quality module be demonstrated:

* null values: LAO `SH.STA.DIAB.ZS` 2014; MMR `SH.XPD.CHEX.GD.ZS` 2021; TLS `NCD_PAA` 2012
* absent cell: KHM `SH.DYN.NCOM.ZS` 2016
* conflicting duplicate: PHL `SH.DTH.NCOM.ZS` 2019

## Scenario

| Field | Type / range | Description |
|---|---|---|
| `budget` | > 0 THB | Equal budget envelope applied to each intervention |
| `horizonYears` | 1–30 | Budget-impact horizon |
| `discountRate` | 0–0.2 | Annual discount rate for costs |
| `costGrowth` | −0.5–0.5 | Annual growth of variable cost |
| `wtpPerDaly` | ≥ 0 THB | Willingness-to-pay threshold per DALY averted |
| `interventions` | ≥ 1 | See below |

## Intervention

| Field | Symbol | Range | Description |
|---|---|---|---|
| `fixedCost` | F | ≥ 0 THB | One-off programme cost |
| `costPerParticipant` | c | > 0 THB | Marginal cost per participant |
| `eligiblePopulation` | N | integer ≥ 0 | Eligible persons |
| `maxUptake` | u | 0–1 | Maximum enrolment share |
| `achievementRate` | a | 0–1 | Share achieving the PA target (e.g. ≥150 min/week) |
| `baselineRate` | b | 0–1 | Share achieving it without the programme |
| `dalyPerAchiever` | d | ≥ 0 | DALYs averted per incremental achiever |

## Assumption

`id`, `titleTh`, `titleEn`, `target` (`<interventionId>.<param>` or `scenario.<field>`), `baseValue`, `low`, `high` (low ≤ base ≤ high), `justification` (required), `evidenceIds[]` (must exist in the Evidence Register), `status`, `owner`, `updatedAt`.

## Evidence

`id`, `authors[]` ("Surname, I. I." or organisation), `year` (integer or `n.d.`), `title`, `container` (journal / publisher / site), `volume`, `issue`, `pages`, `edition`, `doi`, `url` (http/https only), `retrieved`, `kind` (`journal` \| `book` \| `report` \| `web`), `type` (`official_statistics`, `guideline`, `systematic_review`, `primary_study`, `methods_reference`, `grey_literature`, `expert_opinion`), `status`, `note`.

## ChangeLogEntry

`id`, `timestamp` (ISO 8601), `entity` (`dataset` \| `scenario` \| `assumption` \| `evidence` \| `snapshot` \| `system`), `action` (`create` \| `update` \| `delete` \| `import` \| `reset` \| `snapshot`), `summary`, `before?`, `after?`.

## Snapshot

`id`, `label`, `timestamp`, `version` (monotonic integer), `scenario` (full deep copy).

## Project file (export/import)

`AppData` = `{ schemaVersion: 1, records, indicators, scenario, assumptions, evidence, snapshots, changelog }`, validated in full on import.
