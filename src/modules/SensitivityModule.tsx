import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { Card, Insights, PageHeader, Select, TableWrap } from '../components/ui';
import { Chart } from '../components/Chart';
import { OUTCOME_METRICS, oneWay, rangesFromAssumptions, threshold, twoWay, type OutcomeMetric } from '../domain/sensitivity';
import { interpretTornado } from '../domain/interpretation';
import { fmtCompact, fmtNum } from '../lib/format';

export default function SensitivityModule() {
  const { t, L, lang, data } = useApp();
  const s = data.scenario;
  const [ivId, setIvId] = useState(s.interventions[0].id);
  const [metric, setMetric] = useState<OutcomeMetric>('netMonetaryBenefit');
  const iv = s.interventions.find((i) => i.id === ivId) ?? s.interventions[0];
  const ranges = useMemo(() => rangesFromAssumptions(data.assumptions, iv.id, lang), [data.assumptions, iv.id, lang]);
  const bars = useMemo(() => oneWay(s, iv.id, metric, ranges), [s, iv.id, metric, ranges]);
  const synthetic = iv.status === 'SYNTHETIC' || data.assumptions.some((a) => a.status === 'SYNTHETIC');

  const [xi, setXi] = useState(0);
  const [yi, setYi] = useState(1);
  const [ti, setTi] = useState(0);
  const xr = ranges[Math.min(xi, ranges.length - 1)];
  const yr = ranges[Math.min(yi, ranges.length - 1)];
  const grid = useMemo(() => (xr && yr && xr.path !== yr.path ? twoWay(s, iv.id, metric, xr, yr, 11) : null), [s, iv.id, metric, xr, yr]);
  const tr = ranges[Math.min(ti, ranges.length - 1)];
  const th = useMemo(() => (tr ? threshold(s, iv.id, tr.path, tr.low, tr.high) : null), [s, iv.id, tr]);

  const metricLabel = t(`m_${metric}`);
  const base = bars[0]?.outcomeBase ?? null;

  const tornadoOption = useMemo(() => {
    const ordered = [...bars].reverse();
    const narrow = typeof window !== 'undefined' && window.innerWidth < 640;
    return {
      grid: { left: 8, right: 24, top: 36, bottom: 56, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
      legend: { data: [t('sa_atLow'), t('sa_atHigh')], bottom: 0 },
      xAxis: { type: 'value', name: metricLabel, nameLocation: 'middle', nameGap: 26, splitNumber: narrow ? 3 : 5, axisLabel: { hideOverlap: true, formatter: (v: number) => fmtCompact(v + (base ?? 0), lang) } },
      yAxis: { type: 'category', data: ordered.map((b) => b.label), axisLabel: { width: narrow ? 110 : 240, overflow: narrow ? 'break' : 'truncate', fontSize: narrow ? 10 : 12 } },
      series: [
        {
          name: t('sa_atLow'),
          type: 'bar',
          stack: 'x',
          data: ordered.map((b) => (b.outcomeLow === null || base === null ? 0 : b.outcomeLow - base)),
          markLine: base !== null ? { symbol: 'none', data: [{ xAxis: 0 }], label: { position: 'end', formatter: `${t('sa_base')}: ${fmtCompact(base, lang)}` } } : undefined,
        },
        { name: t('sa_atHigh'), type: 'bar', stack: 'x', data: ordered.map((b) => (b.outcomeHigh === null || base === null ? 0 : b.outcomeHigh - base)) },
      ],
    };
  }, [bars, base, lang, metricLabel, t]);

  const heatOption = useMemo(() => {
    if (!grid) return null;
    const flat = grid.values.flatMap((row, yIdx) => row.map((v, xIdx) => [xIdx, yIdx, v === null ? '-' : v]));
    const nums = grid.values.flat().filter((v): v is number => v !== null);
    return {
      grid: { left: 8, right: 24, top: 28, bottom: 70, containLabel: true },
      tooltip: { formatter: (p: { value: [number, number, number] }) => `${xr.label}: ${fmtNum(grid.xs[p.value[0]], lang, 3)}<br/>${yr.label}: ${fmtNum(grid.ys[p.value[1]], lang, 3)}<br/>${metricLabel}: ${fmtNum(p.value[2], lang, 0)}` },
      xAxis: { type: 'category', name: xr.label, nameLocation: 'middle', nameGap: 28, data: grid.xs.map((v) => fmtNum(v, lang, 3)) },
      yAxis: { type: 'category', name: yr.label, data: grid.ys.map((v) => fmtNum(v, lang, 3)) },
      visualMap: {
        min: Math.min(...nums),
        max: Math.max(...nums),
        calculable: true,
        orient: 'horizontal',
        left: 'center',
        bottom: 0,
        inRange: metric === 'netMonetaryBenefit' || metric === 'dalysAverted' || metric === 'participants' ? { color: ['#b91c1c', '#f5f5f4', '#0f766e'] } : { color: ['#0f766e', '#f5f5f4', '#b91c1c'] },
        formatter: (v: number) => fmtCompact(v, lang),
      },
      series: [{ type: 'heatmap', data: flat, label: { show: false } }],
    };
  }, [grid, xr, yr, lang, metric, metricLabel]);

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_sensitivity')} />
      <Card>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select label={t('sa_intervention')} value={iv.id} onChange={setIvId} options={s.interventions.map((i) => ({ value: i.id, label: L(i.nameTh, i.nameEn) }))} testId="sa-intervention" />
          <Select label={t('sa_metric')} value={metric} onChange={setMetric} options={OUTCOME_METRICS.map((m) => ({ value: m, label: t(`m_${m}`) }))} testId="sa-metric" />
        </div>
      </Card>
      {!ranges.length ? (
        <Card>
          <p className="text-sm text-subtle">{t('sa_noRanges')}</p>
        </Card>
      ) : (
        <>
          <Card title={t('sa_oneWay')} testId="tornado-card">
            <p className="mb-2 text-xs text-subtle">{t('sa_oneWayHelp')}</p>
            <Chart option={tornadoOption} height={Math.max(220, 48 * bars.length + 80)} synthetic={synthetic} ariaLabel={t('sa_oneWay')} testId="tornado-chart" />
            <TableWrap>
              <table className="tbl mt-3" data-testid="tornado-table">
                <thead>
                  <tr>
                    <th>{t('sa_param')}</th>
                    <th className="num">{t('as_low')}</th>
                    <th className="num">{t('as_high')}</th>
                    <th className="num">{t('sa_atLow')}</th>
                    <th className="num">{t('sa_atHigh')}</th>
                    <th className="num">{t('sa_swing')}</th>
                    <th>{t('sa_flips')}</th>
                  </tr>
                </thead>
                <tbody>
                  {bars.map((b) => (
                    <tr key={b.path}>
                      <td>
                        {b.label} <span className="font-mono text-[10px] text-subtle">{b.path}</span>
                      </td>
                      <td className="num">{fmtNum(b.low, lang, 3)}</td>
                      <td className="num">{fmtNum(b.high, lang, 3)}</td>
                      <td className="num">{fmtNum(b.outcomeLow, lang, 0)}</td>
                      <td className="num">{fmtNum(b.outcomeHigh, lang, 0)}</td>
                      <td className="num font-semibold">{fmtNum(b.swing, lang, 0)}</td>
                      <td>{metric === 'netMonetaryBenefit' ? (b.crossesZero ? `⚠ ${t('yes')}` : t('no')) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
            {metric === 'netMonetaryBenefit' && (
              <div className="mt-3">
                <Insights items={interpretTornado(bars, lang)} />
              </div>
            )}
          </Card>
          <div className="grid gap-4 xl:grid-cols-2">
            <Card title={t('sa_twoWay')} testId="twoway-card">
              <div className="mb-2 grid gap-2 sm:grid-cols-2">
                <Select label={t('sa_xParam')} value={String(xi)} onChange={(v) => setXi(Number(v))} options={ranges.map((r, i) => ({ value: String(i), label: r.label }))} />
                <Select label={t('sa_yParam')} value={String(yi)} onChange={(v) => setYi(Number(v))} options={ranges.map((r, i) => ({ value: String(i), label: r.label }))} />
              </div>
              {heatOption ? <Chart option={heatOption} height={380} synthetic={synthetic} ariaLabel={t('sa_twoWay')} testId="heatmap-chart" /> : <p className="text-sm text-subtle">X ≠ Y</p>}
            </Card>
            <Card title={t('sa_threshold')} testId="threshold-card">
              <p className="mb-2 text-xs text-subtle">{t('sa_thresholdHelp')}</p>
              <Select label={t('sa_param')} value={String(ti)} onChange={(v) => setTi(Number(v))} options={ranges.map((r, i) => ({ value: String(i), label: r.label }))} testId="threshold-param" />
              {th && tr && (
                <div className="mt-3 space-y-1 text-sm" data-testid="threshold-result">
                  <div>
                    {t('as_low')}–{t('as_high')}: {fmtNum(tr.low, lang, 3)} – {fmtNum(tr.high, lang, 3)}
                  </div>
                  <div>
                    NMB @ {t('as_low')}: <span className="num">{fmtNum(th.atLow, lang, 0)}</span> · NMB @ {t('as_high')}: <span className="num">{fmtNum(th.atHigh, lang, 0)}</span>
                  </div>
                  <div className="rounded-lg bg-muted p-2 font-semibold">
                    {th.found ? (
                      <>
                        {t('sa_thresholdFound')}: <span className="num">{fmtNum(th.value, lang, 4)}</span>
                      </>
                    ) : (
                      t('sa_thresholdNone')
                    )}
                  </div>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
