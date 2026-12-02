import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { Card, Insights, NumberField, PageHeader, Select, StatusBadge, TableWrap } from '../components/ui';
import { GOVERNANCE_STATUSES, INTERVENTION_PARAMS, type GovernanceStatus, type Intervention, type InterventionParam } from '../domain/types';
import { interpretScenario } from '../domain/interpretation';
import { fmtNum, fmtPct, fmtTHB, uid } from '../lib/format';

const PARAM_BOUNDS: Record<InterventionParam, { min: number; max?: number; integer?: boolean }> = {
  fixedCost: { min: 0 },
  costPerParticipant: { min: 0.01 },
  eligiblePopulation: { min: 0, integer: true },
  maxUptake: { min: 0, max: 1 },
  achievementRate: { min: 0, max: 1 },
  baselineRate: { min: 0, max: 1 },
  dalyPerAchiever: { min: 0 },
};

export default function ScenarioModule() {
  const { t, L, lang, data, dispatch, results, frontier } = useApp();
  const s = data.scenario;
  const [label, setLabel] = useState('');
  const [savedMsg, setSavedMsg] = useState('');

  const addIntervention = () => {
    const iv: Intervention = {
      id: uid('iv').replace(/[^\w-]/g, ''),
      nameEn: 'New intervention',
      nameTh: 'ทางเลือกใหม่',
      fixedCost: 1_000_000,
      costPerParticipant: 500,
      eligiblePopulation: 100_000,
      maxUptake: 0.2,
      achievementRate: 0.3,
      baselineRate: 0.2,
      dalyPerAchiever: 0.03,
      status: 'ASSUMPTION',
      note: '',
    };
    dispatch({ type: 'ADD_INTERVENTION', intervention: iv });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('nav_scenario')}
        subtitle={s.description}
        actions={
          <>
            <button className="btn" onClick={() => dispatch({ type: 'APPLY_ASSUMPTIONS' })} data-testid="apply-assumptions">
              ≈ {t('sc_applyAssumptions')}
            </button>
          </>
        }
      />
      <Card title={t('sc_settings')}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <label className="lg:col-span-2">
            <span className="label">{t('sc_name')}</span>
            <input className="input" defaultValue={s.name} key={s.name} maxLength={200} onBlur={(e) => e.target.value.trim() && dispatch({ type: 'UPDATE_SCENARIO', patch: { name: e.target.value.trim() } })} />
          </label>
          <NumberField label={t('sc_budget')} value={s.budget} min={1} onCommit={(v) => dispatch({ type: 'UPDATE_SCENARIO', patch: { budget: v } })} testId="budget-input" />
          <NumberField label={t('sc_wtp')} value={s.wtpPerDaly} min={0} onCommit={(v) => dispatch({ type: 'UPDATE_SCENARIO', patch: { wtpPerDaly: v } })} testId="wtp-input" />
          <NumberField label={t('sc_horizon')} value={s.horizonYears} min={1} max={30} integer onCommit={(v) => dispatch({ type: 'UPDATE_SCENARIO', patch: { horizonYears: v } })} />
          <NumberField label={t('sc_discount')} value={s.discountRate} min={0} max={0.2} step={0.005} onCommit={(v) => dispatch({ type: 'UPDATE_SCENARIO', patch: { discountRate: v } })} />
          <NumberField label={t('sc_growth')} value={s.costGrowth} min={-0.5} max={0.5} step={0.005} onCommit={(v) => dispatch({ type: 'UPDATE_SCENARIO', patch: { costGrowth: v } })} />
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
          <label className="min-w-[14rem] flex-1">
            <span className="label">{t('sc_snapshotLabel')}</span>
            <input className="input" value={label} maxLength={120} onChange={(e) => setLabel(e.target.value)} data-testid="snapshot-label" />
          </label>
          <button
            className="btn btn-primary"
            data-testid="save-snapshot"
            onClick={() => {
              const l = label.trim() || `${s.name} @ ${new Date().toLocaleString()}`;
              dispatch({ type: 'CREATE_SNAPSHOT', label: l });
              setLabel('');
              setSavedMsg(`✓ ${l}`);
            }}
          >
            📷 {t('sc_snapshot')}
          </button>
          {savedMsg && <span className="text-sm text-emerald-600">{savedMsg}</span>}
        </div>
      </Card>

      <Card title={t('sc_comparison')} testId="comparison-card">
        <TableWrap>
          <table className="tbl" data-testid="comparison-table">
            <thead>
              <tr>
                <th>{L('ทางเลือก', 'Option')}</th>
                <th className="num">{t('r_participants')}</th>
                <th className="num">{t('r_totalCost')}</th>
                <th className="num">{t('r_utilization')}</th>
                <th className="num">{t('r_cpp')}</th>
                <th className="num">{t('r_cpa')}</th>
                <th className="num">{t('r_dalys')}</th>
                <th className="num">{t('r_cpd')}</th>
                <th className="num">{t('r_nmb')}</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id} data-testid={`result-${r.id}`}>
                  <td>
                    {L(r.nameTh, r.nameEn)}
                    {r.capacityConstrained && <span className="ml-1 rounded bg-amber-500/20 px-1 text-[10px] font-semibold">{t('r_capacity')}</span>}
                  </td>
                  <td className="num">{fmtNum(r.participants, lang)}</td>
                  <td className="num">{fmtTHB(r.totalCost, lang)}</td>
                  <td className="num">{fmtPct(r.budgetUtilization, lang)}</td>
                  <td className="num">{fmtTHB(r.costPerParticipant, lang)}</td>
                  <td className="num" data-testid={`cpa-${r.id}`}>{fmtTHB(r.costPerAchiever, lang)}</td>
                  <td className="num">{fmtNum(r.dalysAverted, lang, 1)}</td>
                  <td className="num" data-testid={`cpd-${r.id}`}>{fmtTHB(r.costPerDaly, lang)}</td>
                  <td className={`num ${r.netMonetaryBenefit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>{fmtTHB(r.netMonetaryBenefit, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <div className="mt-3">
          <Insights items={interpretScenario(results, frontier, s.wtpPerDaly, s.budget)} />
        </div>
      </Card>

      <Card title={t('sc_interventions')} actions={<button className="btn" onClick={addIntervention} data-testid="add-intervention">+ {t('sc_addIntervention')}</button>}>
        <div className="grid gap-4 xl:grid-cols-2">
          {s.interventions.map((iv) => (
            <div key={iv.id} className="rounded-lg border border-line p-3" data-testid={`iv-${iv.id}`}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold">{L(iv.nameTh, iv.nameEn)}</div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={iv.status} compact />
                  <button className="btn btn-danger px-2 py-0.5 text-xs" disabled={s.interventions.length <= 1} onClick={() => dispatch({ type: 'DELETE_INTERVENTION', id: iv.id })}>
                    {t('delete')}
                  </button>
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <label>
                  <span className="label">{t('p_nameTh')}</span>
                  <input className="input" defaultValue={iv.nameTh} key={`th${iv.nameTh}`} maxLength={160} onBlur={(e) => e.target.value.trim() && dispatch({ type: 'UPDATE_INTERVENTION', id: iv.id, patch: { nameTh: e.target.value.trim() } })} />
                </label>
                <label>
                  <span className="label">{t('p_nameEn')}</span>
                  <input className="input" defaultValue={iv.nameEn} key={`en${iv.nameEn}`} maxLength={160} onBlur={(e) => e.target.value.trim() && dispatch({ type: 'UPDATE_INTERVENTION', id: iv.id, patch: { nameEn: e.target.value.trim() } })} />
                </label>
                {INTERVENTION_PARAMS.map((p) => (
                  <NumberField
                    key={p}
                    label={t(`p_${p}`)}
                    value={iv[p]}
                    min={PARAM_BOUNDS[p].min}
                    max={PARAM_BOUNDS[p].max}
                    integer={PARAM_BOUNDS[p].integer}
                    onCommit={(v) => dispatch({ type: 'UPDATE_INTERVENTION', id: iv.id, patch: { [p]: v } })}
                    testId={`${iv.id}-${p}`}
                  />
                ))}
                <Select<GovernanceStatus>
                  label={t('status')}
                  value={iv.status}
                  onChange={(v) => dispatch({ type: 'UPDATE_INTERVENTION', id: iv.id, patch: { status: v } })}
                  options={GOVERNANCE_STATUSES.map((g) => ({ value: g, label: t(`st_${g}`) }))}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
