import { z } from 'zod';

/**
 * Data-governance classification. Every number shown in the dashboard carries one of these.
 * - VERIFIED: retrieved from an identified official public source, with citation and retrieval date,
 *   and confirmed by a human reviewer.
 * - SYNTHETIC: generated for demonstration; carries no empirical meaning.
 * - ASSUMPTION: analyst-chosen modelling input with documented justification.
 * - EVIDENCE_GAP: required information that is not (yet) available.
 * - PENDING_VERIFICATION: taken from a named source but not yet confirmed by a reviewer.
 */
export const GovernanceStatus = z.enum([
  'VERIFIED',
  'SYNTHETIC',
  'ASSUMPTION',
  'EVIDENCE_GAP',
  'PENDING_VERIFICATION',
]);
export type GovernanceStatus = z.infer<typeof GovernanceStatus>;
export const GOVERNANCE_STATUSES = GovernanceStatus.options;

const isoDate = z.string().min(4);

export const IndicatorRecordSchema = z.object({
  id: z.string().min(1),
  countryIso3: z.string().regex(/^[A-Z]{3}$/, 'ISO3 code must be 3 uppercase letters'),
  indicatorCode: z.string().min(1),
  year: z.number().int().min(1960).max(2100),
  value: z.number().finite().nullable(),
  unit: z.string().default(''),
  status: GovernanceStatus,
  sourceId: z.string().default(''),
  note: z.string().default(''),
});
export type IndicatorRecord = z.infer<typeof IndicatorRecordSchema>;

export const IndicatorMetaSchema = z.object({
  code: z.string().min(1),
  nameEn: z.string().min(1),
  nameTh: z.string().min(1),
  unit: z.string(),
  /** true when a higher value is worse for population health (used by interpretation rules). */
  higherIsWorse: z.boolean(),
  sourceUrl: z.string().url().optional(),
});
export type IndicatorMeta = z.infer<typeof IndicatorMetaSchema>;

export const InterventionSchema = z.object({
  id: z.string().min(1),
  nameEn: z.string().min(1),
  nameTh: z.string().min(1),
  /** One-off programme cost in THB irrespective of size (training, platform, launch). */
  fixedCost: z.number().min(0),
  /** Marginal cost in THB per enrolled participant. */
  costPerParticipant: z.number().positive(),
  /** Number of people eligible for the programme. */
  eligiblePopulation: z.number().int().min(0),
  /** Maximum share of the eligible population that can realistically be enrolled (0–1). */
  maxUptake: z.number().min(0).max(1),
  /** Share of participants achieving the physical-activity target (e.g. ≥150 min/week) (0–1). */
  achievementRate: z.number().min(0).max(1),
  /** Share that would achieve the target without the programme (counterfactual) (0–1). */
  baselineRate: z.number().min(0).max(1),
  /** Health gain (DALYs averted) per incremental achiever over the time horizon. */
  dalyPerAchiever: z.number().min(0),
  status: GovernanceStatus,
  note: z.string().default(''),
});
export type Intervention = z.infer<typeof InterventionSchema>;
export type InterventionParam =
  | 'fixedCost'
  | 'costPerParticipant'
  | 'eligiblePopulation'
  | 'maxUptake'
  | 'achievementRate'
  | 'baselineRate'
  | 'dalyPerAchiever';
export const INTERVENTION_PARAMS: InterventionParam[] = [
  'fixedCost',
  'costPerParticipant',
  'eligiblePopulation',
  'maxUptake',
  'achievementRate',
  'baselineRate',
  'dalyPerAchiever',
];

export const ScenarioSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  /** Equal budget envelope in THB applied to each intervention. */
  budget: z.number().positive(),
  /** Budget-impact horizon in years. */
  horizonYears: z.number().int().min(1).max(30),
  /** Annual discount rate for costs (0–1). */
  discountRate: z.number().min(0).max(0.2),
  /** Annual cost inflation / programme cost growth (0–1). */
  costGrowth: z.number().min(-0.5).max(0.5),
  /** Willingness-to-pay threshold in THB per DALY averted. */
  wtpPerDaly: z.number().min(0),
  interventions: z.array(InterventionSchema).min(1),
  updatedAt: isoDate,
});
export type Scenario = z.infer<typeof ScenarioSchema>;

export const AssumptionSchema = z.object({
  id: z.string().min(1),
  titleEn: z.string().min(1),
  titleTh: z.string().min(1),
  /** Target parameter: "<interventionId>.<param>" or "scenario.<field>". */
  target: z.string().regex(/^[\w-]+\.[\w]+$/),
  baseValue: z.number().finite(),
  low: z.number().finite(),
  high: z.number().finite(),
  justification: z.string().min(1),
  evidenceIds: z.array(z.string()).default([]),
  status: GovernanceStatus,
  owner: z.string().default(''),
  updatedAt: isoDate,
}).refine((a) => a.low <= a.baseValue && a.baseValue <= a.high, {
  message: 'Uncertainty range must satisfy low ≤ base ≤ high',
  path: ['low'],
});
export type Assumption = z.infer<typeof AssumptionSchema>;

export const EvidenceType = z.enum([
  'official_statistics',
  'guideline',
  'systematic_review',
  'primary_study',
  'methods_reference',
  'grey_literature',
  'expert_opinion',
]);
export type EvidenceType = z.infer<typeof EvidenceType>;

export const EvidenceSchema = z.object({
  id: z.string().min(1),
  authors: z.array(z.string().min(1)).min(1),
  year: z.union([z.number().int(), z.literal('n.d.')]),
  title: z.string().min(1),
  /** Journal, publisher, or website name. */
  container: z.string().default(''),
  volume: z.string().default(''),
  issue: z.string().default(''),
  pages: z.string().default(''),
  edition: z.string().default(''),
  doi: z.string().default(''),
  url: z.string().default(''),
  /** Retrieval date (ISO) for web sources whose content changes over time. */
  retrieved: z.string().default(''),
  kind: z.enum(['journal', 'book', 'report', 'web']),
  type: EvidenceType,
  status: GovernanceStatus,
  note: z.string().default(''),
});
export type Evidence = z.infer<typeof EvidenceSchema>;

export const ChangeLogEntrySchema = z.object({
  id: z.string(),
  timestamp: z.string(),
  entity: z.enum(['dataset', 'scenario', 'assumption', 'evidence', 'snapshot', 'system']),
  action: z.enum(['create', 'update', 'delete', 'import', 'reset', 'snapshot']),
  summary: z.string(),
  before: z.unknown().optional(),
  after: z.unknown().optional(),
});
export type ChangeLogEntry = z.infer<typeof ChangeLogEntrySchema>;

export const SnapshotSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  timestamp: z.string(),
  version: z.number().int().min(1),
  scenario: ScenarioSchema,
});
export type Snapshot = z.infer<typeof SnapshotSchema>;

export const AppDataSchema = z.object({
  schemaVersion: z.literal(1),
  records: z.array(IndicatorRecordSchema),
  indicators: z.array(IndicatorMetaSchema),
  scenario: ScenarioSchema,
  assumptions: z.array(AssumptionSchema),
  evidence: z.array(EvidenceSchema),
  snapshots: z.array(SnapshotSchema),
  changelog: z.array(ChangeLogEntrySchema),
});
export type AppData = z.infer<typeof AppDataSchema>;

export interface Country {
  iso3: string;
  nameEn: string;
  nameTh: string;
  asean: boolean;
}
