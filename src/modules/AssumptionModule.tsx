import { useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { Card, PageHeader, Select, StatusBadge, TableWrap } from '../components/ui';
import { AssumptionSchema, GOVERNANCE_STATUSES, INTERVENTION_PARAMS, type Assumption, type GovernanceStatus } from '../domain/types';
import { readParameter } from '../domain/sensitivity';
import { fmtNum, uid } from '../lib/format';

export default function AssumptionModule() {
  const { t, L, lang, data, dispatch } = useApp();
  const [editing, setEditing] = useState<Assumption | null>(null);
  const [fStatus, setFStatus] = useState<'ALL' | GovernanceStatus>('ALL');
  const list = data.assumptions.filter((a) => fStatus === 'ALL' || a.status === fStatus);

  const current = (a: Assumption) => {
    try {
      return readParameter(data.scenario, a.target);
    } catch {
      return null;
    }
  };

  const blank = (): Assumption => ({
    id: uid('as'),
    titleEn: '',
    titleTh: '',
    target: `${data.scenario.interventions[0].id}.achievementRate`,
    baseValue: 0,
    low: 0,
    high: 0,
    justification: '',
    evidenceIds: [],
    status: 'ASSUMPTION',
    owner: '',
    updatedAt: new Date().toISOString(),
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('as_title')}
        actions={
          <button className="btn btn-primary" onClick={() => setEditing(blank())} data-testid="new-assumption">
            + {t('as_new')}
          </button>
        }
      />
      {editing && <AssumptionForm key={editing.id} initial={editing} onClose={() => setEditing(null)} />}
      <Card>
        <div className="mb-3 max-w-xs">
          <Select label={t('status')} value={fStatus} onChange={setFStatus} options={[{ value: 'ALL' as const, label: t('all') }, ...GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))]} />
        </div>
        <TableWrap maxH="max-h-[40rem]">
          <table className="tbl" data-testid="assumption-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>{L('ข้อสมมติ', 'Assumption')}</th>
                <th>{t('as_target')}</th>
                <th className="num">{t('as_low')}</th>
                <th className="num">{t('as_base')}</th>
                <th className="num">{t('as_high')}</th>
                <th className="num">{t('as_current')}</th>
                <th>{t('as_justification')}</th>
                <th>{t('as_evidence')}</th>
                <th>{t('status')}</th>
                <th>{t('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((a) => {
                const cur = current(a);
                return (
                  <tr key={a.id}>
                    <td className="font-data text-xs">{a.id}</td>
                    <td>{L(a.titleTh, a.titleEn)}</td>
                    <td className="font-data text-xs">{a.target}</td>
                    <td className="num">{fmtNum(a.low, lang, 3)}</td>
                    <td className="num font-semibold">{fmtNum(a.baseValue, lang, 3)}</td>
                    <td className="num">{fmtNum(a.high, lang, 3)}</td>
                    <td className="num">
                      {fmtNum(cur, lang, 3)}
                      {cur !== null && cur !== a.baseValue && <div className="text-[10px] text-amber-600">{t('as_mismatch')}</div>}
                    </td>
                    <td className="max-w-xs text-xs">{a.justification}</td>
                    <td className="text-xs">
                      {a.evidenceIds.map((id) => (
                        <a key={id} href="#/evidence" className="mr-1 block text-accent underline">
                          {id}
                        </a>
                      ))}
                    </td>
                    <td>
                      <StatusBadge status={a.status} compact />
                    </td>
                    <td className="whitespace-nowrap">
                      <button className="btn mr-1 px-2 py-0.5 text-xs" onClick={() => setEditing(a)}>
                        {t('edit')}
                      </button>
                      <button className="btn btn-danger px-2 py-0.5 text-xs" onClick={() => dispatch({ type: 'DELETE_ASSUMPTION', id: a.id })}>
                        {t('delete')}
                      </button>
                    </td>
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

function AssumptionForm({ initial, onClose }: { initial: Assumption; onClose: () => void }) {
  const { t, data, dispatch } = useApp();
  const [f, setF] = useState({ ...initial, evidenceText: initial.evidenceIds.join('; ') });
  const [errors, setErrors] = useState<string[]>([]);
  const targets = [
    ...['budget', 'wtpPerDaly', 'discountRate', 'costGrowth'].map((x) => `scenario.${x}`),
    ...data.scenario.interventions.flatMap((iv) => INTERVENTION_PARAMS.map((p) => `${iv.id}.${p}`)),
  ];
  if (!targets.includes(f.target)) targets.unshift(f.target);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { evidenceText, ...rest } = f;
    const candidate = { ...rest, evidenceIds: evidenceText.split(/[;,]/).map((s) => s.trim()).filter(Boolean) };
    const p = AssumptionSchema.safeParse(candidate);
    if (!p.success) return setErrors(p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
    const unknown = p.data.evidenceIds.filter((id) => !data.evidence.some((ev) => ev.id === id));
    if (unknown.length) return setErrors([`evidenceIds: unknown ${unknown.join(', ')}`]);
    dispatch({ type: 'UPSERT_ASSUMPTION', assumption: p.data });
    onClose();
  };
  const num = (k: 'baseValue' | 'low' | 'high') => (
    <label>
      <span className="label">{t(k === 'baseValue' ? 'as_base' : k === 'low' ? 'as_low' : 'as_high')}</span>
      <input className="input num" type="number" step="any" value={f[k]} onChange={(e) => setF({ ...f, [k]: Number(e.target.value) })} data-testid={`as-${k}`} />
    </label>
  );
  return (
    <Card title={initial.titleEn ? `${t('edit')}: ${initial.id}` : t('as_new')} testId="assumption-form">
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <label>
          <span className="label">{t('as_titleTh')}</span>
          <input className="input" value={f.titleTh} maxLength={200} onChange={(e) => setF({ ...f, titleTh: e.target.value })} data-testid="as-titleTh" />
        </label>
        <label>
          <span className="label">{t('as_titleEn')}</span>
          <input className="input" value={f.titleEn} maxLength={200} onChange={(e) => setF({ ...f, titleEn: e.target.value })} data-testid="as-titleEn" />
        </label>
        <Select label={t('as_target')} value={f.target} onChange={(v) => setF({ ...f, target: v })} options={targets.map((x) => ({ value: x, label: x }))} />
        {num('low')}
        {num('baseValue')}
        {num('high')}
        <label className="sm:col-span-2">
          <span className="label">{t('as_justification')}</span>
          <textarea className="input" rows={2} maxLength={2000} value={f.justification} onChange={(e) => setF({ ...f, justification: e.target.value })} data-testid="as-justification" />
        </label>
        <Select<GovernanceStatus> label={t('status')} value={f.status} onChange={(v) => setF({ ...f, status: v })} options={GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))} />
        <label className="sm:col-span-2 lg:col-span-3">
          <span className="label">{t('as_evidence')} (ID; ID)</span>
          <input className="input" value={f.evidenceText} onChange={(e) => setF({ ...f, evidenceText: e.target.value })} />
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <button className="btn btn-primary" type="submit" data-testid="as-save">
            {t('save')}
          </button>
          <button className="btn" type="button" onClick={onClose}>
            {t('cancel')}
          </button>
        </div>
        {errors.length > 0 && (
          <ul role="alert" className="list-inside list-disc text-xs text-red-600 sm:col-span-2 lg:col-span-3">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        )}
      </form>
    </Card>
  );
}
