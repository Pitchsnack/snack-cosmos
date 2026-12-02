import { describe, expect, it } from 'vitest';
import { buildCreditReport, scoreYear, type CreditInput, type CreditLines, type CreditReport } from '@/lib/credit-risk';
import fx from './fixtures-ps1005-credit.json';

const ps1005 = fx as CreditInput[];
const report = buildCreditReport(ps1005, '2026-10-28T03:00:00Z') as CreditReport;
const latest = report.years.at(-1)!;
const base: CreditLines = { rev: 100, cogs: 60, sga: 20, int: 2, pbt: 10, np: 8, ar: 20, inv: 10, tca: 50, ppe: 40, ta: 100, tcl: 30, tncl: 20, tl: 50, eq: 50 };

describe('Credit risk from register data (PS-1005 Thai Packaging)', () => {
  it('scores each year 23 E, 49 D, 48 D, 52 C, 46 D', () => {
    expect(report.years.map(y => `${y.score} ${y.grade}`)).toEqual(['23 E', '49 D', '48 D', '52 C', '46 D']);
  });
  it('FY2025 areas 49/51/37/41, score 45.7 → 46, D, Security weak', () => {
    expect(latest.areas).toEqual({ strength: 49, repayment: 51, security: 37, customer: 41 });
    expect(latest.raw).toBe(45.7); expect(latest.score).toBe(46); expect(latest.grade).toBe('D'); expect(latest.weak).toBe('security');
    expect(report.texts.en.cardWordScore).toBe('Weak · score 46 / 100');
  });
  it('FY2025 measures', () => {
    const r = (x: number | null, d: number) => Number(x!.toFixed(d));
    expect(r(latest.m.eqL, 2)).toBe(0.63); expect(Math.round(latest.m.wcTA! * 100)).toBe(14); expect(r(latest.m.lOP, 1)).toBe(9.9);
    expect(r(latest.m.ic, 1)).toBe(3.7); expect(r(latest.m.fac, 2)).toBe(0.94); expect(r(latest.m.cac, 2)).toBe(0.75); expect(Math.round(latest.dso!)).toBe(83);
  });
  it('What stands out', () => {
    expect(report.texts.en.standsOut).toEqual([
      'Revenue ฿356.5M in FY25, 29% below its five-year high of ฿503.3M in FY22.',
      'Customers take 83 days to pay; the five-year low was 56 days in FY22.',
      'Stock takes 85 days to sell; the five-year low was 58 days in FY22.',
      "Receivables and stock are ฿147.5M, 41% of a year's sales; the five-year low was 29% in FY22.",
      'Selling and admin costs are ฿59.5M, 17% of sales; the five-year low was 8% in FY22.',
      'Gross margin is 20%, the highest in five years; the lowest was 11% in FY22.',
      'Net profit is ฿8.0M, 2% of sales. It made a profit in each of the five years.',
    ]);
  });
  it('questions 1, 2, 3 and the mixed verdict', () => {
    expect(report.texts.en.questions).toEqual([
      'How much of the ฿136.5M in liabilities is bank debt, and when is it due?',
      'Revenue has fallen every year since FY22, from ฿503.3M to ฿356.5M. What will turn it around?',
      "Equity fell ฿12.0M in FY25 although the year's net profit was ฿8.0M. What was paid out, and will it happen again?",
    ]);
    expect(report.texts.en.verdict?.title).toBe('Better than FY21, worse than FY24');
  });
});

describe('Credit risk special cases', () => {
  it('no interest expense gives interest cover 100 points', () => { expect(scoreYear(2025, { ...base, int: 0 }).pts.ic).toBe(100); });
  it('operating profit of 0 or less gives both repayment measures 0', () => {
    const y = scoreYear(2025, { ...base, pbt: -5, int: 2 }); expect(y.pts.lOP).toBe(0); expect(y.pts.ic).toBe(0);
  });
  it('no non-current liabilities gives fixed-asset cover 100', () => { expect(scoreYear(2025, { ...base, tncl: 0 }).pts.fac).toBe(100); });
  it('no current liabilities gives current-asset cover 100', () => { expect(scoreYear(2025, { ...base, tcl: 0 }).pts.cac).toBe(100); });
  it('a latest year missing a line is not made', () => {
    const cut = ps1005.map(y => (y.year === 2025 ? { ...y, values: { ...y.values, inventories: null } } : y));
    expect(buildCreditReport(cut, null)).toEqual({ missing: 'Inventories' });
  });
  it('one year: no trend texts', () => {
    const one = buildCreditReport([ps1005.at(-1)!], null) as CreditReport;
    expect(one.texts.en.verdict).toBeNull(); expect(one.texts.en.areaLines.customer).toBe('83 days to collect');
  });
});
