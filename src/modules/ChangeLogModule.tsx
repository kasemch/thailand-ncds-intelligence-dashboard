import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { Card, PageHeader, Select, TableWrap } from '../components/ui';
import { AppDataSchema } from '../domain/types';
import { diffResults, diffScenarios } from '../domain/scenarioDiff';
import { downloadText } from '../domain/io';
import { fmtDateTime, fmtNum, fmtTHB } from '../lib/format';

const fmtVal = (v: unknown, lang: 'th' | 'en') => (typeof v === 'number' ? fmtNum(v, lang, 4) : String(v ?? '—'));

export default function ChangeLogModule() {
  const { t, L, lang, data, dispatch } = useApp();
  const [entity, setEntity] = useState('ALL');
  const [beforeId, setBeforeId] = useState<string>('');
  const [afterId, setAfterId] = useState<string>('current');
  const [importError, setImportError] = useState('');
  const log = data.changelog.filter((c) => entity === 'ALL' || c.entity === entity);

  const pick = (id: string) => (id === 'current' ? data.scenario : data.snapshots.find((s) => s.id === id)?.scenario ?? null);
  const effectiveBefore = beforeId || data.snapshots[0]?.id || '';
  const a = pick(effectiveBefore);
  const b = pick(afterId);
  const pDiff = useMemo(() => (a && b ? diffScenarios(a, b) : []), [a, b]);
  const rDiff = useMemo(() => (a && b ? diffResults(a, b) : []), [a, b]);
  const snapOptions = [{ value: 'current', label: t('cl_current') }, ...data.snapshots.map((s) => ({ value: s.id, label: `v${s.version} — ${s.label}` }))];

  const importProject = async (file: File) => {
    setImportError('');
    try {
      const parsed = AppDataSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) throw new Error(parsed.error.issues.slice(0, 3).map((i) => `${i.path.join('.')}: ${i.message}`).join('; '));
      dispatch({ type: 'IMPORT_PROJECT', data: parsed.data });
    } catch (e) {
      setImportError(`${t('cl_projectInvalid')}: ${(e as Error).message}`);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('nav_changelog')}
        subtitle={`${t('cl_appVersion')} 1.0.0`}
        actions={
          <>
            <button className="btn" onClick={() => downloadText(JSON.stringify(data.changelog, null, 1), 'audit-log.json', 'application/json')} data-testid="export-audit">
              ⬇ {t('cl_exportAudit')}
            </button>
            <button className="btn" onClick={() => downloadText(JSON.stringify(data, null, 1), 'ncd-dashboard-project.json', 'application/json')} data-testid="export-project">
              ⬇ {t('cl_exportProject')}
            </button>
            <label className="btn cursor-pointer">
              ⬆ {t('cl_importProject')}
              <input type="file" accept=".json,application/json" className="sr-only" data-testid="import-project" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importProject(f); e.target.value = ''; }} />
            </label>
          </>
        }
      />
      {importError && <p role="alert" className="text-sm text-red-600">{importError}</p>}
      <Card title={`${t('cl_snapshots')} (${data.snapshots.length})`} testId="snapshots-card">
        {data.snapshots.length === 0 ? (
          <p className="text-sm text-subtle">{t('cl_noSnapshots')}</p>
        ) : (
          <ul className="space-y-1.5">
            {data.snapshots.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-2 text-sm" data-testid="snapshot-item">
                <span className="rounded bg-muted px-1.5 font-mono text-xs">v{s.version}</span>
                <span className="font-medium">{s.label}</span>
                <span className="text-xs text-subtle">{fmtDateTime(s.timestamp, lang)}</span>
                <span className="ml-auto flex gap-1">
                  <button className="btn px-2 py-0.5 text-xs" onClick={() => dispatch({ type: 'RESTORE_SNAPSHOT', snapshotId: s.id })}>
                    ↺ {t('cl_restore')}
                  </button>
                  <button className="btn btn-danger px-2 py-0.5 text-xs" onClick={() => dispatch({ type: 'DELETE_SNAPSHOT', id: s.id })}>
                    {t('delete')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {data.snapshots.length > 0 && (
        <Card title={t('cl_compare')} testId="compare-card">
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <Select label={t('cl_before')} value={effectiveBefore} onChange={setBeforeId} options={snapOptions} testId="compare-before" />
            <Select label={t('cl_after')} value={afterId} onChange={setAfterId} options={snapOptions} testId="compare-after" />
          </div>
          {pDiff.length === 0 ? (
            <p className="text-sm text-subtle" data-testid="no-diff">{t('cl_noDiff')}</p>
          ) : (
            <TableWrap maxH="max-h-72">
              <table className="tbl" data-testid="param-diff">
                <thead>
                  <tr>
                    <th>{t('cl_parameter')}</th>
                    <th className="num">{t('cl_before')}</th>
                    <th className="num">{t('cl_after')}</th>
                  </tr>
                </thead>
                <tbody>
                  {pDiff.map((d) => (
                    <tr key={d.path}>
                      <td className="font-mono text-xs">{d.path}</td>
                      <td className="num">{fmtVal(d.before, lang)}</td>
                      <td className="num font-semibold">{fmtVal(d.after, lang)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableWrap>
          )}
          <TableWrap maxH="max-h-72">
            <table className="tbl mt-3">
              <thead>
                <tr>
                  <th>{L('ทางเลือก', 'Option')}</th>
                  <th className="num">{t('r_cpd')} ({t('cl_before')})</th>
                  <th className="num">{t('r_cpd')} ({t('cl_after')})</th>
                  <th className="num">{t('r_dalys')} ({t('cl_before')})</th>
                  <th className="num">{t('r_dalys')} ({t('cl_after')})</th>
                </tr>
              </thead>
              <tbody>
                {rDiff.map((r) => (
                  <tr key={r.id}>
                    <td>{L(r.nameTh, r.nameEn)}</td>
                    <td className="num">{fmtTHB(r.before?.costPerDaly, lang)}</td>
                    <td className="num">{fmtTHB(r.after?.costPerDaly, lang)}</td>
                    <td className="num">{fmtNum(r.before?.dalysAverted, lang, 1)}</td>
                    <td className="num">{fmtNum(r.after?.dalysAverted, lang, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableWrap>
        </Card>
      )}
      <Card title={`${t('cl_audit')} (${data.changelog.length})`}>
        <div className="mb-3 max-w-xs">
          <Select label={t('cl_entity')} value={entity} onChange={setEntity} options={['ALL', 'dataset', 'scenario', 'assumption', 'evidence', 'snapshot', 'system'].map((e) => ({ value: e, label: e === 'ALL' ? t('all') : e }))} />
        </div>
        <TableWrap>
          <table className="tbl" data-testid="audit-table">
            <thead>
              <tr>
                <th>{t('cl_time')}</th>
                <th>{t('cl_entity')}</th>
                <th>{t('cl_action')}</th>
                <th>{t('cl_summary')}</th>
              </tr>
            </thead>
            <tbody>
              {log.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap text-xs">{fmtDateTime(c.timestamp, lang)}</td>
                  <td className="text-xs">{c.entity}</td>
                  <td className="text-xs">{c.action}</td>
                  <td className="text-sm">
                    {c.summary}
                    {(c.before !== undefined || c.after !== undefined) && (
                      <details className="mt-1 text-xs">
                        <summary className="cursor-pointer text-subtle">JSON</summary>
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded bg-muted p-2 font-mono text-[10px]">{JSON.stringify({ before: c.before, after: c.after }, null, 1)}</pre>
                      </details>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </TableWrap>
      </Card>
    </div>
  );
}
