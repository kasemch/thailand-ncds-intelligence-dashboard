import { useApp } from '../state/AppContext';
import { Card, PageHeader, TableWrap } from '../components/ui';
import { budgetImpact, FORMULAS, type InterventionResult } from '../domain/calculations';
import { fmtNum, fmtPct, fmtTHB } from '../lib/format';
import type { DictKey } from '../i18n/dict';

type Row = { key: DictKey; formula: string; get: (r: InterventionResult) => string };

export default function CalculationModule() {
  const { t, L, lang, data, results, frontier } = useApp();
  const s = data.scenario;
  const rows: Row[] = [
    { key: 'r_affordable', formula: FORMULAS.affordable, get: (r) => fmtNum(r.affordableParticipants, lang) },
    { key: 'r_cap', formula: FORMULAS.capacity, get: (r) => fmtNum(r.capacity, lang) },
    { key: 'r_participants', formula: FORMULAS.participants, get: (r) => fmtNum(r.participants, lang) },
    { key: 'r_totalCost', formula: FORMULAS.totalCost, get: (r) => fmtTHB(r.totalCost, lang) },
    { key: 'r_utilization', formula: FORMULAS.utilization, get: (r) => fmtPct(r.budgetUtilization, lang, 2) },
    { key: 'r_unspent', formula: 'B − TC', get: (r) => fmtTHB(r.unspent, lang) },
    { key: 'r_achievers', formula: FORMULAS.achievers, get: (r) => fmtNum(r.achievers, lang, 1) },
    { key: 'r_incAchievers', formula: FORMULAS.incremental, get: (r) => fmtNum(r.incrementalAchievers, lang, 1) },
    { key: 'r_cpp', formula: FORMULAS.cpp, get: (r) => fmtTHB(r.costPerParticipant, lang, 2) },
    { key: 'r_cpa', formula: FORMULAS.cpa, get: (r) => fmtTHB(r.costPerAchiever, lang, 2) },
    { key: 'r_cpia', formula: FORMULAS.cpia, get: (r) => fmtTHB(r.costPerIncrementalAchiever, lang, 2) },
    { key: 'r_dalys', formula: FORMULAS.dalys, get: (r) => fmtNum(r.dalysAverted, lang, 2) },
    { key: 'r_cpd', formula: FORMULAS.cpd, get: (r) => fmtTHB(r.costPerDaly, lang) },
    { key: 'r_nmb', formula: FORMULAS.nmb, get: (r) => fmtTHB(r.netMonetaryBenefit, lang) },
  ];
  const nameOf = (id: string | null) => {
    if (!id) return '—';
    if (id === 'status-quo') return t('statusQuo');
    const r = results.find((x) => x.id === id);
    return r ? L(r.nameTh, r.nameEn) : id;
  };

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_calculation')} subtitle={`B = ${fmtTHB(s.budget, lang)} · λ = ${fmtTHB(s.wtpPerDaly, lang)}/DALY`} />
      <Card title={t('calc_formulas')}>
        <p className="mb-2 text-xs text-subtle">{t('calc_symbols')}</p>
        <ul className="grid gap-1 font-mono text-xs sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(FORMULAS).map(([k, f]) => (
            <li key={k} className="rounded bg-muted px-2 py-1">
              {f}
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t('calc_stepTable')}>
        <TableWrap maxH="max-h-[48rem]">
          <table className="tbl" data-testid="calc-table">
            <thead>
              <tr>
                <th>{t('calc_metric')}</th>
                <th>{t('calc_formula')}</th>
                {results.map((r) => (
                  <th key={r.id} className="num">
                    {L(r.nameTh, r.nameEn)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* inputs */}
              {(['fixedCost', 'costPerParticipant', 'eligiblePopulation', 'maxUptake', 'achievementRate', 'baselineRate', 'dalyPerAchiever'] as const).map((p) => (
                <tr key={p} className="bg-muted/40">
                  <td className="text-xs">{t(`p_${p}`)}</td>
                  <td className="font-mono text-xs">{{ fixedCost: 'F', costPerParticipant: 'c', eligiblePopulation: 'N', maxUptake: 'u', achievementRate: 'a', baselineRate: 'b', dalyPerAchiever: 'd' }[p]}</td>
                  {s.interventions.map((iv) => (
                    <td key={iv.id} className="num">
                      {fmtNum(iv[p], lang, p.endsWith('Rate') || p === 'maxUptake' || p === 'dalyPerAchiever' ? 3 : 0)}
                    </td>
                  ))}
                </tr>
              ))}
              {rows.map((row) => (
                <tr key={row.key}>
                  <td className="font-medium">{t(row.key)}</td>
                  <td className="whitespace-nowrap font-mono text-xs">{row.formula}</td>
                  {results.map((r) => (
                    <td key={r.id} className="num">
                      {row.get(r)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Card>
      <Card title={t('calc_icerTable')}>
        <p className="mb-2 text-xs text-subtle">
          {t('calc_icerNote')} · <span className="font-mono">{FORMULAS.icer}</span>
        </p>
        <TableWrap>
          <table className="tbl" data-testid="icer-table">
            <thead>
              <tr>
                <th>{L('ทางเลือก', 'Option')}</th>
                <th className="num">{t('r_totalCost')}</th>
                <th className="num">{t('r_dalys')}</th>
                <th>{t('status')}</th>
                <th>{t('calc_comparator')}</th>
                <th className="num">{t('calc_icer')}</th>
              </tr>
            </thead>
            <tbody>
              {frontier.map((f) => (
                <tr key={f.id} data-testid={`icer-${f.id}`}>
                  <td>{nameOf(f.id)}</td>
                  <td className="num">{fmtTHB(f.cost, lang)}</td>
                  <td className="num">{fmtNum(f.effect, lang, 2)}</td>
                  <td>{t(`icer_${f.status}` as DictKey)}</td>
                  <td>{nameOf(f.comparatorId)}</td>
                  <td className={`num ${f.icer !== null && f.icer > s.wtpPerDaly ? 'text-red-600' : ''}`}>{fmtTHB(f.icer, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Card>
      <Card title={t('calc_bia')}>
        <p className="mb-2 font-mono text-xs text-subtle">
          {FORMULAS.bia} · r = {fmtPct(s.discountRate, lang)} · g = {fmtPct(s.costGrowth, lang)}
        </p>
        <TableWrap>
          <table className="tbl" data-testid="bia-table">
            <thead>
              <tr>
                <th>{L('ทางเลือก', 'Option')}</th>
                {Array.from({ length: s.horizonYears }, (_, i) => (
                  <th key={i} className="num">
                    {t('calc_yearN')} {i + 1}
                  </th>
                ))}
                <th className="num">{t('calc_cumulative')}</th>
              </tr>
            </thead>
            <tbody>
              {s.interventions.map((iv) => {
                const r = results.find((x) => x.id === iv.id)!;
                const bia = budgetImpact(iv, r.participants, s.horizonYears, s.discountRate, s.costGrowth);
                return (
                  <tr key={iv.id}>
                    <td>{L(iv.nameTh, iv.nameEn)}</td>
                    {bia.map((y) => (
                      <td key={y.year} className="num">
                        {fmtNum(y.discountedCost, lang)}
                      </td>
                    ))}
                    <td className="num font-semibold">{fmtTHB(bia[bia.length - 1].cumulativeDiscounted, lang)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </div>
  );
}
