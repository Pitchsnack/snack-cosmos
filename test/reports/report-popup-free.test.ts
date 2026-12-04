import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {REPORT_KEYS,thb,buyerFreeLabel,freeQuarterLine,type HubRow} from '../../src/lib/reports-hub';
import {REPORT_MIN_WIDTH} from '../../src/components/reports/report-scroll';
import {fitScale,clickOpensLarger} from '../../src/lib/report-fit';

const row=(o:Partial<HubRow>)=>({buyerState:'plan',freePeriod:false,unlimited:false,left:null,total:null,price:1500,group:'plan',quarterStart:'2026-09-30T17:00:00Z',...o}) as HubRow;
const hubSrc=readFileSync('src/components/reports/reports-hub.tsx','utf8');

describe('every report list',()=>{
 it('lists the seven reports in the new order',()=>expect(REPORT_KEYS).toEqual(['verification','pnl','statements','valuation','shareholders','risk','credit']));
 it('reads prices as "{price} THB" with a thousands comma',()=>{expect(thb(1500)).toBe('1,500 THB');expect(thb(15000)).toBe('15,000 THB');expect(thb(null)).toBe('—');});
 it('uses no baht sign or "✓ Yours" in the list',()=>{expect(hubSrc).not.toContain('✓ Yours');expect(hubSrc).not.toContain('✓ ของท่าน');expect(hubSrc).not.toMatch(/`฿\$\{/);});
});

describe('buyer Reports pop-up labels',()=>{
 it('opened already: Unlocked',()=>expect(buyerFreeLabel(row({buyerState:'yours'})).kind).toBe('unlocked'));
 it('Unlimited: Free with No limit',()=>expect(buyerFreeLabel(row({unlimited:true})).kind).toBe('unlimited'));
 it('free ones left: {left}/{n} free',()=>expect(buyerFreeLabel(row({left:1,total:5}))).toEqual({kind:'left',left:1,total:5}));
 it('free ones used: price with Free ones used',()=>expect(buyerFreeLabel(row({buyerState:'buy',left:0,total:2,price:15000}))).toEqual({kind:'used',price:15000}));
 it('none free: price only',()=>{expect(buyerFreeLabel(row({buyerState:'buy',left:0,total:0}))).toEqual({kind:'price',price:1500});expect(buyerFreeLabel(row({buyerState:'buy'}))).toEqual({kind:'price',price:1500});});
 it('the box under the list and the Plan label are gone',()=>{expect(hubSrc).not.toContain('hub-plan');expect(hubSrc).not.toContain("c('Plan','แพ็กเกจ')");expect(hubSrc).not.toContain("'∞'");});
});

describe('the line under the list',()=>{
 it('Control: calendar quarter 1 Oct – 31 Dec, resets 1 Jan',()=>{const l=freeQuarterLine([row({group:'control',unlimited:true})]);expect(l?.group).toBe('control');expect(l?.start.slice(0,10)).toBe('2026-10-01');expect(l?.end.slice(0,10)).toBe('2026-12-31');expect(l?.reset.slice(0,10)).toBe('2027-01-01');});
 it('a plan: its own quarter',()=>{const l=freeQuarterLine([row({total:2,left:1,quarterStart:'2026-11-14T17:00:00Z'})]);expect(l?.group).toBe('plan');expect(l?.start.slice(0,10)).toBe('2026-11-15');expect(l?.reset.slice(0,10)).toBe('2027-02-15');expect(l?.end.slice(0,10)).toBe('2027-02-14');});
 it('none when nothing is free',()=>expect(freeQuarterLine([row({total:0}),row({total:null})])).toBeNull());
});

describe('the open report fits its box',()=>{
 it('scales by the box width ÷ the full width, never above 1, with no smallest size',()=>{expect(fitScale(520,REPORT_MIN_WIDTH)).toBeCloseTo(0.5);expect(fitScale(2000,REPORT_MIN_WIDTH)).toBe(1);expect(fitScale(200,REPORT_MIN_WIDTH)*REPORT_MIN_WIDTH).toBeCloseTo(200);});
 it('a click opens the larger box; a text selection or a scroll does not',()=>{expect(clickOpensLarger({selection:'',moved:0})).toBe(true);expect(clickOpensLarger({selection:'Revenue',moved:0})).toBe(false);expect(clickOpensLarger({selection:'',moved:40})).toBe(false);});
});

import {planCardText} from '../../src/lib/reports-hub';
const en=(a:string)=>a;
describe('unopened report card: Control has no plan', () => {
  it('Control with free ones left says Free for Control', () => { expect(planCardText({group:'control',inPlan:true,left:1,total:2},en)).toBe('Free for Control: 1 of 2 left this quarter.'); });
  it('Control Unlimited says Free for Control: no limit.', () => { expect(planCardText({group:'control',inPlan:true,unlimited:true,left:null,total:null},en)).toBe('Free for Control: no limit.'); });
  it('Control never mentions a plan', () => { for(const r of [{inPlan:true,left:0,total:3},{inPlan:false,left:0,total:0}]) expect(planCardText({group:'control',...r},en)).not.toMatch(/plan/i); });
  it('an account on a plan keeps Included in your plan', () => { expect(planCardText({group:'plan',inPlan:true,unlimited:true,left:null,total:null},en)).toBe('Included in your plan: no limit.'); });
});
