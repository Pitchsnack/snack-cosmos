// In-memory Postgres (PGlite) with stand-ins for the tables the report rules read, then the real
// Corporate/Control migration on top. Nothing here touches the live database.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const root = new URL('../../', import.meta.url).pathname;
const quarterStart = readFileSync(join(root, 'drizzle/migrations/0124_central_report_prices_and_quarters.sql'), 'utf8').split('\n').find(l => l.startsWith('CREATE OR REPLACE FUNCTION public.report_quarter_start'))!;
const migration = readFileSync(join(root, 'drizzle/migrations/0160_corporate_and_control_report_settings.sql'), 'utf8');
export const ID = { control: '00000000-0000-0000-0000-00000000c001', corp: '00000000-0000-0000-0000-00000000c002', buyer: '00000000-0000-0000-0000-00000000b001', seller: '00000000-0000-0000-0000-00000000a001', advisor: '00000000-0000-0000-0000-00000000d001', plainAdmin: '00000000-0000-0000-0000-00000000e001',
  co1: '10000000-0000-0000-0000-000000000001', co2: '10000000-0000-0000-0000-000000000002', co3: '10000000-0000-0000-0000-000000000003', buyerPlan: '20000000-0000-0000-0000-000000000001' };
const STUB = `
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT coalesce(nullif(current_setting('test.role', true), ''), 'service_role') $$;
CREATE TABLE public.users(id uuid PRIMARY KEY, account_role text);
CREATE TABLE public.control_users(id uuid PRIMARY KEY);
CREATE TABLE public.owners(user_id uuid, company uuid);
CREATE FUNCTION public.is_control(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS(SELECT 1 FROM public.control_users WHERE id=_user_id) $$;
CREATE FUNCTION public.is_account_admin(_uid uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT public.is_control(_uid) OR coalesce((SELECT account_role='admin' FROM public.users WHERE id=_uid),false) $$;
CREATE FUNCTION public.account_role_of(_uid uuid) RETURNS text LANGUAGE sql STABLE AS $$ SELECT account_role FROM public.users WHERE id=_uid $$;
CREATE FUNCTION public.verification_owner(_uid uuid,_company uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS(SELECT 1 FROM public.owners WHERE user_id=_uid AND company=_company) $$;
CREATE FUNCTION public.verification_business_due(_at timestamptz,_days int) RETURNS timestamptz LANGUAGE sql STABLE AS $$ SELECT _at + make_interval(days=>_days) $$;
CREATE TABLE public.plans(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), role text NOT NULL, key text NOT NULL, name text NOT NULL, status text NOT NULL DEFAULT 'live', sort int NOT NULL DEFAULT 0, price_type text NOT NULL, price_thb int, term_months int NOT NULL, requests_mode text NOT NULL DEFAULT 'none', badge_style text NOT NULL, card_style text NOT NULL DEFAULT 'sage', updated_at timestamptz NOT NULL DEFAULT now(), CONSTRAINT plans_role_check CHECK (role IN ('seller','buyer','advisor')), CONSTRAINT plans_role_key_key UNIQUE(role,key));
CREATE TABLE public.plan_reports(plan_id uuid REFERENCES public.plans(id), report_key text, mode text NOT NULL, per_term int, free_per_quarter int NOT NULL DEFAULT 0, PRIMARY KEY(plan_id,report_key));
CREATE TABLE public.report_prices(report_key text PRIMARY KEY, price_type text, price_thb numeric, free_until date, free_for_sellers boolean NOT NULL DEFAULT false, free_for_buyers boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid);
CREATE TABLE public.subscriptions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid UNIQUE, plan_id uuid REFERENCES public.plans(id), status text NOT NULL DEFAULT 'active', term_start timestamptz NOT NULL DEFAULT now(), term_end timestamptz, source text, updated_at timestamptz DEFAULT now());
CREATE TABLE public.plan_usage(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, kind text, ref text, term_start timestamptz, created_at timestamptz DEFAULT now());
CREATE TABLE public.deal_pipelines(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), startup_id uuid, buyer_user_id uuid, nda_ok boolean NOT NULL DEFAULT true);
CREATE FUNCTION public.reports_pipeline_nda(_pipeline uuid,_buyer uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS(SELECT 1 FROM public.deal_pipelines WHERE id=_pipeline AND buyer_user_id=_buyer AND nda_ok) $$;
CREATE TABLE public.report_shares(pipeline_id uuid, buyer_id uuid, revoked_at timestamptz, report_keys text[] DEFAULT '{}', financials boolean DEFAULT false, valuation boolean DEFAULT false);
CREATE TABLE public.buyer_report_access(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid, buyer_id uuid, pipeline_id uuid, report_key text, via text, opened_at timestamptz NOT NULL DEFAULT now(), last_opened_at timestamptz, order_id uuid, CONSTRAINT buyer_report_access_via_check CHECK (via IN ('plan','paid','contract','free_period')), UNIQUE(company_id,buyer_id,report_key));
CREATE TABLE public.report_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), ref text, startup_id uuid, kind text, amount numeric, currency text, status text, paid_at timestamptz, due_at timestamptz, payment_ref text, method text, ordered_by uuid, created_at timestamptz DEFAULT now());
CREATE TABLE public.verification_orders(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), company_id uuid, ordered_by uuid, amount numeric, vat numeric, total numeric, method text, status text, paid_at timestamptz, created_at timestamptz DEFAULT now());
CREATE TABLE public.company_verifications(company_id uuid PRIMARY KEY, status text, included boolean, requested_by uuid, started_at timestamptz, ready_by timestamptz);
CREATE TABLE public.company_report_records(company_id uuid, report_key text, status text, ready_by timestamptz, UNIQUE(company_id,report_key));
CREATE TABLE public.security_events(user_id uuid, event_type text, details jsonb);
CREATE TABLE public.report_price_history(report_key text, by_user uuid, summary text, changes jsonb);
CREATE FUNCTION public.report_quote(_uid uuid,_key text) RETURNS jsonb LANGUAGE sql AS $$ SELECT '{}'::jsonb $$;
`;
export async function reportDb() {
  const db = new PGlite();
  await db.exec(STUB); await db.exec(quarterStart); await db.exec(migration);
  await db.exec(`
   INSERT INTO public.users VALUES ('${ID.control}','admin'),('${ID.corp}','buyer'),('${ID.buyer}','buyer'),('${ID.seller}','seller'),('${ID.advisor}','advisor'),('${ID.plainAdmin}','admin');
   INSERT INTO public.control_users VALUES ('${ID.control}');
   INSERT INTO public.plans(id,role,key,name,price_type,term_months,badge_style) VALUES ('${ID.buyerPlan}','buyer','investor','Investor','paid',12,'sky');
   INSERT INTO public.report_prices(report_key,price_type,price_thb) VALUES ('statements','paid',10000),('risk','paid',12000),('verification','paid',4900);
   INSERT INTO public.owners VALUES ('${ID.control}','${ID.co1}'),('${ID.control}','${ID.co2}'),('${ID.control}','${ID.co3}'),('${ID.corp}','${ID.co1}'),('${ID.seller}','${ID.co1}');`);
  const as = async (uid: string | null) => { await db.exec(`SELECT set_config('test.uid','${uid ?? ''}',false), set_config('test.role','${uid ? 'authenticated' : 'service_role'}',false)`); };
  const one = async <T = any>(sql: string, params: unknown[] = []) => ((await db.query<any>(sql, params)).rows[0] ?? null) as T;
  const plan = async (key: 'corporate' | 'control') => (await one<{ id: string }>(`SELECT id FROM public.plans WHERE key=$1`, [key])).id;
  const sides = async (key: 'corporate' | 'control', report: string, v: { seller?: number; sellerUnlimited?: boolean; buyer?: number; buyerUnlimited?: boolean }) =>
    db.query(`INSERT INTO public.plan_reports(plan_id,report_key,mode,seller_free_per_quarter,seller_unlimited,buyer_free_per_quarter,buyer_unlimited) VALUES ($1,$2,'none',$3,$4,$5,$6) ON CONFLICT (plan_id,report_key) DO UPDATE SET seller_free_per_quarter=excluded.seller_free_per_quarter,seller_unlimited=excluded.seller_unlimited,buyer_free_per_quarter=excluded.buyer_free_per_quarter,buyer_unlimited=excluded.buyer_unlimited`,
      [await plan(key), report, v.seller ?? 0, !!v.sellerUnlimited, v.buyer ?? 0, !!v.buyerUnlimited]);
  const deal = async (buyer: string, company: string, nda = true) => (await one<{ id: string }>(`INSERT INTO public.deal_pipelines(startup_id,buyer_user_id,nda_ok) VALUES ($1,$2,$3) RETURNING id`, [company, buyer, nda])).id;
  const open = async (buyer: string, pipeline: string, report: string) => { await as(buyer); try { return (await one<{ r: any }>(`SELECT public.reports_open_plan($1,$2,$3,$3) r`, [buyer, pipeline, report])).r; } finally { await as(null); } };
  const order = async (uid: string, company: string, kind: string) => { await as(uid); try { return await one(`SELECT * FROM public.create_report_order($1,$2,$3,now())`, [uid, company, kind]); } finally { await as(null); } };
  const quote = async (uid: string, report: string, side: 'seller' | 'buyer') => (await one<{ q: any }>(`SELECT public.report_quote($1,$2,$3) q`, [uid, report, side])).q;
  const putOnCorporate = async (admin: string, target: string) => { await as(admin); try { await db.query(`SELECT public.admin_set_corporate_plan($1,$2)`, [target, await plan('corporate')]); } finally { await as(null); } };
  return { db, as, one, plan, sides, deal, open, order, quote, putOnCorporate };
}
