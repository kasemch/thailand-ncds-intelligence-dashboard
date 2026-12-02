import type { AppData } from './types';
import type { FrontierRow, InterventionResult } from './calculations';
import { crossSection, latestComparableYear } from './interpretation';
import { median } from './stats';
import { fmtNum, fmtPct, fmtTHB } from '../lib/format';

export interface PolicyBrief {
  title: string;
  date: string;
  issue: string;
  context: string[];
  findings: string[];
  options: { name: string; cost: string; dalys: string; cpd: string; verdict: string }[];
  recommendations: string[];
  limitations: string[];
  governance: string;
  referenceIds: string[];
}

/**
 * Builds the one-page Thai policy brief from current data. Language is cautious and conditional
 * because outputs are simulations; every statement is derived from computed values (no free-text claims).
 */
export function buildPolicyBrief(data: AppData, results: InterventionResult[], frontier: FrontierRow[], today: Date): PolicyBrief {
  const s = data.scenario;
  const statusCounts = data.records.reduce<Record<string, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  const syntheticShare = data.records.length ? (statusCounts.SYNTHETIC ?? 0) / data.records.length : 0;
  const ctxIndicators = ['SH.DYN.NCOM.ZS', 'SH.STA.DIAB.ZS', 'NCD_PAA'];
  const context: string[] = [];
  for (const code of ctxIndicators) {
    const meta = data.indicators.find((i) => i.code === code);
    if (!meta) continue;
    const y = latestComparableYear(data.records, code);
    if (y === null) continue;
    const cs = crossSection(data.records, code, y);
    const tha = cs.find((r) => r.countryIso3 === 'THA');
    if (!tha) continue;
    const med = median(cs.map((r) => r.value as number));
    const tag = tha.status === 'VERIFIED' ? '' : ` [${tha.status === 'SYNTHETIC' ? 'ข้อมูลสังเคราะห์' : 'รอการตรวจสอบ'}]`;
    context.push(`${meta.nameTh}: ไทย ${fmtNum(tha.value, 'th', 1)} เทียบมัธยฐานอาเซียน ${fmtNum(med, 'th', 1)} (ปี ${y})${tag}`);
  }

  const ranked = [...results].filter((r) => r.costPerDaly !== null).sort((a, b) => (a.costPerDaly as number) - (b.costPerDaly as number));
  const best = ranked[0];
  const ceCount = ranked.filter((r) => (r.costPerDaly as number) <= s.wtpPerDaly).length;
  const findings: string[] = [];
  if (best) {
    findings.push(
      `ภายใต้งบประมาณเท่ากัน ${fmtTHB(s.budget, 'th')} ต่อทางเลือก "${best.nameTh}" มีต้นทุนต่อ DALY ที่ป้องกันได้ต่ำสุด (${fmtTHB(best.costPerDaly, 'th')}) และต้นทุนต่อผู้บรรลุเป้าหมายกิจกรรมทางกาย ${fmtTHB(best.costPerAchiever, 'th')}`,
    );
  }
  findings.push(`${ceCount} จาก ${results.length} ทางเลือกมีต้นทุนต่อ DALY ไม่เกินเกณฑ์ความเต็มใจจ่าย ${fmtTHB(s.wtpPerDaly, 'th')}`);
  const capped = results.filter((r) => r.capacityConstrained);
  if (capped.length)
    findings.push(`ทางเลือกที่ติดข้อจำกัดศักยภาพการให้บริการ: ${capped.map((c) => `${c.nameTh} (ใช้งบ ${fmtPct(c.budgetUtilization, 'th')})`).join(', ')} — มีงบคงเหลือที่ควรวางแผนจัดสรรใหม่`);
  const dominated = frontier.filter((f) => f.status === 'dominated' || f.status === 'extendedly-dominated');
  if (dominated.length)
    findings.push(`ทางเลือกที่ถูกครอบงำเชิงต้นทุนประสิทธิผล: ${dominated.map((d) => results.find((r) => r.id === d.id)?.nameTh).join(', ')}`);

  const verdict = (r: InterventionResult) =>
    r.costPerDaly === null ? 'ไม่มีผลลัพธ์' : (r.costPerDaly as number) <= s.wtpPerDaly ? 'คุ้มค่า (ภายใต้ข้อสมมติ)' : 'ไม่คุ้มค่าที่เกณฑ์ปัจจุบัน';

  const recommendations = [
    best
      ? `พิจารณา "${best.nameTh}" เป็นทางเลือกลำดับแรกสำหรับการทดลองนำร่อง โดยมีเงื่อนไขว่าต้องยืนยันพารามิเตอร์ด้วยข้อมูลจริงของประเทศไทยก่อนตัดสินใจจัดสรรงบประมาณ`
      : 'ยังไม่สามารถเสนอทางเลือกได้จนกว่าจะมีข้อมูลประสิทธิผล',
    'จัดทำการเก็บข้อมูลต้นทุนและประสิทธิผลจริง (micro-costing และการติดตามผล) เพื่อปิดช่องว่างหลักฐานที่ระบุในทะเบียนหลักฐาน',
    'ใช้หลักการบริหารการเงินการคลังภาครัฐ: ผูกงบประมาณกับผลผลิต/ผลลัพธ์ที่วัดได้ (ผู้บรรลุเป้าหมายกิจกรรมทางกาย) และติดตามอัตราการใช้งบประมาณรายไตรมาส',
    'ทบทวนการตัดสินใจเมื่อผลการวิเคราะห์ความไวแสดงว่าข้อสรุปไม่คงทน',
  ];

  const limitations = [
    `ข้อมูลตัวชี้วัด ${fmtPct(syntheticShare, 'th', 0)} เป็นข้อมูลสังเคราะห์ ผลลัพธ์ทั้งหมดเป็นผลการจำลอง ไม่ใช่หลักฐานเชิงประจักษ์`,
    `ช่องว่างหลักฐาน ${data.evidence.filter((e) => e.status === 'EVIDENCE_GAP').length} รายการ และเอกสารอ้างอิงที่รอการตรวจสอบ ${data.evidence.filter((e) => e.status === 'PENDING_VERIFICATION').length} รายการ`,
    'แบบจำลองไม่รวมผลกระทบระยะยาวหลังจบโครงการ ต้นทุนที่ประหยัดได้จากการรักษา และความเหลื่อมล้ำระหว่างกลุ่มประชากร',
  ];

  const referenceIds = [...new Set(['ev-who-pa2020', 'ev-who-gappa', 'ev-drummond2015', 'ev-sullivan2014', 'ev-pefa', 'ev-wb-wdi'])].filter((id) => data.evidence.some((e) => e.id === id));

  return {
    title: 'ทางเลือกเชิงนโยบายการส่งเสริมกิจกรรมทางกายเพื่อลดโรคไม่ติดต่อเรื้อรังในประเทศไทย: การเปรียบเทียบภายใต้งบประมาณเท่ากัน',
    date: today.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' }),
    issue:
      'โรคไม่ติดต่อเรื้อรัง (NCDs) เป็นภาระสำคัญของระบบสุขภาพ การมีกิจกรรมทางกายไม่เพียงพอเป็นปัจจัยเสี่ยงที่ปรับเปลี่ยนได้ ผู้กำหนดนโยบายต้องเลือกทางเลือกที่ให้ผลลัพธ์สุขภาพสูงสุดภายใต้งบประมาณจำกัด',
    context,
    findings,
    options: results.map((r) => ({ name: r.nameTh, cost: fmtTHB(r.totalCost, 'th'), dalys: fmtNum(r.dalysAverted, 'th', 1), cpd: fmtTHB(r.costPerDaly, 'th'), verdict: verdict(r) })),
    recommendations,
    limitations,
    governance:
      syntheticShare > 0
        ? 'สถานะข้อมูล: เอกสารฉบับนี้สร้างจากข้อมูลสังเคราะห์และข้อสมมติ เพื่อสาธิตกระบวนการวิเคราะห์เท่านั้น ห้ามนำตัวเลขไปอ้างอิงเป็นข้อเท็จจริง'
        : 'สถานะข้อมูล: โปรดตรวจสอบสถานะของข้อมูลแต่ละรายการในทะเบียนข้อมูลและทะเบียนหลักฐานก่อนเผยแพร่',
    referenceIds,
  };
}
