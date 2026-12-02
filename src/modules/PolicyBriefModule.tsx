import { useMemo } from 'react';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/ui';
import { buildPolicyBrief } from '../domain/policyBrief';
import { formatApa } from '../domain/apa';

export default function PolicyBriefModule() {
  const { t, data, results, frontier } = useApp();
  const brief = useMemo(() => buildPolicyBrief(data, results, frontier, new Date()), [data, results, frontier]);
  const refs = brief.referenceIds.map((id) => data.evidence.find((e) => e.id === id)!).filter(Boolean);
  return (
    <div className="space-y-4">
      <div className="no-print">
      <PageHeader
        title={t('nav_brief')}
        subtitle={t('br_help')}
        actions={
          <button className="btn btn-primary" onClick={() => window.print()} data-testid="print-brief">
            🖨 {t('br_print')}
          </button>
        }
      />
      </div>
      <article lang="th" className="print-area card mx-auto max-w-[210mm] space-y-2.5 bg-white p-6 text-[13px] leading-snug text-neutral-900 sm:p-8" data-testid="policy-brief">
        <header className="border-b-2 border-teal-700 pb-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">สรุปเชิงนโยบาย (Policy Brief) · Thailand NCDs Intelligence Dashboard</div>
          <h2 className="mt-1 text-lg font-bold leading-tight">{brief.title}</h2>
          <div className="mt-1 text-[11px] text-neutral-600">
            {brief.date} · ผู้ช่วยศาสตราจารย์ ดร.เกษม ชูรัตน์
          </div>
        </header>
        <p className="rounded border border-violet-400 bg-violet-50 px-2 py-1 text-[11px] font-medium text-violet-900">◇ {brief.governance}</p>
        <section>
          <h3 className="font-bold text-teal-800">ประเด็นปัญหา</h3>
          <p>{brief.issue}</p>
          {brief.context.length > 0 && (
            <ul className="mt-1 list-inside list-disc text-[12px]">
              {brief.context.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h3 className="font-bold text-teal-800">ผลการวิเคราะห์หลัก (ผลการจำลอง)</h3>
          <ul className="list-inside list-disc">
            {brief.findings.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="font-bold text-teal-800">เปรียบเทียบทางเลือก</h3>
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-teal-50">
                <th className="border border-neutral-300 px-1.5 py-0.5 text-left">ทางเลือก</th>
                <th className="border border-neutral-300 px-1.5 py-0.5 text-right">ต้นทุนรวม</th>
                <th className="border border-neutral-300 px-1.5 py-0.5 text-right">DALY</th>
                <th className="border border-neutral-300 px-1.5 py-0.5 text-right">บาท/DALY</th>
                <th className="border border-neutral-300 px-1.5 py-0.5 text-left">ข้อสรุป</th>
              </tr>
            </thead>
            <tbody>
              {brief.options.map((o) => (
                <tr key={o.name}>
                  <td className="border border-neutral-300 px-1.5 py-0.5">{o.name}</td>
                  <td className="border border-neutral-300 px-1.5 py-0.5 text-right tabular-nums">{o.cost}</td>
                  <td className="border border-neutral-300 px-1.5 py-0.5 text-right tabular-nums">{o.dalys}</td>
                  <td className="border border-neutral-300 px-1.5 py-0.5 text-right tabular-nums">{o.cpd}</td>
                  <td className="border border-neutral-300 px-1.5 py-0.5">{o.verdict}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section>
          <h3 className="font-bold text-teal-800">ข้อเสนอแนะเชิงนโยบาย</h3>
          <ol className="list-inside list-decimal">
            {brief.recommendations.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ol>
        </section>
        <section>
          <h3 className="font-bold text-teal-800">ข้อจำกัดและช่องว่างหลักฐาน</h3>
          <ul className="list-inside list-disc text-[12px]">
            {brief.limitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="font-bold text-teal-800">เอกสารอ้างอิง (APA 7 — รอการตรวจสอบ)</h3>
          <ol className="list-inside list-decimal text-[10.5px] leading-tight">
            {refs.map((e) => (
              <li key={e.id}>{formatApa(e).text}</li>
            ))}
          </ol>
        </section>
      </article>
    </div>
  );
}
