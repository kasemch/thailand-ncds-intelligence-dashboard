import type { AppData, Assumption, Country, Evidence, IndicatorMeta, IndicatorRecord, Scenario } from '../domain/types';
import syntheticRecords from './synthetic-indicators.json';

/**
 * Demonstration content. Governance labels are deliberate:
 * - indicator time series: SYNTHETIC (seeded generator, scripts/generate-synthetic.mjs)
 * - intervention parameters: SYNTHETIC or ASSUMPTION (no Thai empirical estimate loaded)
 * - bibliographic references: PENDING_VERIFICATION (entered from author knowledge, not yet checked against the publisher record)
 * - known unknowns: EVIDENCE_GAP
 * No value in this file is VERIFIED.
 */

export const DEMO_TIMESTAMP = '2026-12-01T00:00:00.000Z';

export const COUNTRIES: Country[] = [
  { iso3: 'THA', nameEn: 'Thailand', nameTh: 'ไทย', asean: true },
  { iso3: 'MYS', nameEn: 'Malaysia', nameTh: 'มาเลเซีย', asean: true },
  { iso3: 'SGP', nameEn: 'Singapore', nameTh: 'สิงคโปร์', asean: true },
  { iso3: 'IDN', nameEn: 'Indonesia', nameTh: 'อินโดนีเซีย', asean: true },
  { iso3: 'PHL', nameEn: 'Philippines', nameTh: 'ฟิลิปปินส์', asean: true },
  { iso3: 'VNM', nameEn: 'Viet Nam', nameTh: 'เวียดนาม', asean: true },
  { iso3: 'KHM', nameEn: 'Cambodia', nameTh: 'กัมพูชา', asean: true },
  { iso3: 'LAO', nameEn: 'Lao PDR', nameTh: 'สปป.ลาว', asean: true },
  { iso3: 'MMR', nameEn: 'Myanmar', nameTh: 'เมียนมา', asean: true },
  { iso3: 'BRN', nameEn: 'Brunei Darussalam', nameTh: 'บรูไนดารุสซาลาม', asean: true },
  { iso3: 'TLS', nameEn: 'Timor-Leste', nameTh: 'ติมอร์-เลสเต', asean: true },
];

export const INDICATORS: IndicatorMeta[] = [
  {
    code: 'SH.DYN.NCOM.ZS',
    nameEn: 'Mortality from CVD, cancer, diabetes or CRD between exact ages 30 and 70 (%)',
    nameTh: 'อัตราตายจากโรคหัวใจและหลอดเลือด มะเร็ง เบาหวาน หรือโรคทางเดินหายใจเรื้อรัง ช่วงอายุ 30–70 ปี (%)',
    unit: '%',
    higherIsWorse: true,
    sourceUrl: 'https://data.worldbank.org/indicator/SH.DYN.NCOM.ZS',
  },
  {
    code: 'SH.DTH.NCOM.ZS',
    nameEn: 'Cause of death, by non-communicable diseases (% of total)',
    nameTh: 'สาเหตุการตายจากโรคไม่ติดต่อ (% ของการตายทั้งหมด)',
    unit: '%',
    higherIsWorse: true,
    sourceUrl: 'https://data.worldbank.org/indicator/SH.DTH.NCOM.ZS',
  },
  {
    code: 'SH.STA.DIAB.ZS',
    nameEn: 'Diabetes prevalence (% of population ages 20 to 79)',
    nameTh: 'ความชุกโรคเบาหวาน (% ของประชากรอายุ 20–79 ปี)',
    unit: '%',
    higherIsWorse: true,
    sourceUrl: 'https://data.worldbank.org/indicator/SH.STA.DIAB.ZS',
  },
  {
    code: 'SH.XPD.CHEX.GD.ZS',
    nameEn: 'Current health expenditure (% of GDP)',
    nameTh: 'รายจ่ายสุขภาพปัจจุบัน (% ของ GDP)',
    unit: '%',
    higherIsWorse: false,
    sourceUrl: 'https://data.worldbank.org/indicator/SH.XPD.CHEX.GD.ZS',
  },
  {
    code: 'SH.XPD.CHEX.PC.CD',
    nameEn: 'Current health expenditure per capita (current US$)',
    nameTh: 'รายจ่ายสุขภาพปัจจุบันต่อหัว (ดอลลาร์สหรัฐ ราคาปัจจุบัน)',
    unit: 'US$',
    higherIsWorse: false,
    sourceUrl: 'https://data.worldbank.org/indicator/SH.XPD.CHEX.PC.CD',
  },
  {
    code: 'NCD_PAA',
    nameEn: 'Prevalence of insufficient physical activity among adults (%) [WHO GHO]',
    nameTh: 'ความชุกของการมีกิจกรรมทางกายไม่เพียงพอในผู้ใหญ่ (%) [WHO GHO]',
    unit: '%',
    higherIsWorse: true,
    sourceUrl: 'https://www.who.int/data/gho',
  },
];

export const DEMO_RECORDS = syntheticRecords as IndicatorRecord[];

export const DEMO_SCENARIO: Scenario = {
  id: 'scn-pa-equal-budget',
  name: 'Physical activity promotion — equal-budget comparison (synthetic)',
  description:
    'Compares four physical-activity promotion options under the same THB budget envelope. All intervention parameters are synthetic or assumptions for demonstration only.',
  budget: 30_000_000,
  horizonYears: 5,
  discountRate: 0.03,
  costGrowth: 0.02,
  wtpPerDaly: 160_000,
  updatedAt: DEMO_TIMESTAMP,
  interventions: [
    {
      id: 'community',
      nameEn: 'Community physical activity clubs',
      nameTh: 'ชมรมกิจกรรมทางกายในชุมชน',
      fixedCost: 2_000_000,
      costPerParticipant: 1_200,
      eligiblePopulation: 400_000,
      maxUptake: 0.15,
      achievementRate: 0.45,
      baselineRate: 0.25,
      dalyPerAchiever: 0.05,
      status: 'SYNTHETIC',
      note: '',
    },
    {
      id: 'workplace',
      nameEn: 'Workplace active-living programme',
      nameTh: 'โปรแกรมส่งเสริมกิจกรรมทางกายในสถานที่ทำงาน',
      fixedCost: 3_500_000,
      costPerParticipant: 900,
      eligiblePopulation: 250_000,
      maxUptake: 0.25,
      achievementRate: 0.4,
      baselineRate: 0.22,
      dalyPerAchiever: 0.045,
      status: 'SYNTHETIC',
      note: '',
    },
    {
      id: 'mhealth',
      nameEn: 'mHealth step-count app with incentives',
      nameTh: 'แอปพลิเคชันนับก้าวพร้อมแรงจูงใจ (mHealth)',
      fixedCost: 8_000_000,
      costPerParticipant: 350,
      eligiblePopulation: 1_000_000,
      maxUptake: 0.1,
      achievementRate: 0.3,
      baselineRate: 0.2,
      dalyPerAchiever: 0.03,
      status: 'SYNTHETIC',
      note: '',
    },
    {
      id: 'primarycare',
      nameEn: 'Physical activity prescription in primary care',
      nameTh: 'การสั่งจ่ายกิจกรรมทางกายในหน่วยบริการปฐมภูมิ',
      fixedCost: 1_500_000,
      costPerParticipant: 600,
      eligiblePopulation: 200_000,
      maxUptake: 0.2,
      achievementRate: 0.32,
      baselineRate: 0.2,
      dalyPerAchiever: 0.05,
      status: 'SYNTHETIC',
      note: 'Capacity-constrained in the base case (demonstrates unspent budget).',
    },
  ],
};

const A = (
  id: string,
  target: string,
  titleEn: string,
  titleTh: string,
  baseValue: number,
  low: number,
  high: number,
  justification: string,
  status: Assumption['status'],
  evidenceIds: string[] = [],
): Assumption => ({
  id,
  target,
  titleEn,
  titleTh,
  baseValue,
  low,
  high,
  justification,
  status,
  evidenceIds,
  owner: 'Analyst',
  updatedAt: DEMO_TIMESTAMP,
});

export const DEMO_ASSUMPTIONS: Assumption[] = [
  A('as-wtp', 'scenario.wtpPerDaly', 'Willingness-to-pay per DALY averted (THB)', 'เกณฑ์ความเต็มใจจ่ายต่อ DALY ที่ป้องกันได้ (บาท)', 160_000, 100_000, 300_000,
    'Thai HTA cost-effectiveness threshold per QALY used as a proxy for DALYs averted. The threshold figure and its applicability to DALYs must be confirmed with current national guidance.', 'PENDING_VERIFICATION', ['ev-hitap']),
  A('as-budget', 'scenario.budget', 'Equal budget envelope per option (THB)', 'กรอบงบประมาณเท่ากันต่อทางเลือก (บาท)', 30_000_000, 20_000_000, 40_000_000,
    'Illustrative envelope chosen for demonstration; not an actual appropriation.', 'ASSUMPTION', ['ev-pefa']),
  A('as-com-cpp', 'community.costPerParticipant', 'Community clubs: cost per participant (THB)', 'ชมรมชุมชน: ต้นทุนต่อผู้เข้าร่วม (บาท)', 1_200, 800, 1_800,
    'Synthetic unit cost; no Thai costing study loaded (see evidence gap).', 'SYNTHETIC', ['gap-unit-costs']),
  A('as-com-ach', 'community.achievementRate', 'Community clubs: share achieving PA target', 'ชมรมชุมชน: สัดส่วนผู้บรรลุเป้าหมายกิจกรรมทางกาย', 0.45, 0.3, 0.6,
    'Synthetic effect size; range reflects plausible programme variability for demonstration.', 'SYNTHETIC', ['gap-effects']),
  A('as-com-daly', 'community.dalyPerAchiever', 'Community clubs: DALYs averted per incremental achiever', 'ชมรมชุมชน: DALY ที่ป้องกันได้ต่อผู้บรรลุเป้าหมายส่วนเพิ่ม', 0.05, 0.02, 0.08,
    'Synthetic. No Thai-specific estimate of DALYs averted per person meeting PA guidelines was available.', 'EVIDENCE_GAP', ['gap-daly', 'ev-ding2016']),
  A('as-wrk-cpp', 'workplace.costPerParticipant', 'Workplace: cost per participant (THB)', 'สถานที่ทำงาน: ต้นทุนต่อผู้เข้าร่วม (บาท)', 900, 600, 1_400,
    'Synthetic unit cost.', 'SYNTHETIC', ['gap-unit-costs']),
  A('as-wrk-ach', 'workplace.achievementRate', 'Workplace: share achieving PA target', 'สถานที่ทำงาน: สัดส่วนผู้บรรลุเป้าหมาย', 0.4, 0.28, 0.52,
    'Synthetic effect size.', 'SYNTHETIC', ['gap-effects']),
  A('as-mh-cpp', 'mhealth.costPerParticipant', 'mHealth: cost per participant (THB)', 'mHealth: ต้นทุนต่อผู้เข้าร่วม (บาท)', 350, 200, 600,
    'Synthetic unit cost including incentives.', 'SYNTHETIC', ['gap-unit-costs']),
  A('as-mh-ach', 'mhealth.achievementRate', 'mHealth: share achieving PA target', 'mHealth: สัดส่วนผู้บรรลุเป้าหมาย', 0.3, 0.22, 0.4,
    'Synthetic effect size; digital interventions often show attrition, hence wide range.', 'SYNTHETIC', ['gap-effects', 'gap-maintenance']),
  A('as-mh-fix', 'mhealth.fixedCost', 'mHealth: platform fixed cost (THB)', 'mHealth: ต้นทุนคงที่ของแพลตฟอร์ม (บาท)', 8_000_000, 5_000_000, 12_000_000,
    'Synthetic platform development and maintenance cost.', 'ASSUMPTION', ['gap-unit-costs']),
  A('as-pc-ach', 'primarycare.achievementRate', 'Primary care: share achieving PA target', 'ปฐมภูมิ: สัดส่วนผู้บรรลุเป้าหมาย', 0.32, 0.24, 0.4,
    'Synthetic effect size.', 'SYNTHETIC', ['gap-effects']),
  A('as-pc-upt', 'primarycare.maxUptake', 'Primary care: maximum uptake', 'ปฐมภูมิ: อัตราการเข้าร่วมสูงสุด', 0.2, 0.1, 0.35,
    'Assumed service-capacity ceiling; binding in base case.', 'ASSUMPTION'),
  A('as-disc', 'scenario.discountRate', 'Annual discount rate for costs', 'อัตราคิดลดรายปีของต้นทุน', 0.03, 0, 0.06,
    'Common HTA convention of 3% per year; confirm against current Thai HTA guideline.', 'PENDING_VERIFICATION', ['ev-hitap', 'ev-drummond2015']),
];

const PENDING_NOTE =
  'Bibliographic details entered from author knowledge; confirm against the publisher record (DOI/URL) before marking VERIFIED.';

const E = (e: Omit<Evidence, 'volume' | 'issue' | 'pages' | 'edition' | 'doi' | 'url' | 'retrieved' | 'note' | 'container'> & Partial<Evidence>): Evidence => ({
  container: '',
  volume: '',
  issue: '',
  pages: '',
  edition: '',
  doi: '',
  url: '',
  retrieved: '',
  note: PENDING_NOTE,
  ...e,
});

export const DEMO_EVIDENCE: Evidence[] = [
  E({ id: 'ev-wb-wdi', authors: ['World Bank'], year: 'n.d.', title: 'World Development Indicators [Database]', kind: 'web', type: 'official_statistics', status: 'PENDING_VERIFICATION',
    url: 'https://databank.worldbank.org/source/world-development-indicators',
    note: 'Primary source for NCD mortality, diabetes prevalence and health expenditure indicators. Live values were NOT retrieved for this build (network access to api.worldbank.org unavailable); use scripts/fetch-worldbank.mjs.' }),
  E({ id: 'ev-who-gho', authors: ['World Health Organization'], year: 'n.d.', title: 'The Global Health Observatory', kind: 'web', type: 'official_statistics', status: 'PENDING_VERIFICATION',
    url: 'https://www.who.int/data/gho', note: 'Source for insufficient physical activity prevalence (NCD_PAA). Values not retrieved for this build.' }),
  E({ id: 'ev-who-pa2020', authors: ['World Health Organization'], year: 2020, title: 'WHO guidelines on physical activity and sedentary behaviour', container: 'World Health Organization',
    kind: 'report', type: 'guideline', status: 'PENDING_VERIFICATION', url: 'https://www.who.int/publications/i/item/9789240015128' }),
  E({ id: 'ev-who-gappa', authors: ['World Health Organization'], year: 2018, title: 'Global action plan on physical activity 2018–2030: More active people for a healthier world', container: 'World Health Organization',
    kind: 'report', type: 'guideline', status: 'PENDING_VERIFICATION', url: 'https://www.who.int/publications/i/item/9789241514187' }),
  E({ id: 'ev-guthold2018', authors: ['Guthold, R.', 'Stevens, G. A.', 'Riley, L. M.', 'Bull, F. C.'], year: 2018,
    title: 'Worldwide trends in insufficient physical activity from 2001 to 2016: A pooled analysis of 358 population-based surveys with 1·9 million participants',
    container: 'The Lancet Global Health', volume: '6', issue: '10', pages: 'e1077–e1086', doi: '10.1016/S2214-109X(18)30357-7',
    kind: 'journal', type: 'systematic_review', status: 'PENDING_VERIFICATION' }),
  E({ id: 'ev-ding2016', authors: ['Ding, D.', 'Lawson, K. D.', 'Kolbe-Alexander, T. L.', 'Finkelstein, E. A.', 'Katzmarzyk, P. T.', 'van Mechelen, W.', 'Pratt, M.'], year: 2016,
    title: 'The economic burden of physical inactivity: A global analysis of major non-communicable diseases',
    container: 'The Lancet', volume: '388', issue: '10051', pages: '1311–1324', doi: '10.1016/S0140-6736(16)30383-X',
    kind: 'journal', type: 'primary_study', status: 'PENDING_VERIFICATION' }),
  E({ id: 'ev-drummond2015', authors: ['Drummond, M. F.', 'Sculpher, M. J.', 'Claxton, K.', 'Stoddart, G. L.', 'Torrance, G. W.'], year: 2015,
    title: 'Methods for the economic evaluation of health care programmes', edition: '4th', container: 'Oxford University Press',
    kind: 'book', type: 'methods_reference', status: 'PENDING_VERIFICATION' }),
  E({ id: 'ev-sullivan2014', authors: ['Sullivan, S. D.', 'Mauskopf, J. A.', 'Augustovski, F.', 'Jaime Caro, J.', 'Lee, K. M.', 'Minchin, M.', 'Orlewska, E.', 'Penna, P.', 'Rodriguez Barrios, J.-M.', 'Shau, W.-Y.'], year: 2014,
    title: 'Budget impact analysis—principles of good practice: Report of the ISPOR 2012 Budget Impact Analysis Good Practice II Task Force',
    container: 'Value in Health', volume: '17', issue: '1', pages: '5–14', doi: '10.1016/j.jval.2013.08.2291',
    kind: 'journal', type: 'methods_reference', status: 'PENDING_VERIFICATION' }),
  E({ id: 'ev-briggs2012', authors: ['Briggs, A. H.', 'Weinstein, M. C.', 'Fenwick, E. A. L.', 'Karnon, J.', 'Sculpher, M. J.', 'Paltiel, A. D.'], year: 2012,
    title: 'Model parameter estimation and uncertainty analysis: A report of the ISPOR-SMDM Modeling Good Research Practices Task Force Working Group–6',
    container: 'Medical Decision Making', volume: '32', issue: '5', pages: '722–732', doi: '10.1177/0272989X12458348',
    kind: 'journal', type: 'methods_reference', status: 'PENDING_VERIFICATION' }),
  E({ id: 'ev-pefa', authors: ['PEFA Secretariat'], year: 2016, title: 'Framework for assessing public financial management', container: 'PEFA Secretariat',
    kind: 'report', type: 'methods_reference', status: 'PENDING_VERIFICATION', url: 'https://www.pefa.org/resources/pefa-2016-framework' }),
  E({ id: 'ev-hitap', authors: ['Health Intervention and Technology Assessment Program'], year: 'n.d.', title: 'Health Intervention and Technology Assessment Program (HITAP)',
    kind: 'web', type: 'guideline', status: 'PENDING_VERIFICATION', url: 'https://www.hitap.net/en/',
    note: 'Entry point to Thai HTA methodological guidance (discounting, threshold). Specific guideline document and threshold value to be confirmed.' }),
  E({ id: 'ev-synthetic', authors: ['Dashboard development team'], year: 2026, title: 'Synthetic demonstration indicator dataset (seed 20261201)',
    kind: 'report', type: 'grey_literature', status: 'SYNTHETIC', url: '', note: 'Generated by scripts/generate-synthetic.mjs. Not empirical evidence; for software demonstration only.' }),
  E({ id: 'gap-daly', authors: ['Evidence gap'], year: 'n.d.', title: 'Thailand-specific DALYs averted per person newly meeting physical-activity recommendations',
    kind: 'report', type: 'grey_literature', status: 'EVIDENCE_GAP', note: 'Required to replace synthetic dalyPerAchiever values.' }),
  E({ id: 'gap-unit-costs', authors: ['Evidence gap'], year: 'n.d.', title: 'Thai unit costs of community, workplace, mHealth and primary-care physical-activity programmes',
    kind: 'report', type: 'grey_literature', status: 'EVIDENCE_GAP', note: 'Micro-costing or programme budget data needed.' }),
  E({ id: 'gap-effects', authors: ['Evidence gap'], year: 'n.d.', title: 'Effectiveness of physical-activity programmes in Thai populations (share achieving ≥150 min/week)',
    kind: 'report', type: 'grey_literature', status: 'EVIDENCE_GAP', note: 'Systematic review / local trial data needed.' }),
  E({ id: 'gap-maintenance', authors: ['Evidence gap'], year: 'n.d.', title: 'Long-term maintenance of physical-activity behaviour after programme completion',
    kind: 'report', type: 'grey_literature', status: 'EVIDENCE_GAP', note: 'Determines durability of health gains.' }),
  E({ id: 'gap-wb-live', authors: ['Evidence gap'], year: 'n.d.', title: 'Verified World Bank / WHO indicator values for Thailand and ASEAN',
    kind: 'report', type: 'official_statistics', status: 'EVIDENCE_GAP', note: 'Run scripts/fetch-worldbank.mjs and import; then confirm values and mark VERIFIED.' }),
];

export function createDemoData(): AppData {
  return {
    schemaVersion: 1,
    records: DEMO_RECORDS.map((r) => ({ ...r })),
    indicators: INDICATORS,
    scenario: structuredClone(DEMO_SCENARIO),
    assumptions: DEMO_ASSUMPTIONS.map((a) => ({ ...a, evidenceIds: [...a.evidenceIds] })),
    evidence: DEMO_EVIDENCE.map((e) => ({ ...e, authors: [...e.authors] })),
    snapshots: [],
    changelog: [
      {
        id: 'log-0',
        timestamp: DEMO_TIMESTAMP,
        entity: 'system',
        action: 'reset',
        summary: 'Loaded synthetic demonstration dataset v1.0',
      },
    ],
  };
}
