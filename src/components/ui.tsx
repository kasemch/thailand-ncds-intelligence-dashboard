import { useEffect, useState, type ReactNode } from 'react';
import type { GovernanceStatus } from '../domain/types';
import { useApp } from '../state/AppContext';
import { insightText, type Insight } from '../domain/interpretation';

const STATUS_STYLE: Record<GovernanceStatus, string> = {
  VERIFIED: 'bg-emerald-500/15 text-emerald-700 border-emerald-600/40 dark:text-emerald-300',
  SYNTHETIC: 'bg-violet-500/15 text-violet-700 border-violet-600/40',
  ASSUMPTION: 'bg-sky-500/15 text-sky-700 border-sky-600/40',
  EVIDENCE_GAP: 'bg-red-500/15 text-red-700 border-red-600/40',
  PENDING_VERIFICATION: 'bg-amber-500/15 text-amber-800 border-amber-600/40',
};
const STATUS_ICON: Record<GovernanceStatus, string> = {
  VERIFIED: '✓',
  SYNTHETIC: '◇',
  ASSUMPTION: '≈',
  EVIDENCE_GAP: '!',
  PENDING_VERIFICATION: '?',
};

export function StatusBadge({ status, compact = false }: { status: GovernanceStatus; compact?: boolean }) {
  const { t } = useApp();
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[status]}`}
      title={t(`gov_${status}`)}
      data-status={status}
    >
      <span aria-hidden>{STATUS_ICON[status]}</span>
      {compact ? status.replace('_', ' ') : t(`st_${status}`)}
    </span>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-subtle">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, actions, className = '', testId }: { title?: ReactNode; children: ReactNode; actions?: ReactNode; className?: string; testId?: string }) {
  return (
    <section className={`card ${className}`} data-testid={testId}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-base font-semibold">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, hint, testId }: { label: string; value: ReactNode; hint?: ReactNode; testId?: string }) {
  return (
    <div className="card" data-testid={testId}>
      <div className="text-xs font-medium text-subtle">{label}</div>
      <div className="num mt-1 text-left text-2xl font-bold">{value}</div>
      {hint && <div className="mt-1 text-xs text-subtle">{hint}</div>}
    </div>
  );
}

const LEVEL_STYLE: Record<Insight['level'], string> = {
  info: 'border-sky-500/40 bg-sky-500/5',
  positive: 'border-emerald-500/40 bg-emerald-500/5',
  warning: 'border-amber-500/50 bg-amber-500/5',
  caution: 'border-violet-500/50 bg-violet-500/5',
};
const LEVEL_ICON: Record<Insight['level'], string> = { info: 'ℹ', positive: '▲', warning: '⚠', caution: '◇' };

export function Insights({ items }: { items: Insight[] }) {
  const { lang, t } = useApp();
  if (!items.length) return null;
  return (
    <div className="space-y-2" data-testid="insights">
      <div className="text-xs font-semibold uppercase tracking-wide text-subtle">{t('interpretation')}</div>
      {items.map((i) => (
        <p key={i.id} className={`rounded-lg border-l-4 px-3 py-2 text-sm ${LEVEL_STYLE[i.level]}`}>
          <span aria-hidden className="mr-1.5">{LEVEL_ICON[i.level]}</span>
          {insightText(lang, i)}
        </p>
      ))}
    </div>
  );
}

/** Number input that commits on blur/Enter and validates bounds before dispatching. */
export function NumberField({
  label,
  value,
  onCommit,
  min,
  max,
  step = 'any',
  integer = false,
  testId,
}: {
  label: string;
  value: number;
  onCommit: (v: number) => void;
  min?: number;
  max?: number;
  step?: number | 'any';
  integer?: boolean;
  testId?: string;
}) {
  const [text, setText] = useState(String(value));
  const [err, setErr] = useState('');
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const v = Number(text);
    if (text.trim() === '' || !Number.isFinite(v)) return setErr('NaN');
    if (integer && !Number.isInteger(v)) return setErr('int');
    if (min !== undefined && v < min) return setErr(`≥ ${min}`);
    if (max !== undefined && v > max) return setErr(`≤ ${max}`);
    setErr('');
    if (v !== value) onCommit(v);
  };
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className={`input num ${err ? 'border-red-500' : ''}`}
        inputMode="decimal"
        type="number"
        step={step}
        min={min}
        max={max}
        value={text}
        data-testid={testId}
        aria-invalid={!!err}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && commit()}
      />
      {err && <span className="text-xs text-red-600">{err}</span>}
    </label>
  );
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  testId,
}: {
  label?: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  testId?: string;
}) {
  const sel = (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value as T)} data-testid={testId} aria-label={label}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
  return label ? (
    <label className="block">
      <span className="label">{label}</span>
      {sel}
    </label>
  ) : (
    sel
  );
}

export function SyntheticBanner({ show }: { show: boolean }) {
  const { t } = useApp();
  if (!show) return null;
  return (
    <div role="note" className="mb-3 rounded-lg border border-violet-500/50 bg-violet-500/10 px-3 py-2 text-sm font-medium text-violet-800 dark:text-violet-200" data-testid="synthetic-banner">
      ◇ {t('syntheticBanner')}
    </div>
  );
}

export function TableWrap({ children, maxH = 'max-h-[28rem]' }: { children: ReactNode; maxH?: string }) {
  return <div className={`overflow-auto rounded-lg border border-line ${maxH}`}>{children}</div>;
}
