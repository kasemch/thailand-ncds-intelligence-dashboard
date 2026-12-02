import { useMemo } from 'react';
import { useApp } from '../state/AppContext';
import { Card, Insights, Kpi, PageHeader, StatusBadge } from '../components/ui';
import { GOVERNANCE_STATUSES } from '../domain/types';
import { qualityReport } from '../domain/dataQuality';
import { COUNTRIES } from '../data/demo';
import { interpretScenario, syntheticCaveat } from '../domain/interpretation';
import { fmtNum, fmtTHB } from '../lib/format';
import type { DictKey } from '../i18n/dict';

export default function Overview() {
  const { t, L, lang, data, results, frontier, dispatch } = useApp();
  const q = useMemo(
    () => qualityReport(data.records, COUNTRIES.map((c) => c.iso3), data.indicators.map((i) => i.code)),
    [data.records, data.indicators],
  );
  const best = [...results].filter((r) => r.costPerDaly !== null).sort((a, b) => (a.costPerDaly as number) - (b.costPerDaly as number))[0];
  const gaps = data.evidence.filter((e) => e.status === 'EVIDENCE_GAP').length;
  const insights = [
    ...interpretScenario(results, frontier, data.scenario.wtpPerDaly, data.scenario.budget).slice(0, 2),
    ...[syntheticCaveat(data.records)].filter((x) => x !== null),
  ];
  const noVerified = !data.records.some((r) => r.status === 'VERIFIED');

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('appTitle')}
        subtitle={t('appSubtitle')}
        actions={
          <button
            className="btn btn-danger"
            data-testid="reset-demo"
            onClick={() => window.confirm(t('confirmReset')) && dispatch({ type: 'RESET_DEMO' })}
          >
            ↺ {t('resetDemo')}
          </button>
        }
      />
      {noVerified && (
        <div role="note" className="rounded-lg border border-amber-500/60 bg-amber-500/10 px-3 py-2 text-sm" data-testid="data-notice">
          ⚠ {t('ov_dataNotice')}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label={t('ov_records')} value={fmtNum(q.total, lang)} testId="kpi-records" />
        <Kpi label={t('ov_quality')} value={`${q.score}/100`} hint={t('ds_scoreHelp')} testId="kpi-quality" />
        <Kpi label={t('ov_interventions')} value={data.scenario.interventions.length} />
        <Kpi label={t('ov_bestOption')} value={best ? fmtTHB(best.costPerDaly, lang) : '—'} hint={best ? L(best.nameTh, best.nameEn) : ''} testId="kpi-best" />
        <Kpi label={t('ov_evidence')} value={data.evidence.length} />
        <Kpi label={t('ov_gaps')} value={gaps} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('governanceLegend')}>
          <ul className="space-y-2">
            {GOVERNANCE_STATUSES.map((s) => (
              <li key={s} className="flex flex-wrap items-center gap-2 text-sm">
                <StatusBadge status={s} />
                <span className="text-subtle">{t(`gov_${s}`)}</span>
                <span className="num ml-auto text-xs text-subtle">
                  {fmtNum(q.byStatus[s], lang)} {L('ระเบียน', 'records')}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title={t('ov_framework')}>
          <ul className="list-inside list-disc space-y-1 text-sm">
            {(['ov_fw1', 'ov_fw2', 'ov_fw3', 'ov_fw4', 'ov_fw5', 'ov_fw6', 'ov_fw7'] as DictKey[]).map((k) => (
              <li key={k}>{t(k)}</li>
            ))}
          </ul>
        </Card>
      </div>
      <Card>
        <Insights items={insights} />
      </Card>
    </div>
  );
}
