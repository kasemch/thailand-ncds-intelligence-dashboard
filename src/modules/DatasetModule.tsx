import { useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { Card, Kpi, PageHeader, Select, StatusBadge, SyntheticBanner, TableWrap } from '../components/ui';
import { GOVERNANCE_STATUSES, IndicatorRecordSchema, type GovernanceStatus, type IndicatorRecord } from '../domain/types';
import { qualityReport } from '../domain/dataQuality';
import { downloadText, importText, recordsToCsv, type ImportResult } from '../domain/io';
import { COUNTRIES } from '../data/demo';
import { fmtNum, fmtPct, uid } from '../lib/format';

const PAGE = 25;

export default function DatasetModule() {
  const { t, lang, data, dispatch, countryName, indicatorName } = useApp();
  const [mode, setMode] = useState<'append' | 'replace'>('append');
  const [lastImport, setLastImport] = useState<(ImportResult & { file: string }) | null>(null);
  const [fCountry, setFCountry] = useState('ALL');
  const [fInd, setFInd] = useState('ALL');
  const [fStatus, setFStatus] = useState<'ALL' | GovernanceStatus>('ALL');
  const [page, setPage] = useState(0);
  const [bulkStatus, setBulkStatus] = useState<GovernanceStatus>('PENDING_VERIFICATION');

  const countries = COUNTRIES.map((c) => c.iso3);
  const q = useMemo(() => qualityReport(data.records, countries, data.indicators.map((i) => i.code)), [data.records, data.indicators]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtered = useMemo(
    () =>
      data.records.filter(
        (r) => (fCountry === 'ALL' || r.countryIso3 === fCountry) && (fInd === 'ALL' || r.indicatorCode === fInd) && (fStatus === 'ALL' || r.status === fStatus),
      ),
    [data.records, fCountry, fInd, fStatus],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const view = filtered.slice(page * PAGE, page * PAGE + PAGE);
  const outlierIds = new Set(q.outliers.map((o) => o.id));
  const dupIds = new Set(q.duplicates.flatMap((d) => d.ids));

  const onFile = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      setLastImport({ file: file.name, format: 'long-csv', valid: [], issues: [{ row: 0, field: '(file)', message: 'File larger than 20 MB' }] });
      return;
    }
    const res = importText(await file.text(), file.name);
    setLastImport({ ...res, file: file.name });
    if (res.valid.length) dispatch({ type: 'IMPORT_RECORDS', records: res.valid, mode, source: file.name });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('nav_dataset')}
        actions={
          <>
            <button className="btn" data-testid="export-csv" onClick={() => downloadText(recordsToCsv(data.records), 'ncd-indicators.csv', 'text/csv;charset=utf-8')}>
              ⬇ {t('ds_exportCsv')}
            </button>
            <button className="btn" onClick={() => downloadText(JSON.stringify(data.records, null, 1), 'ncd-indicators.json', 'application/json')}>
              ⬇ {t('ds_exportJson')}
            </button>
          </>
        }
      />
      <SyntheticBanner show={q.byStatus.SYNTHETIC > 0} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Kpi label={t('ov_quality')} value={`${q.score}/100`} hint={t('ds_scoreHelp')} testId="dq-score" />
        <Kpi label={t('ds_completeness')} value={fmtPct(q.completeness, lang)} />
        <Kpi label={t('ds_duplicates')} value={q.duplicates.length} testId="dq-duplicates" />
        <Kpi label={t('ds_missing')} value={q.missing.length} testId="dq-missing" />
        <Kpi label={t('ds_outliers')} value={q.outliers.length} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={t('ds_importTitle')} testId="import-card" className="wrap-anywhere">
          <p className="mb-3 text-xs text-subtle">{t('ds_importHelp')}</p>
          <div className="flex flex-wrap items-end gap-3">
            <Select
              label={t('ds_mode')}
              value={mode}
              onChange={setMode}
              options={[
                { value: 'append', label: t('ds_append') },
                { value: 'replace', label: t('ds_replace') },
              ]}
            />
            <label className="btn btn-primary cursor-pointer">
              ⬆ {t('ds_chooseFile')}
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                className="sr-only"
                data-testid="import-file"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onFile(f);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          {lastImport && (
            <div className="mt-3 rounded-lg bg-muted p-3 text-sm" data-testid="import-result" aria-live="polite">
              <div>
                <strong>{lastImport.file}</strong> — {t('ds_format')}: <code>{lastImport.format}</code>
              </div>
              <div>
                {t('ds_imported')}: <strong data-testid="import-count">{lastImport.valid.length}</strong> · {t('ds_rejected')}: <strong>{lastImport.issues.length}</strong>
              </div>
              {lastImport.issues.length > 0 && (
                <ul className="mt-1 max-h-32 list-inside list-disc overflow-auto text-xs text-red-700 dark:text-red-300">
                  {lastImport.issues.slice(0, 50).map((i, k) => (
                    <li key={k}>
                      row {i.row} · {i.field}: {i.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
        <ManualEntry />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title={t('ds_bySource')}>
          <ul className="space-y-1.5 text-sm">
            {GOVERNANCE_STATUSES.map((s) => (
              <li key={s} className="flex items-center justify-between gap-2">
                <StatusBadge status={s} />
                <span className="num">{fmtNum(q.byStatus[s], lang)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card
          title={`${t('ds_duplicates')} (${q.duplicates.length})`}
          actions={
            <button className="btn btn-danger" disabled={!q.duplicates.length} onClick={() => dispatch({ type: 'REMOVE_DUPLICATES' })} data-testid="remove-duplicates">
              {t('ds_removeDup')}
            </button>
          }
        >
          <ul className="max-h-40 space-y-1 overflow-auto text-xs">
            {q.duplicates.length === 0 && <li className="text-subtle">{t('none')}</li>}
            {q.duplicates.map((d) => (
              <li key={d.key}>
                <code>{d.key}</code> × {d.ids.length} {d.conflictingValues && <span className="font-semibold text-red-600">({t('ds_conflicting')})</span>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title={`${t('ds_missing')} (${q.missing.length})`}>
          <ul className="max-h-40 space-y-1 overflow-auto text-xs">
            {q.missing.length === 0 && <li className="text-subtle">{t('none')}</li>}
            {q.missing.slice(0, 200).map((m) => (
              <li key={`${m.countryIso3}${m.indicatorCode}${m.year}`}>
                <code>
                  {m.countryIso3} · {m.indicatorCode} · {m.year}
                </code>{' '}
                — {m.reason === 'null-value' ? t('ds_reasonNull') : t('ds_reasonAbsent')}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title={`${t('ds_records')} (${fmtNum(filtered.length, lang)})`}>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          <Select label={t('country')} value={fCountry} onChange={(v) => { setFCountry(v); setPage(0); }} options={[{ value: 'ALL', label: t('all') }, ...countries.map((c) => ({ value: c, label: `${c} — ${countryName(c)}` }))]} testId="filter-country" />
          <Select label={t('indicator')} value={fInd} onChange={(v) => { setFInd(v); setPage(0); }} options={[{ value: 'ALL', label: t('all') }, ...data.indicators.map((i) => ({ value: i.code, label: i.code }))]} />
          <Select label={t('status')} value={fStatus} onChange={(v) => { setFStatus(v); setPage(0); }} options={[{ value: 'ALL' as const, label: t('all') }, ...GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))]} />
          <Select label={t('ds_markFiltered')} value={bulkStatus} onChange={setBulkStatus} options={GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))} />
          <div className="flex items-end">
            <button className="btn w-full" disabled={!filtered.length} onClick={() => dispatch({ type: 'SET_RECORD_STATUS', ids: filtered.map((r) => r.id), status: bulkStatus })}>
              {t('apply')} ({filtered.length})
            </button>
          </div>
        </div>
        <TableWrap>
          <table className="tbl" data-testid="records-table">
            <thead>
              <tr>
                <th>{t('country')}</th>
                <th>{t('indicator')}</th>
                <th>{t('year')}</th>
                <th className="num">{t('value')}</th>
                <th>{t('status')}</th>
                <th>{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {view.map((r) => (
                <tr key={r.id} className={dupIds.has(r.id) ? 'bg-red-500/5' : outlierIds.has(r.id) ? 'bg-amber-500/5' : ''}>
                  <td title={countryName(r.countryIso3)}>{r.countryIso3}</td>
                  <td title={indicatorName(r.indicatorCode)} className="font-data text-xs">{r.indicatorCode}</td>
                  <td className="num">{r.year}</td>
                  <td className="num">
                    {r.value === null ? <span className="text-red-600">NA</span> : fmtNum(r.value, lang, 2)} <span className="text-xs text-subtle">{r.unit}</span>
                    {outlierIds.has(r.id) && <span className="ml-1 text-amber-600" title="outlier">⚑</span>}
                  </td>
                  <td>
                    <StatusBadge status={r.status} compact />
                  </td>
                  <td>
                    <button className="btn btn-danger px-2 py-0.5 text-xs" onClick={() => dispatch({ type: 'DELETE_RECORD', id: r.id })} aria-label={`${t('delete')} ${r.id}`}>
                      {t('delete')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
        <div className="mt-2 flex items-center justify-end gap-2 text-sm">
          <button className="btn" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ‹ {t('previous')}
          </button>
          <span>
            {t('page')} {page + 1} {t('of')} {pages}
          </span>
          <button className="btn" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)}>
            {t('next')} ›
          </button>
        </div>
      </Card>
    </div>
  );
}

function ManualEntry() {
  const { t, data, dispatch, countryName } = useApp();
  const [form, setForm] = useState({ countryIso3: 'THA', indicatorCode: data.indicators[0]?.code ?? '', year: '2021', value: '', status: 'PENDING_VERIFICATION' as GovernanceStatus, sourceId: '', note: '' });
  const [errors, setErrors] = useState<string[]>([]);
  const [ok, setOk] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const unit = data.indicators.find((i) => i.code === form.indicatorCode)?.unit ?? '';
    const candidate: IndicatorRecord = {
      id: uid('man'),
      countryIso3: form.countryIso3,
      indicatorCode: form.indicatorCode,
      year: Number(form.year),
      value: form.value.trim() === '' ? null : Number(form.value),
      unit,
      status: form.status,
      sourceId: form.sourceId,
      note: form.note,
    };
    const p = IndicatorRecordSchema.safeParse(candidate);
    if (!p.success) {
      setErrors(p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
      setOk(false);
      return;
    }
    if (p.data.status === 'VERIFIED' && !p.data.sourceId) {
      setErrors(['sourceId: VERIFIED requires a source (Evidence Register id)']);
      return;
    }
    setErrors([]);
    setOk(true);
    dispatch({ type: 'UPSERT_RECORD', record: p.data });
    setForm((f) => ({ ...f, value: '', note: '' }));
  };
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  return (
    <Card title={t('ds_manualTitle')} testId="manual-entry">
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
        <Select label={t('country')} value={form.countryIso3} onChange={set('countryIso3')} options={COUNTRIES.map((c) => ({ value: c.iso3, label: `${c.iso3} — ${countryName(c.iso3)}` }))} />
        <Select label={t('indicator')} value={form.indicatorCode} onChange={set('indicatorCode')} options={data.indicators.map((i) => ({ value: i.code, label: i.code }))} />
        <label>
          <span className="label">{t('year')}</span>
          <input className="input num" type="number" value={form.year} onChange={(e) => set('year')(e.target.value)} data-testid="manual-year" />
        </label>
        <label>
          <span className="label">{t('value')}</span>
          <input className="input num" type="number" step="any" value={form.value} onChange={(e) => set('value')(e.target.value)} data-testid="manual-value" />
        </label>
        <Select label={t('status')} value={form.status} onChange={set('status')} options={GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))} />
        <Select label={t('source')} value={form.sourceId} onChange={set('sourceId')} options={[{ value: '', label: '—' }, ...data.evidence.map((e) => ({ value: e.id, label: e.id }))]} />
        <label className="sm:col-span-2">
          <span className="label">{t('note')}</span>
          <input className="input" value={form.note} maxLength={500} onChange={(e) => set('note')(e.target.value)} />
        </label>
        <div className="sm:col-span-2 flex items-center gap-3">
          <button type="submit" className="btn btn-primary" data-testid="manual-submit">
            + {t('add')}
          </button>
          {ok && <span className="text-sm text-emerald-600">✓</span>}
        </div>
        {errors.length > 0 && (
          <ul className="sm:col-span-2 list-inside list-disc text-xs text-red-600" role="alert">
            {errors.map((e) => (
              <li key={e}>
                {t('ds_validationError')} — {e}
              </li>
            ))}
          </ul>
        )}
      </form>
    </Card>
  );
}
