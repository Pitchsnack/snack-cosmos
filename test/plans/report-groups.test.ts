import { describe, it, expect } from 'bun:test';
import { reportDb, ID } from './report-groups-db';
import { planFreeText } from '../../src/lib/reports-hub';
import { freeWho, reportDiff, reportErrors, NO_SIDES, type ReportDraft } from '../../src/lib/report-pricing';

const en = (e: string) => e, th = (_: string, t: string) => t;

describe('Control and Corporate report rules (database)', () => {
  it('with Control ticked and the report in its free time, a Control company opens it free', async () => {
    const t = await reportDb();
    await t.db.exec(`UPDATE public.report_prices SET price_type='free', free_for_control=true WHERE report_key='statements'`);
    const r = await t.open(ID.control, await t.deal(ID.control, ID.co1), 'statements');
    expect(r.method).toBe('Free period');
    expect(await t.one(`SELECT via, method FROM public.buyer_report_access`)).toEqual({ via: 'control', method: 'Free period' });
  });

  it('Control at 2 as a buyer: two free in a calendar quarter, then the price; a new quarter gives two more', async () => {
    const t = await reportDb();
    await t.sides('control', 'statements', { buyer: 2 });
    for (const co of [ID.co1, ID.co2]) expect((await t.open(ID.control, await t.deal(ID.control, co), 'statements')).method).toBe('Plan');
    const third = await t.deal(ID.control, ID.co3);
    expect((await t.quote(ID.control, 'statements', 'buyer')).method).toBe('Manual');
    await expect(t.open(ID.control, third, 'statements')).rejects.toThrow('No free reports left this quarter');
    await t.db.exec(`UPDATE public.buyer_report_access SET opened_at = opened_at - interval '4 months'`);
    const q = await t.quote(ID.control, 'statements', 'buyer');
    expect([q.method, q.left, q.total]).toEqual(['Plan', 2, 2]);
  });

  it('Control free-time openings do not use up its buyer numbers', async () => {
    const t = await reportDb();
    await t.sides('control', 'statements', { buyer: 1 });
    await t.db.exec(`UPDATE public.report_prices SET price_type='free', free_for_control=true WHERE report_key='statements'`);
    await t.open(ID.control, await t.deal(ID.control, ID.co1), 'statements');
    await t.db.exec(`UPDATE public.report_prices SET price_type='paid' WHERE report_key='statements'`);
    expect((await t.quote(ID.control, 'statements', 'buyer')).left).toBe(1);
  });

  it('the seller side counts on its own', async () => {
    const t = await reportDb();
    await t.sides('control', 'statements', { seller: 1, buyer: 1 });
    const o = await t.order(ID.control, ID.co1, 'financials');
    expect([o.method, o.via, Number(o.amount)]).toEqual(['Plan', 'control', 0]);
    expect((await t.quote(ID.control, 'statements', 'seller')).method).toBe('Manual');
    expect((await t.quote(ID.control, 'statements', 'buyer')).left).toBe(1);
    expect(Number((await t.one(`SELECT count(*) n FROM public.plan_usage`)).n)).toBe(0);
  });

  it('with Unlimited, it opens it free every time', async () => {
    const t = await reportDb();
    await t.sides('control', 'statements', { buyerUnlimited: true });
    for (const co of [ID.co1, ID.co2, ID.co3]) expect((await t.open(ID.control, await t.deal(ID.control, co), 'statements')).method).toBe('Plan');
    const q = await t.quote(ID.control, 'statements', 'buyer');
    expect([q.unlimited, q.left, q.total, q.method]).toEqual([true, null, null, 'Plan']);
  });

  it('a Corporate account gets the corporate plan numbers; Control numbers never apply to it, nor its numbers to Control', async () => {
    const t = await reportDb();
    await t.putOnCorporate(ID.control, ID.corp);
    await t.sides('corporate', 'risk', { buyer: 1 });
    await t.sides('control', 'risk', { buyer: 5 });
    const q = await t.quote(ID.corp, 'risk', 'buyer');
    expect([q.group, q.total]).toEqual(['corporate', 1]);
    expect((await t.open(ID.corp, await t.deal(ID.corp, ID.co1), 'risk')).method).toBe('Plan');
    expect((await t.one(`SELECT kind FROM public.plan_usage`)).kind).toBe('report:buyer:risk');
    expect((await t.quote(ID.corp, 'risk', 'buyer')).method).toBe('Manual');
    const c = await t.quote(ID.control, 'risk', 'buyer');
    expect([c.group, c.left]).toEqual(['control', 5]);
  });

  it('without an active NDA, nobody can open it', async () => {
    const t = await reportDb();
    await t.putOnCorporate(ID.control, ID.corp);
    for (const who of [ID.control, ID.corp, ID.buyer]) await expect(t.open(who, await t.deal(who, ID.co1, false), 'statements')).rejects.toThrow('An approved active NDA is required');
  });

  it('a seller, buyer or advisor not on a corporate plan cannot pass the new checks', async () => {
    const t = await reportDb();
    await t.sides('control', 'statements', { buyerUnlimited: true, sellerUnlimited: true });
    for (const who of [ID.seller, ID.advisor]) await expect(t.open(who, await t.deal(who, ID.co1), 'statements')).rejects.toThrow('An approved active NDA is required');
    expect((await t.quote(ID.buyer, 'statements', 'buyer')).group).toBe('plan');
    expect((await t.quote(ID.plainAdmin, 'statements', 'seller')).group).toBe('plan');
    await expect(t.order(ID.advisor, ID.co1, 'financials')).rejects.toThrow('Not your company');
  });

  it('the signed-in account must be the one opening', async () => {
    const t = await reportDb();
    const p = await t.deal(ID.control, ID.co1);
    await t.as(ID.buyer);
    await expect(t.one(`SELECT public.reports_open_plan($1,$2,'statements','statements')`, [ID.control, p])).rejects.toThrow('Not your account');
  });

  it('only a Control Admin can put an account on Corporate; nobody goes on the Control row', async () => {
    const t = await reportDb();
    await expect(t.putOnCorporate(ID.buyer, ID.corp)).rejects.toThrow('Only an Admin');
    await expect(t.putOnCorporate(ID.plainAdmin, ID.corp)).rejects.toThrow('Only an Admin');
    await expect(t.db.query(`INSERT INTO public.subscriptions(user_id,plan_id) VALUES ($1,$2)`, [ID.corp, await t.plan('corporate')])).rejects.toThrow('Only an Admin');
    await expect(t.db.query(`INSERT INTO public.subscriptions(user_id,plan_id) VALUES ($1,$2)`, [ID.buyer, await t.plan('control')])).rejects.toThrow('No account can be put on the Control settings');
    await expect(t.putOnCorporate(ID.control, ID.control)).rejects.toThrow('Control accounts use Control settings');
    await t.putOnCorporate(ID.control, ID.corp);
    await expect(t.db.query(`DELETE FROM public.subscriptions WHERE user_id=$1`, [ID.corp])).rejects.toThrow('Only an Admin');
  });

  it('Control free-time orders do not use up its seller numbers', async () => {
    const t = await reportDb();
    await t.sides('control', 'statements', { seller: 1 });
    await t.db.exec(`UPDATE public.report_prices SET price_type='free', free_for_control=true WHERE report_key='statements'`);
    const o = await t.order(ID.control, ID.co1, 'financials');
    expect([o.method, o.via]).toEqual(['Free period', 'control']);
    await t.db.exec(`UPDATE public.report_prices SET price_type='paid' WHERE report_key='statements'`);
    const q = await t.quote(ID.control, 'statements', 'seller');
    expect([q.method, q.left]).toEqual(['Plan', 1]);
  });

  it('an account cannot put itself on Corporate by writing its own subscription', async () => {
    const t = await reportDb();
    const corp = await t.plan('corporate');
    await t.as(ID.buyer);
    await expect(t.db.query(`INSERT INTO public.subscriptions(user_id,plan_id) VALUES ($1,$2)`, [ID.buyer, corp])).rejects.toThrow('Only an Admin');
    await expect(t.db.query(`SELECT public.admin_set_corporate_plan($1,$2)`, [ID.buyer, corp])).rejects.toThrow('Only an Admin');
    await t.as(null);
    await t.db.query(`INSERT INTO public.subscriptions(user_id,plan_id) VALUES ($1,$2)`, [ID.buyer, ID.buyerPlan]);
    await t.as(ID.buyer);
    await expect(t.db.query(`UPDATE public.subscriptions SET plan_id=$1 WHERE user_id=$2`, [corp, ID.buyer])).rejects.toThrow('Only an Admin');
    await t.as(null);
    expect((await t.one(`SELECT plan_id FROM public.subscriptions WHERE user_id=$1`, [ID.buyer])).plan_id).toBe(ID.buyerPlan);
  });

  it('checkout and other server writes cannot move an account onto Corporate either', async () => {
    const t = await reportDb();
    const corp = await t.plan('corporate');
    await t.db.query(`INSERT INTO public.subscriptions(user_id,plan_id) VALUES ($1,$2)`, [ID.buyer, ID.buyerPlan]);
    await expect(t.db.query(`INSERT INTO public.subscriptions(user_id,plan_id) VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET plan_id=excluded.plan_id`, [ID.buyer, corp])).rejects.toThrow('Only an Admin');
  });

  it("Control's orders and openings are marked so revenue and order counts can leave them out", async () => {
    const t = await reportDb();
    await t.order(ID.control, ID.co1, 'financials');
    await t.order(ID.seller, ID.co1, 'risk');
    const counted = await t.db.query<any>(`SELECT kind FROM public.report_orders WHERE via IS NULL`);
    expect(counted.rows.map(r => r.kind)).toEqual(['risk']);
  });

  it('the two plans start with no account and every setting off', async () => {
    const t = await reportDb();
    expect(Number((await t.one(`SELECT count(*) n FROM public.subscriptions`)).n)).toBe(0);
    expect(await t.one(`SELECT bool_or(free_for_corporate) c, bool_or(free_for_control) k FROM public.report_prices`)).toEqual({ c: false, k: false });
    expect(await t.one(`SELECT status, price_thb, term_months FROM public.plans WHERE key='corporate'`)).toEqual({ status: 'hidden', price_thb: null, term_months: 12 });
  });
});

describe('Control and Corporate wording and settings', () => {
  it('Control says "Free for Control", with Thai and no limit', () => {
    expect(planFreeText({ group: 'control', left: 1, total: 2 }, en)).toBe('Free for Control · 1 of 2 left this quarter');
    expect(planFreeText({ group: 'control', unlimited: true, left: null, total: null }, th)).toBe('ฟรีสำหรับ Control · ไม่จำกัด');
    expect(planFreeText({ group: 'corporate', unlimited: true, left: null, total: null }, en)).toBe('Free with your plan · no limit');
  });
  const d: ReportDraft = { report_key: 'statements', price_type: 'free', price_thb: 10000, free_until: null, free_for_sellers: true, free_for_buyers: true, free_for_control: true, updated_at: '', updated_by: null, allowances: {}, sides: { k: NO_SIDES }, noEnd: true };
  it('the green summary names the ticked groups', () => { expect(freeWho(d)).toBe('sellers, buyers and Control'); });
  it('Control alone is enough for a free time', () => { expect(reportErrors({ ...d, free_for_sellers: false, free_for_buyers: false }).roles).toBeUndefined(); });
  it('side changes show in Review changes', () => {
    const next = { ...d, sides: { k: { ...NO_SIDES, buyerUnlimited: true } } };
    expect(reportDiff(d, next, [{ id: 'k', name: 'Control', role: 'control' }])).toEqual([{ label: 'Free · Control · as a buyer', old: '0 a quarter', new: 'Unlimited' }]);
  });
});
