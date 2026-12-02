import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { Card, Insights, PageHeader, Select, SyntheticBanner } from '../components/ui';
import { Chart, PALETTE } from '../components/Chart';
import { COUNTRIES } from '../data/demo';
import { crossSection, interpretComparison, interpretScenario, interpretTrend, latestComparableYear, syntheticCaveat } from '../domain/interpretation';
import { budgetImpact } from '../domain/calculations';
import { median } from '../domain/stats';
import { fmtCompact, fmtNum, fmtTHB } from '../lib/format';

export default function ChartsModule() {
  const { t, L, lang, data, results, frontier, countryName } = useApp();
  const [ind, setInd] = useState(data.indicators[0].code);
  const meta = data.indicators.find((i) => i.code === ind) ?? data.indicators[0];
  const indRecords = useMemo(() => data.records.filter((r) => r.indicatorCode === meta.code), [data.records, meta.code]);
  const years = useMemo(() => [...new Set(indRecords.map((r) => r.year))].sort((a, b) => b - a), [indRecords]);
  const defaultYear = latestComparableYear(data.records, meta.code) ?? years[0];
  const [yearSel, setYearSel] = useState<number | null>(null);
  const year = yearSel && years.includes(yearSel) ? yearSel : defaultYear;
  const [shown, setShown] = useState<string[]>(['THA', 'MYS', 'SGP', 'IDN', 'VNM', 'PHL']);
  const synthetic = indRecords.some((r) => r.status === 'SYNTHETIC');

  const cs = useMemo(() => (year ? crossSection(data.records, meta.code, year).sort((a, b) => (b.value as number) - (a.value as number)) : []), [data.records, meta.code, year]);
  const med = median(cs.map((r) => r.value as number));

  const barOption = useMemo(
    () => ({
      grid: { left: 8, right: 16, top: 30, bottom: 24, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: cs.map((r) => countryName(r.countryIso3)), axisLabel: { rotate: 35, interval: 0 } },
      yAxis: { type: 'value', name: meta.unit },
      series: [
        {
          type: 'bar',
          data: cs.map((r) => ({ value: r.value, itemStyle: { color: r.countryIso3 === 'THA' ? '#d97706' : PALETTE[0], opacity: r.countryIso3 === 'THA' ? 1 : 0.75 } })),
          markLine: med !== null ? { symbol: 'none', lineStyle: { type: 'dashed', color: '#7c3aed' }, data: [{ yAxis: med, name: t('ch_aseanMedian') }], label: { position: 'insideEndTop', formatter: `${t('ch_aseanMedian')} ${fmtNum(med, lang, 1)}` } } : undefined,
        },
      ],
    }),
    [cs, med, meta.unit, countryName, lang, t],
  );

  const trendOption = useMemo(() => {
    const ys = [...years].sort((a, b) => a - b);
    return {
      grid: { left: 8, right: 16, top: 30, bottom: 40, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: ys },
      yAxis: { type: 'value', name: meta.unit, scale: true },
      series: shown.map((c) => ({
        name: countryName(c),
        type: 'line',
        smooth: false,
        connectNulls: false,
        symbolSize: c === 'THA' ? 7 : 4,
        lineStyle: { width: c === 'THA' ? 3.5 : 1.5 },
        data: ys.map((y) => indRecords.find((r) => r.countryIso3 === c && r.year === y)?.value ?? null),
      })),
    };
  }, [years, shown, indRecords, meta.unit, countryName]);

  const s = data.scenario;
  const scenarioSynthetic = s.interventions.some((i) => i.status === 'SYNTHETIC');
  const ceOption = useMemo(() => {
    const maxD = Math.max(1, ...results.map((r) => r.dalysAverted)) * 1.15;
    return {
      grid: { left: 8, right: 24, top: 30, bottom: 40, containLabel: true },
      tooltip: { formatter: (p: { seriesName: string; value: [number, number] }) => `${p.seriesName}<br/>DALY: ${fmtNum(p.value[0], lang, 1)}<br/>${t('r_totalCost')}: ${fmtTHB(p.value[1], lang)}` },
      xAxis: { type: 'value', name: t('r_dalys'), nameLocation: 'middle', nameGap: 26, max: Math.ceil(maxD) },
      yAxis: { type: 'value', name: t('r_totalCost'), axisLabel: { formatter: (v: number) => fmtCompact(v, lang) } },
      series: [
        ...results.map((r) => ({ name: L(r.nameTh, r.nameEn), type: 'scatter', symbolSize: 16, data: [[r.dalysAverted, r.totalCost]] })),
        { name: t('ch_wtpLine'), type: 'line', showSymbol: false, lineStyle: { type: 'dashed', color: '#dc2626' }, data: [[0, 0], [maxD, maxD * s.wtpPerDaly]] },
      ],
    };
  }, [results, s.wtpPerDaly, lang, L, t]);

  const costPerOption = useMemo(
    () => ({
      grid: { left: 8, right: 16, top: 30, bottom: 40, containLabel: true },
      tooltip: { trigger: 'axis' },
      legend: { data: [t('r_cpp'), t('r_cpa'), t('r_cpia')] },
      xAxis: { type: 'category', data: results.map((r) => L(r.nameTh, r.nameEn)), axisLabel: { interval: 0, width: 110, overflow: 'break' } },
      yAxis: { type: 'value', name: lang === 'th' ? 'บาท' : 'THB', axisLabel: { formatter: (v: number) => fmtCompact(v, lang) } },
      series: [
        { name: t('r_cpp'), type: 'bar', data: results.map((r) => r.costPerParticipant) },
        { name: t('r_cpa'), type: 'bar', data: results.map((r) => r.costPerAchiever) },
        { name: t('r_cpia'), type: 'bar', data: results.map((r) => r.costPerIncrementalAchiever) },
      ],
    }),
    [results, lang, L, t],
  );

  const biaOption = useMemo(
    () => ({
      grid: { left: 8, right: 16, top: 30, bottom: 40, containLabel: true },
      tooltip: { trigger: 'axis' },
      xAxis: { type: 'category', data: Array.from({ length: s.horizonYears }, (_, i) => `${t('calc_yearN')} ${i + 1}`) },
      yAxis: { type: 'value', axisLabel: { formatter: (v: number) => fmtCompact(v, lang) } },
      series: s.interventions.map((iv) => {
        const r = results.find((x) => x.id === iv.id)!;
        return { name: L(iv.nameTh, iv.nameEn), type: 'line', data: budgetImpact(iv, r.participants, s.horizonYears, s.discountRate, s.costGrowth).map((y) => Math.round(y.cumulativeDiscounted)) };
      }),
    }),
    [s, results, lang, L, t],
  );

  const insights = [...interpretComparison(data.records, meta), ...interpretTrend(data.records, meta), ...[syntheticCaveat(indRecords)].filter((x) => x !== null)];

  return (
    <div className="space-y-4">
      <PageHeader title={t('nav_charts')} />
      <SyntheticBanner show={synthetic} />
      <Card>
        <div className="grid gap-3 sm:grid-cols-[1fr_10rem]">
          <Select label={t('indicator')} value={meta.code} onChange={setInd} options={data.indicators.map((i) => ({ value: i.code, label: L(i.nameTh, i.nameEn) }))} testId="chart-indicator" />
          <Select label={t('year')} value={String(year ?? '')} onChange={(v) => setYearSel(Number(v))} options={years.map((y) => ({ value: String(y), label: String(y) }))} />
        </div>
        {meta.sourceUrl && (
          <p className="mt-2 text-xs text-subtle">
            {t('source')}:{' '}
            <a className="text-accent underline" href={meta.sourceUrl} target="_blank" rel="noopener noreferrer">
              {meta.sourceUrl}
            </a>
          </p>
        )}
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={`${t('ch_aseanCompare')} (${year ?? '—'})`}>
          <Chart option={barOption} synthetic={synthetic} ariaLabel={t('ch_aseanCompare')} testId="asean-chart" />
        </Card>
        <Card title={t('ch_trend')}>
          <fieldset className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs">
            <legend className="label">{t('ch_countries')}</legend>
            {COUNTRIES.map((c) => (
              <label key={c.iso3} className="inline-flex items-center gap-1">
                <input type="checkbox" checked={shown.includes(c.iso3)} onChange={(e) => setShown((v) => (e.target.checked ? [...v, c.iso3] : v.filter((x) => x !== c.iso3)))} />
                {c.iso3}
              </label>
            ))}
          </fieldset>
          <Chart option={trendOption} synthetic={synthetic} ariaLabel={t('ch_trend')} testId="trend-chart" />
        </Card>
      </div>
      <Card>
        <Insights items={insights} />
      </Card>
      <h2 className="pt-2 text-lg font-semibold">{t('ch_scenario')}</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title={t('ch_cePlane')}>
          <Chart option={ceOption} synthetic={scenarioSynthetic} ariaLabel={t('ch_cePlane')} testId="ce-chart" />
        </Card>
        <Card title={t('ch_costPer')}>
          <Chart option={costPerOption} synthetic={scenarioSynthetic} ariaLabel={t('ch_costPer')} testId="costper-chart" />
        </Card>
        <Card title={t('ch_bia')} className="xl:col-span-2">
          <Chart option={biaOption} synthetic={scenarioSynthetic} ariaLabel={t('ch_bia')} testId="bia-chart" />
        </Card>
      </div>
      <Card>
        <Insights items={interpretScenario(results, frontier, s.wtpPerDaly, s.budget)} />
      </Card>
    </div>
  );
}
