/**
 * Credit risk, worked out only from stored company-register lines (no estimates, no Z-score,
 * no default-risk figure). Pure and browser-safe: the server builds and stores the result,
 * the report component only displays it.
 */
export const CREDIT_LINES = {
  rev: { code: 'revenue_sales_services', name: 'Revenue from sales and services' },
  cogs: { code: 'cost_of_goods_sold', name: 'Cost of sales' },
  sga: { code: 'selling_admin_expenses', name: 'Selling and administrative expenses' },
  int: { code: 'interest_expenses', name: 'Interest expense' },
  pbt: { code: 'profit_loss_before_income_tax', name: 'Profit before income tax' },
  np: { code: 'net_profit_loss', name: 'Net profit' },
  ar: { code: 'accounts_receivable', name: 'Trade receivables' },
  inv: { code: 'inventories', name: 'Inventories' },
  tca: { code: 'total_current_assets', name: 'Total current assets' },
  ppe: { code: 'property_plant_equipment', name: 'Property, plant and equipment' },
  ta: { code: 'total_assets', name: 'Total assets' },
  tcl: { code: 'total_current_liabilities', name: 'Total current liabilities' },
  tncl: { code: 'total_non_current_liabilities', name: 'Total non-current liabilities' },
  tl: { code: 'total_liabilities', name: 'Total liabilities' },
  eq: { code: 'equity', name: 'Total equity' },
} as const;
export type LineKey = keyof typeof CREDIT_LINES;
export type CreditLines = Record<LineKey, number>;
export type AreaKey = 'strength' | 'repayment' | 'security' | 'customer';
export const AREAS: { key: AreaKey; weight: number; en: string; th: string }[] = [
  { key: 'strength', weight: 25, en: 'Financial strength', th: 'ความแข็งแกร่งทางการเงิน' },
  { key: 'repayment', weight: 35, en: 'Repayment capacity', th: 'ความสามารถชำระหนี้' },
  { key: 'security', weight: 20, en: 'Security', th: 'หลักประกัน' },
  { key: 'customer', weight: 20, en: 'Customer credit', th: 'เครดิตลูกค้า' },
];
export type MeasureKey = 'eqL' | 'wcTA' | 'lOP' | 'ic' | 'fac' | 'cac' | 'dso';
export const MEASURES: { key: MeasureKey; area: AreaKey; zero: number; full: number; unit: 'x' | '%' | 'days'; en: string; th: string; howEn: string; howTh: string }[] = [
  { key: 'eqL', area: 'strength', zero: 0.1, full: 1.5, unit: 'x', en: 'Equity ÷ total liabilities', th: 'ส่วนของผู้ถือหุ้น ÷ หนี้สินรวม', howEn: 'Total equity ÷ total liabilities', howTh: 'ส่วนของผู้ถือหุ้น ÷ หนี้สินรวม' },
  { key: 'wcTA', area: 'strength', zero: -0.1, full: 0.3, unit: '%', en: 'Working capital ÷ total assets', th: 'เงินทุนหมุนเวียน ÷ สินทรัพย์รวม', howEn: '(Current assets − current liabilities) ÷ total assets', howTh: '(สินทรัพย์หมุนเวียน − หนี้สินหมุนเวียน) ÷ สินทรัพย์รวม' },
  { key: 'lOP', area: 'repayment', zero: 20, full: 4, unit: 'x', en: 'Liabilities ÷ operating profit', th: 'หนี้สินรวม ÷ กำไรจากการดำเนินงาน', howEn: 'Total liabilities ÷ (profit before tax + interest)', howTh: 'หนี้สินรวม ÷ (กำไรก่อนภาษี + ดอกเบี้ยจ่าย)' },
  { key: 'ic', area: 'repayment', zero: 1, full: 8, unit: 'x', en: 'Interest cover', th: 'ความสามารถชำระดอกเบี้ย', howEn: 'Operating profit ÷ interest expense', howTh: 'กำไรจากการดำเนินงาน ÷ ดอกเบี้ยจ่าย' },
  { key: 'fac', area: 'security', zero: 0.5, full: 2, unit: 'x', en: 'Fixed-asset cover', th: 'ความครอบคลุมของสินทรัพย์ถาวร', howEn: 'Property, plant and equipment × 40% ÷ non-current liabilities', howTh: 'ที่ดิน อาคารและอุปกรณ์ × 40% ÷ หนี้สินไม่หมุนเวียน' },
  { key: 'cac', area: 'security', zero: 0.4, full: 1.2, unit: 'x', en: 'Current-asset cover', th: 'ความครอบคลุมของสินทรัพย์หมุนเวียน', howEn: '(Receivables × 70% + stock × 50%) ÷ current liabilities', howTh: '(ลูกหนี้การค้า × 70% + สินค้าคงเหลือ × 50%) ÷ หนี้สินหมุนเวียน' },
  { key: 'dso', area: 'customer', zero: 120, full: 30, unit: 'days', en: 'Days to collect', th: 'ระยะเวลาเก็บหนี้', howEn: 'Trade receivables ÷ revenue × 365', howTh: 'ลูกหนี้การค้า ÷ รายได้ × 365' },
];
export type Grade = 'A' | 'B' | 'C' | 'D' | 'E';
export const GRADES: { g: Grade; min: number; en: string; th: string; lineEn: string; lineTh: string; range: string; rangeTh: string }[] = [
  { g: 'A', min: 80, en: 'Strong', th: 'แข็งแกร่ง', lineEn: 'A strong borrower.', lineTh: 'ผู้กู้ที่แข็งแกร่ง', range: '80 and up', rangeTh: '80 ขึ้นไป' },
  { g: 'B', min: 65, en: 'Good', th: 'ดี', lineEn: 'Can borrow on normal terms.', lineTh: 'กู้ได้ตามเงื่อนไขปกติ', range: '65 to 79', rangeTh: '65 ถึง 79' },
  { g: 'C', min: 50, en: 'Adequate', th: 'พอใช้', lineEn: 'Can borrow, with conditions.', lineTh: 'กู้ได้แบบมีเงื่อนไข', range: '50 to 64', rangeTh: '50 ถึง 64' },
  { g: 'D', min: 35, en: 'Weak', th: 'อ่อนแอ', lineEn: 'Lend with care, on tight terms.', lineTh: 'ให้กู้อย่างระมัดระวัง ด้วยเงื่อนไขที่รัดกุม', range: '35 to 49', rangeTh: '35 ถึง 49' },
  { g: 'E', min: -Infinity, en: 'Poor', th: 'น่ากังวล', lineEn: 'High risk of not repaying.', lineTh: 'เสี่ยงสูงที่จะไม่ชำระหนี้', range: 'below 35', rangeTh: 'ต่ำกว่า 35' },
];
export const gradeOf = (score: number): Grade => GRADES.find(g => score >= g.min)!.g;
export const gradeInfo = (g: Grade) => GRADES.find(x => x.g === g)!;

/** Round half up (away from zero for halves), tolerant of float noise. */
export function roundHalf(x: number, d = 0): number { const f = 10 ** d; const v = Math.abs(x) * f; return Math.sign(x) * Math.floor(v + 0.5 + 1e-9) / f; }
const clamp = (x: number) => Math.max(0, Math.min(100, x));
export const linearPoints = (v: number, zero: number, full: number) => clamp((v - zero) / (full - zero) * 100);

export type CreditYear = {
  year: number; lines: CreditLines;
  op: number; wc: number; dso: number | null; dio: number | null; gm: number | null; nm: number | null; opm: number | null; sgaR: number | null; rs: number; rsR: number | null;
  cr: number | null; lEq: number | null; arCA: number | null;
  m: Record<MeasureKey, number | null>; pts: Record<MeasureKey, number>; areas: Record<AreaKey, number>; raw: number; score: number; grade: Grade; weak: AreaKey;
};

const div = (a: number, b: number) => (b > 0 ? a / b : null);
export function scoreYear(year: number, l: CreditLines): CreditYear {
  const op = l.pbt + l.int, wc = l.tca - l.tcl;
  const dso = div(l.ar, l.rev) == null ? null : (l.ar / l.rev) * 365;
  const dio = div(l.inv, l.cogs) == null ? null : (l.inv / l.cogs) * 365;
  const m: Record<MeasureKey, number | null> = {
    eqL: div(l.eq, l.tl), wcTA: div(wc, l.ta), lOP: op > 0 ? l.tl / op : null, ic: op > 0 && l.int > 0 ? op / l.int : null,
    fac: l.tncl > 0 ? (l.ppe * 0.4) / l.tncl : null, cac: l.tcl > 0 ? (l.ar * 0.7 + l.inv * 0.5) / l.tcl : null, dso,
  };
  const p = (k: MeasureKey) => { const d = MEASURES.find(x => x.key === k)!; const v = m[k]; return v == null ? 0 : linearPoints(v, d.zero, d.full); };
  const raw: Record<MeasureKey, number> = {
    eqL: l.tl > 0 ? p('eqL') : 100, wcTA: p('wcTA'),
    lOP: op <= 0 ? 0 : p('lOP'), ic: op <= 0 ? 0 : l.int <= 0 ? 100 : p('ic'),
    fac: l.tncl <= 0 ? 100 : p('fac'), cac: l.tcl <= 0 ? 100 : p('cac'), dso: p('dso'),
  };
  const pts = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, roundHalf(v)])) as Record<MeasureKey, number>;
  const areas = Object.fromEntries(AREAS.map(a => { const ks = MEASURES.filter(x => x.area === a.key); return [a.key, roundHalf(ks.reduce((s, x) => s + pts[x.key], 0) / ks.length)]; })) as Record<AreaKey, number>;
  const total = roundHalf(AREAS.reduce((s, a) => s + areas[a.key] * a.weight / 100, 0), 1);
  const score = roundHalf(total);
  let weak: AreaKey = 'strength'; for (const a of AREAS) if (areas[a.key] < areas[weak]) weak = a.key;
  return {
    year, lines: l, op, wc, dso, dio, gm: div(l.rev - l.cogs, l.rev), nm: div(l.np, l.rev), opm: div(op, l.rev), sgaR: div(l.sga, l.rev), rs: l.ar + l.inv, rsR: div(l.ar + l.inv, l.rev),
    cr: div(l.tca, l.tcl), lEq: div(l.tl, l.eq), arCA: div(l.ar, l.tca), m, pts, areas, raw: total, score, grade: gradeOf(score), weak,
  };
}

export type Lang = 'en' | 'th';
export type CreditTexts = {
  heading: string; footerEstimate: string; footerBuilt: string;
  cardWordScore: string; cardLine: string; areaLines: Record<AreaKey, string>; fiveYears: string | null;
  standsOut: string[]; questions: string[]; paragraphs: { area: string; text: string }[];
  verdict: { kind: 'mixed' | 'improved' | 'not_improved' | 'same'; title: string; line: string } | null;
  revenueNote: string | null; liabilitiesNote: string | null;
};
export type CreditReport = { version: 1; source: 'register'; dataDate: string | null; first: number; last: number; years: CreditYear[]; texts: Record<Lang, CreditTexts> };
export type CreditInput = { year: number; values: Partial<Record<string, number | null>> };

/** Stored lines → five filed years; null latest-year line → the error naming it. */
export function creditYears(input: CreditInput[]): { years: { year: number; lines: CreditLines }[] } | { missing: string } {
  const sorted = [...input].sort((a, b) => a.year - b.year);
  const latest = sorted.at(-1);
  if (!latest) return { missing: CREDIT_LINES.rev.name };
  const read = (v: CreditInput['values']) => { const out: Partial<CreditLines> = {}; for (const [k, d] of Object.entries(CREDIT_LINES) as [LineKey, typeof CREDIT_LINES[LineKey]][]) { const x = v[d.code]; if (x == null || !Number.isFinite(Number(x))) return { missing: d.name }; out[k] = Number(x); } return { lines: out as CreditLines }; };
  const l = read(latest.values); if ('missing' in l) return { missing: l.missing! };
  const years = sorted.slice(-5).map(y => ({ year: y.year, r: read(y.values) })).filter(y => 'lines' in y.r).map(y => ({ year: y.year, lines: (y.r as { lines: CreditLines }).lines }));
  return { years };
}

export function buildCreditReport(input: CreditInput[], dataDate: string | null): CreditReport | { missing: string } {
  const r = creditYears(input); if ('missing' in r) return r;
  const years = r.years.map(y => scoreYear(y.year, y.lines));
  const first = years[0]!.year, last = years.at(-1)!.year;
  return { version: 1, source: 'register', dataDate, first, last, years, texts: { en: creditTexts(years, dataDate, 'en'), th: creditTexts(years, dataDate, 'th') } };
}

// ---------- wording ----------
const fmtM = (x: number) => roundHalf(x / 1e6, 1).toFixed(1);
const fmtX = (x: number | null, d: number) => (x == null ? '—' : roundHalf(x, d).toFixed(d));
const pct = (x: number | null) => (x == null ? '—' : String(roundHalf(x * 100)));
const days = (x: number | null) => (x == null ? '—' : String(roundHalf(x)));
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five'];
export const fy = (y: number, lang: Lang) => (lang === 'th' ? `ปี ${y + 543}` : `FY${String(y).slice(-2)}`);
const fyLong = (y: number, lang: Lang) => (lang === 'th' ? String(y + 543) : `FY${y}`);
function bkkDate(at: string | null, lang: Lang) { if (!at) return '—'; return new Date(at).toLocaleDateString(lang === 'th' ? 'th-TH' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Bangkok' }); }
/** Extreme by value; ties go to the latest year so "latest is the extreme" wins. */
function extreme(ys: CreditYear[], f: (y: CreditYear) => number | null, kind: 'min' | 'max') { let best: CreditYear | null = null; for (const y of ys) { const v = f(y); if (v == null) continue; const b = best ? f(best)! : null; if (b == null || (kind === 'min' ? v <= b : v >= b)) best = y; } return best; }
function upDown(now: number, before: number, d: number, lang: Lang) { const a = roundHalf(now, d), b = roundHalf(before, d); if (a === b) return lang === 'th' ? 'เท่ากับ' : 'unchanged from'; return a > b ? (lang === 'th' ? 'เพิ่มขึ้นจาก' : 'up from') : (lang === 'th' ? 'ลดลงจาก' : 'down from'); }

export function creditTexts(ys: CreditYear[], dataDate: string | null, lang: Lang): CreditTexts {
  const th = lang === 'th', L = ys.at(-1)!, F = ys[0]!, P = ys.length > 1 ? ys.at(-2)! : null, Y = (y: number) => fy(y, lang);
  const M = (x: number) => (th ? `฿${fmtM(x)} ล้าน` : `฿${fmtM(x)}M`);
  const D = (x: number | null) => (th ? `${days(x)} วัน` : `${days(x)} days`);
  const areaName = (k: AreaKey) => { const a = AREAS.find(x => x.key === k)!; return th ? a.th : a.en; };
  const gi = gradeInfo(L.grade);
  const best = extreme(ys, y => y.score, 'max')!;
  const n = ys.length;
  const heading = th ? `จัดทำโดย PitchSnack จากข้อมูลทะเบียนบริษัท · งบการเงินปี ${fyLong(F.year, lang)}–${fyLong(L.year, lang)} · ข้อมูล ณ ${bkkDate(dataDate, lang)}`
    : `Made by PitchSnack from the company register · filed accounts ${fyLong(F.year, lang)}–${fyLong(L.year, lang)} · data from ${bkkDate(dataDate, lang)}`;
  const dsoPart = P && L.dso != null && P.dso != null ? (th ? ` ${upDown(L.dso, P.dso, 0, lang)} ${days(P.dso)} วันในปี ${P.year + 543}` : `, ${upDown(L.dso, P.dso, 0, lang)} ${days(P.dso)} in ${Y(P.year)}`) : '';
  const areaLines: Record<AreaKey, string> = th ? {
    strength: `ส่วนของผู้ถือหุ้น ${fmtX(L.m.eqL, 2)}× ของหนี้สิน · เงินทุนหมุนเวียน ${pct(L.m.wcTA)}% ของสินทรัพย์`,
    repayment: `หนี้สิน ${fmtX(L.m.lOP, 1)}× ของกำไรจากการดำเนินงาน · ความสามารถชำระดอกเบี้ย ${fmtX(L.m.ic, 1)}×`,
    security: `สินทรัพย์ถาวร ${fmtX(L.m.fac, 2)}× ของหนี้สินไม่หมุนเวียน · สินทรัพย์หมุนเวียน ${fmtX(L.m.cac, 2)}× ของหนี้สินหมุนเวียน`,
    customer: `ระยะเวลาเก็บหนี้ ${D(L.dso)}${dsoPart}`,
  } : {
    strength: `Equity ${fmtX(L.m.eqL, 2)}× liabilities · working capital ${pct(L.m.wcTA)}% of assets`,
    repayment: `Liabilities ${fmtX(L.m.lOP, 1)}× operating profit · interest cover ${fmtX(L.m.ic, 1)}×`,
    security: `Fixed assets ${fmtX(L.m.fac, 2)}× long-term liabilities · current assets ${fmtX(L.m.cac, 2)}× current`,
    customer: `${days(L.dso)} days to collect${dsoPart}`,
  };
  const fiveYears = n > 1 ? `${F.score} → ${L.score}${best.year !== F.year && best.year !== L.year ? (th ? ` · ${best.score} ในปี ${best.year + 543}` : ` · ${best.score} in ${Y(best.year)}`) : ''}` : null;

  // What stands out
  const s: string[] = [];
  const hi = extreme(ys, y => y.lines.rev, 'max')!;
  s.push(hi.year === L.year ? (th ? `รายได้ปี ${L.year + 543} ${M(L.lines.rev)} สูงที่สุดในรอบ 5 ปี` : `Revenue ${M(L.lines.rev)} in ${Y(L.year)}, the highest in five years.`)
    : th ? `รายได้ปี ${L.year + 543} ${M(L.lines.rev)} ต่ำกว่าค่าสูงสุดในรอบ 5 ปี ${M(hi.lines.rev)} ในปี ${hi.year + 543} อยู่ ${pct((hi.lines.rev - L.lines.rev) / hi.lines.rev)}%`
    : `Revenue ${M(L.lines.rev)} in ${Y(L.year)}, ${pct((hi.lines.rev - L.lines.rev) / hi.lines.rev)}% below its five-year high of ${M(hi.lines.rev)} in ${Y(hi.year)}.`);
  const lowDso = extreme(ys, y => y.dso, 'min');
  if (lowDso) s.push(lowDso.year === L.year ? (th ? `ลูกค้าใช้เวลาชำระ ${days(L.dso)} วัน เร็วที่สุดในรอบ 5 ปี` : `Customers take ${days(L.dso)} days to pay, the fastest in five years.`)
    : th ? `ลูกค้าใช้เวลาชำระ ${days(L.dso)} วัน ต่ำสุดในรอบ 5 ปีคือ ${days(lowDso.dso)} วัน ในปี ${lowDso.year + 543}` : `Customers take ${days(L.dso)} days to pay; the five-year low was ${days(lowDso.dso)} days in ${Y(lowDso.year)}.`);
  const lowDio = extreme(ys, y => y.dio, 'min');
  if (lowDio) s.push(lowDio.year === L.year ? (th ? `สินค้าคงเหลือใช้เวลาขาย ${days(L.dio)} วัน เร็วที่สุดในรอบ 5 ปี` : `Stock takes ${days(L.dio)} days to sell, the fastest in five years.`)
    : th ? `สินค้าคงเหลือใช้เวลาขาย ${days(L.dio)} วัน ต่ำสุดในรอบ 5 ปีคือ ${days(lowDio.dio)} วัน ในปี ${lowDio.year + 543}` : `Stock takes ${days(L.dio)} days to sell; the five-year low was ${days(lowDio.dio)} days in ${Y(lowDio.year)}.`);
  const lowRs = extreme(ys, y => y.rsR, 'min');
  if (lowRs) s.push(lowRs.year === L.year ? (th ? `ลูกหนี้การค้าและสินค้าคงเหลือรวม ${M(L.rs)} เท่ากับ ${pct(L.rsR)}% ของยอดขายทั้งปี สัดส่วนต่ำที่สุดในรอบ 5 ปี` : `Receivables and stock are ${M(L.rs)}, ${pct(L.rsR)}% of a year's sales, the lowest share in five years.`)
    : th ? `ลูกหนี้การค้าและสินค้าคงเหลือรวม ${M(L.rs)} เท่ากับ ${pct(L.rsR)}% ของยอดขายทั้งปี ต่ำสุดในรอบ 5 ปีคือ ${pct(lowRs.rsR)}% ในปี ${lowRs.year + 543}` : `Receivables and stock are ${M(L.rs)}, ${pct(L.rsR)}% of a year's sales; the five-year low was ${pct(lowRs.rsR)}% in ${Y(lowRs.year)}.`);
  const lowSga = extreme(ys, y => y.sgaR, 'min');
  if (lowSga) s.push(lowSga.year === L.year ? (th ? `ค่าใช้จ่ายในการขายและบริหาร ${M(L.lines.sga)} เท่ากับ ${pct(L.sgaR)}% ของยอดขาย สัดส่วนต่ำที่สุดในรอบ 5 ปี` : `Selling and admin costs are ${M(L.lines.sga)}, ${pct(L.sgaR)}% of sales, the lowest share in five years.`)
    : th ? `ค่าใช้จ่ายในการขายและบริหาร ${M(L.lines.sga)} เท่ากับ ${pct(L.sgaR)}% ของยอดขาย ต่ำสุดในรอบ 5 ปีคือ ${pct(lowSga.sgaR)}% ในปี ${lowSga.year + 543}` : `Selling and admin costs are ${M(L.lines.sga)}, ${pct(L.sgaR)}% of sales; the five-year low was ${pct(lowSga.sgaR)}% in ${Y(lowSga.year)}.`);
  const hiGm = extreme(ys, y => y.gm, 'max'), loGm = extreme(ys, y => y.gm, 'min');
  if (hiGm && loGm) s.push(hiGm.year === L.year ? (th ? `อัตรากำไรขั้นต้น ${pct(L.gm)}% สูงที่สุดในรอบ 5 ปี ต่ำสุดคือ ${pct(loGm.gm)}% ในปี ${loGm.year + 543}` : `Gross margin is ${pct(L.gm)}%, the highest in five years; the lowest was ${pct(loGm.gm)}% in ${Y(loGm.year)}.`)
    : th ? `อัตรากำไรขั้นต้น ${pct(L.gm)}% สูงสุดในรอบ 5 ปีคือ ${pct(hiGm.gm)}% ในปี ${hiGm.year + 543}` : `Gross margin is ${pct(L.gm)}%; the five-year high was ${pct(hiGm.gm)}% in ${Y(hiGm.year)}.`);
  const losses = ys.filter(y => y.lines.np <= 0).length;
  s.push(th ? `กำไรสุทธิ ${M(L.lines.np)} เท่ากับ ${pct(L.nm)}% ของยอดขาย ${losses ? `ขาดทุน ${losses} ปีจาก ${n} ปี` : `มีกำไรทุกปีตลอด ${n} ปี`}`
    : `Net profit is ${M(L.lines.np)}, ${pct(L.nm)}% of sales. ${losses ? `It made a loss in ${WORDS[losses]} of the ${WORDS[n]} years.` : `It made a profit in each of the ${WORDS[n]} years.`}`);

  // Questions (first three that apply)
  const q: string[] = [th ? `หนี้สิน ${M(L.lines.tl)} เป็นเงินกู้ธนาคารเท่าใด และครบกำหนดเมื่อใด` : `How much of the ${M(L.lines.tl)} in liabilities is bank debt, and when is it due?`];
  let k = ys.length - 1; while (k > 0 && ys[k]!.lines.rev < ys[k - 1]!.lines.rev) k--;
  if (ys.length - 1 - k >= 2) { const from = ys[k]!; q.push(th ? `รายได้ลดลงทุกปีตั้งแต่ปี ${from.year + 543} จาก ${M(from.lines.rev)} เหลือ ${M(L.lines.rev)} อะไรจะทำให้กลับมาเติบโต` : `Revenue has fallen every year since ${Y(from.year)}, from ${M(from.lines.rev)} to ${M(L.lines.rev)}. What will turn it around?`); }
  const eqFell = P && L.lines.eq < P.lines.eq && L.lines.np > 0 ? P.lines.eq - L.lines.eq : null;
  if (eqFell != null) q.push(th ? `ปี ${L.year + 543} ส่วนของผู้ถือหุ้นลดลง ${M(eqFell)} ทั้งที่มีกำไรสุทธิ ${M(L.lines.np)} มีการจ่ายอะไรออกไป และจะเกิดขึ้นอีกหรือไม่` : `Equity fell ${M(eqFell)} in ${Y(L.year)} although the year's net profit was ${M(L.lines.np)}. What was paid out, and will it happen again?`);
  const back3 = ys.length >= 4 ? ys.at(-4)! : null;
  if (back3 && L.dso != null && back3.dso != null && L.dso - back3.dso >= 10) q.push(th ? `ลูกค้าใช้เวลาชำระ ${days(L.dso)} วัน เพิ่มจาก ${days(back3.dso)} วันในปี ${back3.year + 543} ลูกค้ารายใดจ่ายช้าที่สุด` : `Customers now take ${days(L.dso)} days to pay, up from ${days(back3.dso)} in ${Y(back3.year)}. Which customers are slowest?`);
  if (L.m.ic != null && L.m.ic < 2) q.push(th ? `กำไรจากการดำเนินงานครอบคลุมดอกเบี้ยเพียง ${fmtX(L.m.ic, 1)}× หากดอกเบี้ยสูงขึ้นจะรับมืออย่างไร` : `Operating profit covers interest only ${fmtX(L.m.ic, 1)}×. How would higher interest rates be met?`);
  if (L.lines.tncl > 0 && L.m.fac != null && L.m.fac < 1) q.push(th ? `อาคารและอุปกรณ์ครอบคลุมหนี้สินไม่หมุนเวียนเพียง ${fmtX(L.m.fac, 2)}× มีหลักประกันอื่นเพิ่มเติมหรือไม่` : `Buildings and equipment cover long-term liabilities only ${fmtX(L.m.fac, 2)}×. What other security can you offer?`);

  // What the figures show
  const para: { area: string; text: string }[] = [];
  para.push({ area: areaName('strength'), text: (th ? `ส่วนของผู้ถือหุ้น ${M(L.lines.eq)} เท่ากับ ${fmtX(L.m.eqL, 2)}× ของหนี้สินรวม เงินทุนหมุนเวียน ${M(L.wc)} คิดเป็น ${pct(L.m.wcTA)}% ของสินทรัพย์รวม` : `Equity of ${M(L.lines.eq)} is ${fmtX(L.m.eqL, 2)}× total liabilities. Working capital is ${M(L.wc)}, ${pct(L.m.wcTA)}% of total assets.`)
    + (eqFell != null ? (th ? ` ปี ${L.year + 543} ส่วนของผู้ถือหุ้นลดลง ${M(eqFell)} ขณะที่มีกำไรสุทธิ ${M(L.lines.np)}` : ` Equity fell ${M(eqFell)} in ${Y(L.year)} while net profit was ${M(L.lines.np)}.`) : '') });
  const icPart = L.m.ic == null ? (L.lines.int <= 0 ? (th ? 'โดยไม่มีดอกเบี้ยจ่าย' : 'with no interest expense') : (th ? 'ไม่ครอบคลุมดอกเบี้ย' : 'does not cover interest'))
    : (th ? `ครอบคลุมดอกเบี้ย ${fmtX(L.m.ic, 1)}×` : `covers interest ${fmtX(L.m.ic, 1)}×`) + (P?.m.ic != null ? (th ? ` ${upDown(L.m.ic, P.m.ic, 1, lang)} ${fmtX(P.m.ic, 1)}× ในปี ${P.year + 543}` : `, ${upDown(L.m.ic, P.m.ic, 1, lang)} ${fmtX(P.m.ic, 1)}× in ${Y(P.year)}`) : '');
  para.push({ area: areaName('repayment'), text: th ? `กำไรจากการดำเนินงาน ${M(L.op)} ${icPart} ${L.m.lOP != null ? `หนี้สินรวมเท่ากับ ${fmtX(L.m.lOP, 1)}× ของกำไรจากการดำเนินงาน ` : ''}ข้อมูลทะเบียนบริษัทไม่แยกเงินกู้ธนาคารออกจากเจ้าหนี้การค้า`
    : `Operating profit of ${M(L.op)} ${icPart}. ${L.m.lOP != null ? `Total liabilities are ${fmtX(L.m.lOP, 1)}× operating profit. ` : ''}The register data doesn't split bank debt from money owed to suppliers.` });
  para.push({ area: areaName('security'), text: th ? `อาคารและอุปกรณ์ คิดที่ 40% ครอบคลุมหนี้สินไม่หมุนเวียน ${fmtX(L.m.fac, 2)}× ลูกหนี้การค้าและสินค้าคงเหลือ คิดที่ 70% และ 50% ครอบคลุมหนี้สินหมุนเวียน ${fmtX(L.m.cac, 2)}×`
    : `Buildings and equipment, counted at 40%, cover long-term liabilities ${fmtX(L.m.fac, 2)}×. Receivables and stock, counted at 70% and 50%, cover current liabilities ${fmtX(L.m.cac, 2)}×.` });
  const dsoPrev = P && L.dso != null && P.dso != null ? (th ? ` ${upDown(L.dso, P.dso, 0, lang)} ${days(P.dso)} วันในปี ${P.year + 543}` : `, ${upDown(L.dso, P.dso, 0, lang)} ${days(P.dso)} in ${Y(P.year)}`) : '';
  para.push({ area: areaName('customer'), text: th ? `ลูกหนี้การค้า ${M(L.lines.ar)} ใช้เวลาเก็บเงิน ${D(L.dso)}${dsoPrev} สินค้าคงเหลือใช้เวลาขาย ${D(L.dio)}` : `Receivables of ${M(L.lines.ar)} take ${D(L.dso)} to collect${dsoPrev}. Stock takes ${D(L.dio)} to sell.` });
  if (n > 1) para.push({ area: th ? 'แนวโน้ม 5 ปี' : 'Five-year trend', text: (th ? `คะแนนเปลี่ยนจาก ${F.score} (${F.grade}) ในปี ${F.year + 543} เป็น ${L.score} (${L.grade}) ในปี ${L.year + 543}` : `The score went from ${F.score} (${F.grade}) in ${Y(F.year)} to ${L.score} (${L.grade}) in ${Y(L.year)}.`)
    + (best.year !== F.year && best.year !== L.year ? (th ? ` สูงที่สุดในปี ${best.year + 543} ที่ ${best.score} (${best.grade})` : ` It was highest in ${Y(best.year)}, at ${best.score} (${best.grade}).`) : '') });

  let verdict: CreditTexts['verdict'] = null;
  if (n > 1) {
    const d = L.score - F.score;
    const kind = d >= 5 && best.score - L.score >= 5 ? 'mixed' : d >= 5 ? 'improved' : d <= -5 ? 'not_improved' : 'same';
    const title = kind === 'mixed' ? (th ? `ดีกว่าปี ${F.year + 543} แต่แย่กว่าปี ${best.year + 543}` : `Better than ${Y(F.year)}, worse than ${Y(best.year)}`)
      : th ? { improved: 'ดีขึ้น', not_improved: 'ไม่ดีขึ้น', same: 'ใกล้เคียงเดิม' }[kind] : { improved: 'Improved', not_improved: 'Not improved', same: 'About the same' }[kind];
    const gs = ys.map(y => (th ? `${y.grade} ในปี ${y.year + 543}` : `${y.grade} in ${Y(y.year)}`));
    const list = gs.length > 1 ? (th ? `${gs.slice(0, -1).join(', ')} และ ${gs.at(-1)}` : `${gs.slice(0, -1).join(', ')}, and ${gs.at(-1)}`) : gs[0]!;
    verdict = { kind, title, line: (th ? `คะแนน ${F.score} → ${L.score}` : `Score ${F.score} → ${L.score}.`) + '|' + list + (th ? '' : '.') };
  }
  const revenueNote = n > 1 ? (hi.year === L.year ? (th ? `รายได้เพิ่มขึ้น ${pct((L.lines.rev - F.lines.rev) / F.lines.rev)}% จากปี ${F.year + 543} ถึงปี ${L.year + 543}` : `Revenue grew ${pct((L.lines.rev - F.lines.rev) / F.lines.rev)}% from ${Y(F.year)} to ${Y(L.year)}.`)
    : th ? `รายได้สูงสุด ${M(hi.lines.rev)} ในปี ${hi.year + 543} และปี ${L.year + 543} ต่ำกว่านั้น ${pct((hi.lines.rev - L.lines.rev) / hi.lines.rev)}%` : `Revenue peaked at ${M(hi.lines.rev)} in ${Y(hi.year)} and is ${pct((hi.lines.rev - L.lines.rev) / hi.lines.rev)}% lower in ${Y(L.year)}.`) : null;
  const liabilitiesNote = n > 1 ? (th ? `หนี้สินรวมเปลี่ยนจาก ${M(F.lines.tl)}ในปี ${F.year + 543} เป็น ${M(L.lines.tl)}ในปี ${L.year + 543}` : `Total liabilities went from ${M(F.lines.tl)} in ${Y(F.year)} to ${M(L.lines.tl)} in ${Y(L.year)}.`) : null;

  return {
    heading,
    footerEstimate: th ? 'เกรดนี้เป็นการประเมินของ PitchSnack ไม่ใช่อันดับเครดิตทางการ หรือรายงานของเครดิตบูโร (NCB)' : 'The grade is a PitchSnack estimate, not an official rating or an NCB report.',
    footerBuilt: th ? `จัดทำจากงบการเงินปี ${fyLong(F.year, lang)}–${fyLong(L.year, lang)} ที่ยื่นต่อทะเบียนบริษัท (บันทึกเมื่อ ${bkkDate(dataDate, lang)})` : `Built from the company's filed accounts ${fyLong(F.year, lang)}–${fyLong(L.year, lang)} in the company register (stored ${bkkDate(dataDate, lang)}).`,
    cardWordScore: th ? `${gi.th} · คะแนน ${L.score} / 100` : `${gi.en} · score ${L.score} / 100`,
    cardLine: th ? `${gi.lineTh} จุดอ่อนคือ${areaName(L.weak)}` : `${gi.lineEn} ${areaName(L.weak)} is the weak point.`,
    areaLines, fiveYears, standsOut: s, questions: q.slice(0, 3), paragraphs: para, verdict, revenueNote, liabilitiesNote,
  };
}
export function isCreditReport(x: unknown): x is CreditReport { return !!x && typeof x === 'object' && (x as any).version === 1 && (x as any).source === 'register' && Array.isArray((x as any).years); }
