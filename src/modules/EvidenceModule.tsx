import { useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { Card, PageHeader, Select, StatusBadge } from '../components/ui';
import { EvidenceSchema, EvidenceType, GOVERNANCE_STATUSES, type Evidence, type GovernanceStatus } from '../domain/types';
import { formatApa, inTextCitation } from '../domain/apa';
import { downloadText } from '../domain/io';
import { uid } from '../lib/format';

const isSafeUrl = (u: string) => /^https?:\/\//i.test(u);

function ApaText({ e }: { e: Evidence }) {
  const { text, italicPart } = formatApa(e);
  const i = italicPart ? text.indexOf(italicPart) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <em>{italicPart}</em>
      {text.slice(i + italicPart.length)}
    </>
  );
}

export default function EvidenceModule() {
  const { t, data, dispatch } = useApp();
  const [fStatus, setFStatus] = useState<'ALL' | GovernanceStatus>('ALL');
  const [fType, setFType] = useState<'ALL' | EvidenceType>('ALL');
  const [editing, setEditing] = useState<Evidence | null>(null);
  const [copied, setCopied] = useState(false);
  const refs = data.evidence.filter((e) => e.status !== 'EVIDENCE_GAP');
  const gaps = data.evidence.filter((e) => e.status === 'EVIDENCE_GAP');
  const list = refs
    .filter((e) => (fStatus === 'ALL' || e.status === fStatus) && (fType === 'ALL' || e.type === fType))
    .sort((a, b) => formatApa(a).text.localeCompare(formatApa(b).text));

  const copy = async () => {
    const txt = [...refs].map((e) => formatApa(e).text).sort((a, b) => a.localeCompare(b)).join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      setCopied(true);
    } catch {
      downloadText(txt, 'references-apa7.txt', 'text/plain;charset=utf-8');
    }
  };

  const blank = (): Evidence => ({
    id: uid('ev'),
    authors: [],
    year: new Date().getFullYear(),
    title: '',
    container: '',
    volume: '',
    issue: '',
    pages: '',
    edition: '',
    doi: '',
    url: '',
    retrieved: '',
    kind: 'journal',
    type: 'primary_study',
    status: 'PENDING_VERIFICATION',
    note: '',
  });

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('ev_title')}
        actions={
          <>
            <button className="btn" onClick={copy} data-testid="copy-refs">
              ⧉ {copied ? t('ev_copied') : t('ev_copyRefs')}
            </button>
            <button className="btn" onClick={() => downloadText(JSON.stringify(data.evidence, null, 1), 'evidence-register.json', 'application/json')}>
              ⬇ JSON
            </button>
            <button className="btn btn-primary" onClick={() => setEditing(blank())} data-testid="new-evidence">
              + {t('ev_new')}
            </button>
          </>
        }
      />
      {editing && <EvidenceForm key={editing.id} initial={editing} onClose={() => setEditing(null)} />}
      <Card>
        <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:max-w-xl">
          <Select label={t('status')} value={fStatus} onChange={setFStatus} options={[{ value: 'ALL' as const, label: t('all') }, ...GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))]} />
          <Select label={t('ev_type')} value={fType} onChange={setFType} options={[{ value: 'ALL' as const, label: t('all') }, ...EvidenceType.options.map((s) => ({ value: s, label: t(`et_${s}`) }))]} />
        </div>
        <ol className="space-y-3" data-testid="evidence-list">
          {list.map((e) => {
            const usedBy = data.assumptions.filter((a) => a.evidenceIds.includes(e.id)).map((a) => a.id);
            const link = e.doi ? `https://doi.org/${e.doi}` : e.url;
            return (
              <li key={e.id} className="rounded-lg border border-line p-3" data-testid={`evidence-${e.id}`}>
                <p className="wrap-anywhere pl-6 -indent-6 text-sm">
                  <ApaText e={e} />
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-subtle">
                  <StatusBadge status={e.status} />
                  <span className="rounded bg-muted px-1.5 py-0.5">{t(`et_${e.type}`)}</span>
                  <code>{e.id}</code>
                  <span>{inTextCitation(e)}</span>
                  {link && isSafeUrl(link) && (
                    <a className="text-accent underline" href={link} target="_blank" rel="noopener noreferrer">
                      ↗ link
                    </a>
                  )}
                  {usedBy.length > 0 && (
                    <span>
                      {t('ev_usedBy')}: {usedBy.join(', ')}
                    </span>
                  )}
                  <span className="ml-auto flex gap-1">
                    {e.status !== 'VERIFIED' && (
                      <button className="btn px-2 py-0.5 text-xs" onClick={() => dispatch({ type: 'UPSERT_EVIDENCE', evidence: { ...e, status: 'VERIFIED' } })} title={t('gov_VERIFIED')}>
                        ✓ {t('ev_markVerified')}
                      </button>
                    )}
                    <button className="btn px-2 py-0.5 text-xs" onClick={() => setEditing(e)}>
                      {t('edit')}
                    </button>
                    <button className="btn btn-danger px-2 py-0.5 text-xs" onClick={() => dispatch({ type: 'DELETE_EVIDENCE', id: e.id })}>
                      {t('delete')}
                    </button>
                  </span>
                </div>
                {e.note && <p className="wrap-anywhere mt-1 text-xs text-subtle">{e.note}</p>}
              </li>
            );
          })}
        </ol>
      </Card>
      <Card title={`${t('ev_gapList')} (${gaps.length})`} testId="gap-list">
        <ul className="space-y-2">
          {gaps.map((g) => (
            <li key={g.id} className="flex flex-wrap items-start gap-2 text-sm">
              <StatusBadge status="EVIDENCE_GAP" compact />
              <div className="min-w-0 flex-1">
                <div className="font-medium">{g.title}</div>
                <div className="text-xs text-subtle">
                  <code>{g.id}</code> · {g.note}
                </div>
              </div>
              <button className="btn px-2 py-0.5 text-xs" onClick={() => setEditing(g)}>
                {t('edit')}
              </button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

function EvidenceForm({ initial, onClose }: { initial: Evidence; onClose: () => void }) {
  const { t, dispatch } = useApp();
  const [f, setF] = useState({ ...initial, authorsText: initial.authors.join('; '), yearText: String(initial.year) });
  const [errors, setErrors] = useState<string[]>([]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const { authorsText, yearText, ...rest } = f;
    const candidate = {
      ...rest,
      authors: authorsText.split(';').map((a) => a.trim()).filter(Boolean),
      year: yearText.trim() === 'n.d.' ? 'n.d.' : Number(yearText),
      doi: rest.doi.trim().replace(/^https?:\/\/doi\.org\//i, ''),
    };
    const p = EvidenceSchema.safeParse(candidate);
    const errs = p.success ? [] : p.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    if (candidate.url && !isSafeUrl(candidate.url)) errs.push('url: must start with http:// or https://');
    if (errs.length || !p.success) return setErrors(errs);
    dispatch({ type: 'UPSERT_EVIDENCE', evidence: p.data });
    onClose();
  };
  const text = (k: 'title' | 'container' | 'volume' | 'issue' | 'pages' | 'edition' | 'doi' | 'url' | 'retrieved' | 'note', label: string, wide = false) => (
    <label className={wide ? 'sm:col-span-2 lg:col-span-3' : ''}>
      <span className="label">{label}</span>
      <input className="input" value={f[k]} maxLength={1000} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`ev-${k}`} />
    </label>
  );
  return (
    <Card title={initial.title ? `${t('edit')}: ${initial.id}` : t('ev_new')} testId="evidence-form">
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        <label className="sm:col-span-2">
          <span className="label">{t('ev_authors')} — “Surname, A. B.; Surname, C.”</span>
          <input className="input" value={f.authorsText} onChange={(e) => setF({ ...f, authorsText: e.target.value })} data-testid="ev-authors" />
        </label>
        <label>
          <span className="label">{t('year')} (YYYY / n.d.)</span>
          <input className="input" value={f.yearText} onChange={(e) => setF({ ...f, yearText: e.target.value })} data-testid="ev-year" />
        </label>
        {text('title', t('ev_titleField'), true)}
        {text('container', t('ev_container'))}
        {text('volume', t('ev_volume'))}
        {text('issue', t('ev_issue'))}
        {text('pages', t('ev_pages'))}
        {text('edition', t('ev_edition'))}
        {text('doi', t('ev_doi'))}
        {text('url', t('ev_url'))}
        {text('retrieved', t('ev_retrieved'))}
        <Select label={t('ev_kind')} value={f.kind} onChange={(v) => setF({ ...f, kind: v })} options={(['journal', 'book', 'report', 'web'] as const).map((k) => ({ value: k, label: k }))} />
        <Select label={t('ev_type')} value={f.type} onChange={(v) => setF({ ...f, type: v })} options={EvidenceType.options.map((k) => ({ value: k, label: t(`et_${k}`) }))} />
        <Select<GovernanceStatus> label={t('status')} value={f.status} onChange={(v) => setF({ ...f, status: v })} options={GOVERNANCE_STATUSES.map((s) => ({ value: s, label: t(`st_${s}`) }))} />
        {text('note', t('note'), true)}
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <button className="btn btn-primary" type="submit" data-testid="ev-save">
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
