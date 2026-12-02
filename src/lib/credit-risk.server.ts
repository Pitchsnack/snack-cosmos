import { buildCreditReport, CREDIT_LINES, type CreditInput, type CreditReport } from './credit-risk';

const CODES = Object.values(CREDIT_LINES).map(l => l.code);

/** Reads the stored register lines (the same rows Financial statements and Company risk read). */
export async function creditInputs(sb: any, companyId: string): Promise<{ input: CreditInput[]; dataDate: string | null }> {
  const [inc, pos, fs] = await Promise.all([
    sb.from('income_statement_items').select('fiscal_year,item_code,amount').eq('startup_id', companyId).in('item_code', CODES),
    sb.from('financial_position_items').select('fiscal_year,item_code,amount').eq('startup_id', companyId).in('item_code', CODES),
    sb.from('financial_statements').select('retrieved_at,created_at').eq('startup_id', companyId),
  ]);
  if (inc.error || pos.error || fs.error) throw new Error('Register data could not be loaded');
  const by = new Map<number, Record<string, number | null>>();
  for (const r of [...(inc.data ?? []), ...(pos.data ?? [])]) { const v = by.get(r.fiscal_year) ?? {}; v[r.item_code] = r.amount == null ? null : Number(r.amount); by.set(r.fiscal_year, v); }
  const dataDate = (fs.data ?? []).map((f: any) => f.retrieved_at ?? f.created_at).filter(Boolean).sort().at(-1) ?? null;
  return { input: [...by.entries()].map(([year, values]) => ({ year, values })), dataDate };
}

/** Builds Credit risk from stored data; when `save`, stores it as the company's credit record (ready status kept). */
export async function makeCreditReport(sb: any, companyId: string, save: boolean): Promise<{ report: CreditReport } | { missing: string }> {
  const { input, dataDate } = await creditInputs(sb, companyId);
  const r = buildCreditReport(input, dataDate);
  if ('missing' in r || !save) return 'missing' in r ? r : { report: r };
  const { data: cur } = await sb.from('company_report_records').select('status,content').eq('company_id', companyId).eq('report_key', 'credit').maybeSingle();
  if (cur?.content && JSON.stringify(cur.content) === JSON.stringify(r)) return { report: r }; // same data, same record
  const row = { company_id: companyId, report_key: 'credit', status: cur?.status === 'ready' ? 'ready' : 'generated', generated_at: new Date().toISOString(), content: r, source_filed_on: dataDate ? dataDate.slice(0, 10) : null };
  const { error } = await sb.from('company_report_records').upsert(row, { onConflict: 'company_id,report_key' });
  if (error) throw new Error('Credit risk could not be saved');
  return { report: r };
}
