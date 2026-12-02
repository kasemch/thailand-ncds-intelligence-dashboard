import type { IndicatorMeta, IndicatorRecord } from './types';
import type { FrontierRow, InterventionResult } from './calculations';
import type { TornadoBar } from './sensitivity';
import { linearFit, median, rankDescending } from './stats';
import { fmtNum, fmtPct, fmtTHB, type Lang } from '../lib/format';

export interface Insight {
  id: string;
  level: 'info' | 'positive' | 'warning' | 'caution';
  th: string;
  en: string;
}

const bi = (lang: Lang, i: Insight) => (lang === 'th' ? i.th : i.en);
export const insightText = bi;

/** Latest year where the focus country and at least 3 comparators have values. */
export function latestComparableYear(records: IndicatorRecord[], indicator: string, focus = 'THA'): number | null {
  const years = [...new Set(records.filter((r) => r.indicatorCode === indicator && r.value !== null).map((r) => r.year))].sort((a, b) => b - a);
  for (const y of years) {
    const rs = records.filter((r) => r.indicatorCode === indicator && r.year === y && r.value !== null);
    if (rs.some((r) => r.countryIso3 === focus) && new Set(rs.map((r) => r.countryIso3)).size >= 4) return y;
  }
  return null;
}

/** De-duplicates by country (first occurrence wins) for one indicator-year cross-section. */
export function crossSection(records: IndicatorRecord[], indicator: string, year: number): IndicatorRecord[] {
  const seen = new Set<string>();
  return records.filter((r) => {
    if (r.indicatorCode !== indicator || r.year !== year || r.value === null || seen.has(r.countryIso3)) return false;
    seen.add(r.countryIso3);
    return true;
  });
}

export function syntheticCaveat(records: IndicatorRecord[]): Insight | null {
  const synthetic = records.filter((r) => r.status === 'SYNTHETIC').length;
  if (!synthetic) return null;
  const share = synthetic / records.length;
  return {
    id: 'synthetic-caveat',
    level: 'caution',
    th: `ข้อควรระวัง: ข้อมูล ${fmtPct(share, 'th', 0)} ในมุมมองนี้เป็นข้อมูลสังเคราะห์ (SYNTHETIC) ใช้เพื่อสาธิตระบบเท่านั้น ห้ามนำไปอ้างอิงเป็นหลักฐานเชิงประจักษ์`,
    en: `Caution: ${fmtPct(share, 'en', 0)} of the values in this view are SYNTHETIC, for software demonstration only. Do not cite them as empirical evidence.`,
  };
}

export function interpretComparison(records: IndicatorRecord[], meta: IndicatorMeta, focus = 'THA'): Insight[] {
  const year = latestComparableYear(records, meta.code, focus);
  if (year === null)
    return [{ id: 'cmp-none', level: 'warning', th: `ไม่มีข้อมูลเพียงพอสำหรับเปรียบเทียบ ${meta.nameTh}`, en: `Insufficient data to compare ${meta.nameEn}.` }];
  const cs = crossSection(records, meta.code, year);
  const values = cs.map((r) => r.value as number);
  const focusVal = cs.find((r) => r.countryIso3 === focus)!.value as number;
  const med = median(values) as number;
  const rank = rankDescending(values, focusVal);
  const above = focusVal > med;
  const unfavourable = meta.higherIsWorse ? above : !above;
  const out: Insight[] = [
    {
      id: 'cmp-rank',
      level: focusVal === med ? 'info' : unfavourable ? 'warning' : 'positive',
      th: `ปี ${year}: ไทยมีค่า ${fmtNum(focusVal, 'th', 1)} ${meta.unit} ${focusVal === med ? 'เท่ากับ' : above ? 'สูงกว่า' : 'ต่ำกว่า'}ค่ามัธยฐานอาเซียน (${fmtNum(med, 'th', 1)}) อยู่ลำดับที่ ${rank} จาก ${values.length} ประเทศ (เรียงจากค่าสูงไปต่ำ)`,
      en: `${year}: Thailand's value ${fmtNum(focusVal, 'en', 1)} ${meta.unit} is ${focusVal === med ? 'equal to' : above ? 'above' : 'below'} the ASEAN median (${fmtNum(med, 'en', 1)}), ranking ${rank} of ${values.length} (highest = 1).`,
    },
  ];
  return out;
}

export function interpretTrend(records: IndicatorRecord[], meta: IndicatorMeta, country = 'THA'): Insight[] {
  const pts = records
    .filter((r) => r.indicatorCode === meta.code && r.countryIso3 === country && r.value !== null)
    .map((r) => ({ x: r.year, y: r.value as number }));
  const fit = linearFit(pts);
  if (!fit || pts.length < 3)
    return [{ id: 'trend-none', level: 'warning', th: 'จุดข้อมูลไม่พอสำหรับวิเคราะห์แนวโน้ม (ต้องการอย่างน้อย 3 ปี)', en: 'Too few data points for trend analysis (need ≥ 3 years).' }];
  const flat = Math.abs(fit.slope) < 1e-9;
  const rising = fit.slope > 0;
  const improving = meta.higherIsWorse ? !rising : rising;
  const strength = fit.r2 >= 0.7 ? { th: 'ชัดเจน', en: 'strong' } : fit.r2 >= 0.3 ? { th: 'ปานกลาง', en: 'moderate' } : { th: 'อ่อน', en: 'weak' };
  const yrs = pts.map((p) => p.x);
  return [
    {
      id: 'trend',
      level: flat ? 'info' : improving ? 'positive' : 'warning',
      th: `แนวโน้มเชิงเส้น (OLS) ช่วงปี ${Math.min(...yrs)}–${Math.max(...yrs)}: ${flat ? 'คงที่' : rising ? 'เพิ่มขึ้น' : 'ลดลง'} ${fmtNum(Math.abs(fit.slope), 'th', 2)} ${meta.unit}/ปี (R² = ${fmtNum(fit.r2, 'th', 2)}, ความสัมพันธ์${strength.th}) ซึ่ง${improving ? 'เป็นทิศทางที่ดีขึ้น' : 'เป็นทิศทางที่ควรเฝ้าระวัง'}`,
      en: `Linear (OLS) trend ${Math.min(...yrs)}–${Math.max(...yrs)}: ${flat ? 'flat' : rising ? 'rising' : 'falling'} by ${fmtNum(Math.abs(fit.slope), 'en', 2)} ${meta.unit}/year (R² = ${fmtNum(fit.r2, 'en', 2)}, ${strength.en} fit) — ${improving ? 'a favourable direction' : 'a direction warranting monitoring'}.`,
    },
  ];
}

export function interpretScenario(results: InterventionResult[], frontier: FrontierRow[], wtp: number, budget: number): Insight[] {
  const out: Insight[] = [];
  const valid = results.filter((r) => r.costPerDaly !== null);
  if (!valid.length) return [{ id: 'scn-none', level: 'warning', th: 'ไม่มีทางเลือกใดให้ผลลัพธ์ด้านสุขภาพภายใต้งบประมาณนี้', en: 'No option produces health gains under this budget.' }];
  const best = [...valid].sort((a, b) => (a.costPerDaly as number) - (b.costPerDaly as number))[0];
  out.push({
    id: 'scn-best',
    level: 'info',
    th: `ภายใต้งบประมาณเท่ากัน ${fmtTHB(budget, 'th')} ทางเลือก "${best.nameTh}" มีต้นทุนต่อ DALY ที่ป้องกันได้ต่ำที่สุด (${fmtTHB(best.costPerDaly, 'th')}) และป้องกันได้ ${fmtNum(best.dalysAverted, 'th', 1)} DALY`,
    en: `Under an equal budget of ${fmtTHB(budget, 'en')}, "${best.nameEn}" has the lowest cost per DALY averted (${fmtTHB(best.costPerDaly, 'en')}), averting ${fmtNum(best.dalysAverted, 'en', 1)} DALYs.`,
  });
  const ce = valid.filter((r) => (r.costPerDaly as number) <= wtp);
  out.push({
    id: 'scn-ce',
    level: ce.length ? 'positive' : 'warning',
    th: `${ce.length} จาก ${results.length} ทางเลือกมีต้นทุนต่อ DALY ไม่เกินเกณฑ์ความเต็มใจจ่าย ${fmtTHB(wtp, 'th')} (เทียบกับสถานะเดิม)`,
    en: `${ce.length} of ${results.length} options have a cost per DALY at or below the WTP threshold of ${fmtTHB(wtp, 'en')} (versus status quo).`,
  });
  const dominated = frontier.filter((f) => f.status === 'dominated' || f.status === 'extendedly-dominated');
  if (dominated.length) {
    const names = dominated.map((d) => results.find((r) => r.id === d.id)).filter(Boolean) as InterventionResult[];
    out.push({
      id: 'scn-dominated',
      level: 'info',
      th: `ทางเลือกที่ถูกครอบงำ (dominated/extended dominance) เมื่อพิจารณาต้นทุนรวมและ DALY: ${names.map((n) => n.nameTh).join(', ')}`,
      en: `Dominated options (strong or extended dominance) on total cost vs DALYs: ${names.map((n) => n.nameEn).join(', ')}.`,
    });
  }
  const capped = results.filter((r) => r.capacityConstrained);
  if (capped.length)
    out.push({
      id: 'scn-capacity',
      level: 'warning',
      th: `ทางเลือกที่ติดข้อจำกัดด้านศักยภาพ (ใช้งบไม่หมด): ${capped.map((c) => `${c.nameTh} (ใช้งบ ${fmtPct(c.budgetUtilization, 'th')})`).join(', ')} — ควรพิจารณาจัดสรรงบส่วนเหลือในหลักการบริหารการเงินการคลังภาครัฐ`,
      en: `Capacity-constrained options (budget not fully used): ${capped.map((c) => `${c.nameEn} (${fmtPct(c.budgetUtilization, 'en')} utilised)`).join(', ')} — consider reallocating unspent funds consistent with PFM principles.`,
    });
  out.push({
    id: 'scn-model-caveat',
    level: 'caution',
    th: 'ผลลัพธ์นี้มาจากแบบจำลองที่ใช้พารามิเตอร์สังเคราะห์/ข้อสมมติ จึงเป็นผลการจำลอง ไม่ใช่หลักฐานเชิงประจักษ์',
    en: 'These are simulated outputs from a model using synthetic/assumed parameters, not empirical findings.',
  });
  return out;
}

export function interpretTornado(bars: TornadoBar[], lang: Lang = 'en'): Insight[] {
  if (!bars.length) return [];
  const top = bars[0];
  const flips = bars.filter((b) => b.crossesZero);
  void lang;
  return [
    {
      id: 'sa-top',
      level: 'info',
      th: `พารามิเตอร์ที่มีอิทธิพลสูงสุดต่อผลลัพธ์คือ "${top.label}" (ช่วงผลต่าง ${fmtNum(top.swing, 'th', 0)})`,
      en: `The most influential parameter is "${top.label}" (swing ${fmtNum(top.swing, 'en', 0)}).`,
    },
    flips.length
      ? {
          id: 'sa-flip',
          level: 'warning',
          th: `ข้อสรุปไม่คงทน: ประโยชน์สุทธิเชิงเงิน (NMB) เปลี่ยนเครื่องหมายภายในช่วงความไม่แน่นอนของ ${flips.map((f) => `"${f.label}"`).join(', ')} ควรใช้การวิเคราะห์จุดเปลี่ยน (threshold) ประกอบ`,
          en: `Decision is not robust: NMB changes sign within the uncertainty range of ${flips.map((f) => `"${f.label}"`).join(', ')}. Use threshold analysis.`,
        }
      : {
          id: 'sa-robust',
          level: 'positive',
          th: 'ข้อสรุปคงทนต่อการเปลี่ยนแปลงพารามิเตอร์ทีละตัวภายในช่วงที่กำหนดในทะเบียนข้อสมมติ',
          en: 'The conclusion is robust to one-way variation across all ranges in the Assumption Register.',
        },
  ];
}
