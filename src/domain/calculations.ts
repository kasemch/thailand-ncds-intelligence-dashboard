import type { Intervention, Scenario } from './types';

/**
 * Equal-budget allocation result for one intervention.
 * All monetary values are THB; all formulas are documented in docs/ARCHITECTURE.md and
 * displayed verbatim in the Calculation Table module.
 */
export interface InterventionResult {
  id: string;
  nameEn: string;
  nameTh: string;
  /** Participants the budget can buy: floor((B − F) / c), never negative. */
  affordableParticipants: number;
  /** Capacity ceiling: floor(N × u). */
  capacity: number;
  /** Enrolled participants: min(affordable, capacity). */
  participants: number;
  /** True when the binding constraint is programme capacity, not budget. */
  capacityConstrained: boolean;
  /** Total cost: F + n × c when n > 0, else 0 (programme not launched). */
  totalCost: number;
  /** Budget utilisation: totalCost / B. */
  budgetUtilization: number;
  /** Unspent budget: B − totalCost. */
  unspent: number;
  /** Achievers of PA target: n × a. */
  achievers: number;
  /** Incremental achievers attributable to programme: n × (a − b). */
  incrementalAchievers: number;
  /** totalCost / n. */
  costPerParticipant: number | null;
  /** totalCost / achievers. */
  costPerAchiever: number | null;
  /** totalCost / incremental achievers. */
  costPerIncrementalAchiever: number | null;
  /** incrementalAchievers × d. */
  dalysAverted: number;
  /** totalCost / DALYs averted (ICER versus status quo / do-nothing). */
  costPerDaly: number | null;
  /** Net monetary benefit: λ × DALYs − totalCost. */
  netMonetaryBenefit: number;
}

export const safeDiv = (num: number, den: number): number | null =>
  den === 0 || !Number.isFinite(den) || !Number.isFinite(num) ? null : num / den;

export function evaluateIntervention(iv: Intervention, budget: number, wtpPerDaly: number): InterventionResult {
  const affordableParticipants = Math.max(0, Math.floor((budget - iv.fixedCost) / iv.costPerParticipant));
  const capacity = Math.max(0, Math.floor(iv.eligiblePopulation * iv.maxUptake));
  const participants = Math.min(affordableParticipants, capacity);
  const capacityConstrained = capacity < affordableParticipants;
  const totalCost = participants > 0 ? iv.fixedCost + participants * iv.costPerParticipant : 0;
  const achievers = participants * iv.achievementRate;
  const incrementalAchievers = participants * (iv.achievementRate - iv.baselineRate);
  const dalysAverted = incrementalAchievers * iv.dalyPerAchiever;
  return {
    id: iv.id,
    nameEn: iv.nameEn,
    nameTh: iv.nameTh,
    affordableParticipants,
    capacity,
    participants,
    capacityConstrained,
    totalCost,
    budgetUtilization: budget > 0 ? totalCost / budget : 0,
    unspent: budget - totalCost,
    achievers,
    incrementalAchievers,
    costPerParticipant: safeDiv(totalCost, participants),
    costPerAchiever: safeDiv(totalCost, achievers),
    costPerIncrementalAchiever: incrementalAchievers > 0 ? safeDiv(totalCost, incrementalAchievers) : null,
    dalysAverted,
    costPerDaly: dalysAverted > 0 ? safeDiv(totalCost, dalysAverted) : null,
    netMonetaryBenefit: wtpPerDaly * dalysAverted - totalCost,
  };
}

export function evaluateScenario(s: Scenario): InterventionResult[] {
  return s.interventions.map((iv) => evaluateIntervention(iv, s.budget, s.wtpPerDaly));
}

export type IcerStatus = 'reference' | 'non-dominated' | 'dominated' | 'extendedly-dominated';

export interface FrontierRow {
  id: string;
  cost: number;
  effect: number;
  status: IcerStatus;
  /** ICER versus the previous non-dominated option on the frontier (THB per unit effect). */
  icer: number | null;
  comparatorId: string | null;
}

/**
 * Incremental cost-effectiveness analysis with strong and extended dominance
 * (Drummond et al., 2015). Options include an implicit "status quo" at zero cost and zero effect.
 * Returns rows ordered by ascending cost.
 */
export function incrementalAnalysis(options: { id: string; cost: number; effect: number }[]): FrontierRow[] {
  const all = [{ id: 'status-quo', cost: 0, effect: 0 }, ...options].sort(
    (a, b) => a.cost - b.cost || b.effect - a.effect,
  );
  const status = new Map<string, IcerStatus>();
  // Strong dominance: costs more (or equal) and yields less (or equal) effect than a cheaper option.
  let bestEffect = -Infinity;
  for (const o of all) {
    if (o.effect <= bestEffect && o.id !== 'status-quo') status.set(o.id, 'dominated');
    else bestEffect = Math.max(bestEffect, o.effect);
  }
  // Extended dominance: iteratively remove options whose ICER exceeds that of the next more effective option.
  let frontier = all.filter((o) => !status.has(o.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 1; i < frontier.length - 1; i++) {
      const prev = frontier[i - 1];
      const cur = frontier[i];
      const next = frontier[i + 1];
      const icerCur = (cur.cost - prev.cost) / (cur.effect - prev.effect);
      const icerNext = (next.cost - cur.cost) / (next.effect - cur.effect);
      if (icerCur > icerNext) {
        status.set(cur.id, 'extendedly-dominated');
        frontier = frontier.filter((o) => o.id !== cur.id);
        changed = true;
        break;
      }
    }
  }
  const rows: FrontierRow[] = [];
  for (const o of all) {
    const st = status.get(o.id);
    if (o.id === 'status-quo') {
      rows.push({ ...o, status: 'reference', icer: null, comparatorId: null });
      continue;
    }
    if (st) {
      rows.push({ ...o, status: st, icer: null, comparatorId: null });
      continue;
    }
    const idx = frontier.findIndex((f) => f.id === o.id);
    const prev = frontier[idx - 1];
    rows.push({
      ...o,
      status: 'non-dominated',
      icer: safeDiv(o.cost - prev.cost, o.effect - prev.effect),
      comparatorId: prev.id,
    });
  }
  return rows;
}

/** Pairwise ICER of A versus B with explicit dominance labels. */
export function pairwiseIcer(
  a: { cost: number; effect: number },
  b: { cost: number; effect: number },
): { icer: number | null; label: 'dominant' | 'dominated' | 'icer' | 'equal' } {
  const dc = a.cost - b.cost;
  const de = a.effect - b.effect;
  if (dc === 0 && de === 0) return { icer: null, label: 'equal' };
  if (dc <= 0 && de >= 0) return { icer: null, label: 'dominant' };
  if (dc >= 0 && de <= 0) return { icer: null, label: 'dominated' };
  return { icer: dc / de, label: 'icer' };
}

export interface BudgetImpactYear {
  year: number;
  nominalCost: number;
  discountedCost: number;
  cumulativeDiscounted: number;
}

/**
 * Multi-year budget impact (ISPOR good-practice style, simplified):
 * year-t nominal cost = C₁ × (1 + g)^(t−1) where C₁ = F + n × c in year 1 and n × c thereafter
 * (fixed cost incurred once); discounted cost = nominal / (1 + r)^(t−1).
 */
export function budgetImpact(
  iv: Intervention,
  participants: number,
  horizonYears: number,
  discountRate: number,
  costGrowth: number,
): BudgetImpactYear[] {
  const out: BudgetImpactYear[] = [];
  let cumulative = 0;
  for (let t = 1; t <= horizonYears; t++) {
    const variable = participants * iv.costPerParticipant * Math.pow(1 + costGrowth, t - 1);
    const nominal = participants > 0 ? variable + (t === 1 ? iv.fixedCost : 0) : 0;
    const discounted = nominal / Math.pow(1 + discountRate, t - 1);
    cumulative += discounted;
    out.push({ year: t, nominalCost: nominal, discountedCost: discounted, cumulativeDiscounted: cumulative });
  }
  return out;
}

export function rankBy<T>(items: T[], score: (t: T) => number | null, ascending = true): T[] {
  return [...items]
    .filter((i) => score(i) !== null)
    .sort((x, y) => (ascending ? 1 : -1) * ((score(x) as number) - (score(y) as number)));
}

/** Formulas displayed in the Calculation Table (single source of truth for the UI and docs). */
export const FORMULAS = {
  affordable: 'n_afford = ⌊(B − F) / c⌋',
  capacity: 'n_cap = ⌊N × u⌋',
  participants: 'n = min(n_afford, n_cap)',
  totalCost: 'TC = F + n × c   (0 if n = 0)',
  utilization: 'BU = TC / B',
  achievers: 'A = n × a',
  incremental: 'ΔA = n × (a − b)',
  cpp: 'CPP = TC / n',
  cpa: 'CPA = TC / A',
  cpia: 'CPΔA = TC / ΔA',
  dalys: 'DALY = ΔA × d',
  cpd: 'ICER_vs_SQ = TC / DALY',
  nmb: 'NMB = λ × DALY − TC',
  icer: 'ICER_i = (C_i − C_j) / (E_i − E_j)',
  bia: 'C_t = [F·1(t=1) + n·c·(1+g)^(t−1)] / (1+r)^(t−1)',
} as const;
