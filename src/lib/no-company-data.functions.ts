import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { thaiCompanyNumber, validCompanyNumber } from "./company-data-publishing";
export type NoCompanyDataRow = { id: string; kind: "startup" | "investor" | "firm"; name: string; ref: string; reg: string; confirmed: string; valid: boolean };
const sortKey = (row: NoCompanyDataRow) => `${row.confirmed}|${row.kind}|${row.id}`;
/** Streams capped batches; only the newest 25 matching rows are retained in memory. */
export const listNoCompanyData = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(d => z.object({ before: z.string().optional() }).parse(d)).handler(async ({ context, data }) => {
  const [{ data: control }, { data: role }] = await Promise.all([context.supabase.rpc("is_control", { _user_id: context.userId }), context.supabase.rpc("account_role_of", { _uid: context.userId })]);
  if (!control || role !== "admin") throw new Error("Control Admin only");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin as any;
  const rows: NoCompanyDataRow[] = []; let total = 0, remaining = 0;
  const sources = [
    { table: "hidden_profiles", columns: "id,startup_id,ref_no,published_at,decided_at,startups!inner(startup_name,registered_number)", status: "approval_status", values: ["live", "live_edits_pending"], map: (r: any) => ({ id: r.startup_id, kind: "startup" as const, name: r.startups.startup_name, ref: r.ref_no, reg: r.startups.registered_number, confirmed: r.decided_at ?? r.published_at }) },
    { table: "buyer_profiles", columns: "id,investor_id,ref_no,decided_at,live_since,buyer_relation,investors!inner(investor_name,registration_no)", status: "approval_status", values: ["approved"], map: (r: any) => r.buyer_relation === "individual" ? null : ({ id: r.investor_id, kind: "investor" as const, name: r.investors.investor_name, ref: r.ref_no, reg: r.investors.registration_no, confirmed: r.decided_at ?? r.live_since }) },
    { table: "advisor_firms", columns: "id,name,ref_no,registration_no,verified_at", status: "advisor_verification", values: ["verified"], map: (r: any) => ({ id: r.id, kind: "firm" as const, name: r.name, ref: r.ref_no, reg: r.registration_no, confirmed: r.verified_at }) },
  ];
  for (const source of sources) {
    let after: string | null = null;
    for (;;) {
      let q = sb.from(source.table).select(source.columns).in(source.status, source.values).order("id").limit(100);
      if (after) q = q.gt("id", after);
      const { data: batch, error } = await q;
      if (error) throw new Error("Confirmed companies could not be loaded");
      if (!batch?.length) break;
      const candidates = batch.map(source.map).filter(Boolean).map((row: any) => ({ ...row, reg: thaiCompanyNumber(row.reg) })).filter((row: any) => row.reg);
      const { data: stored, error: storeError } = candidates.length ? await sb.from("dbd_company_records").select("registration_number").in("registration_number", [...new Set(candidates.map((r: any) => r.reg))]) : { data: [], error: null };
      if (storeError) throw new Error("Stored company data could not be checked");
      const numbers = new Set((stored ?? []).map((r: any) => r.registration_number));
      for (const candidate of candidates) {
        if (numbers.has(candidate.reg)) continue;
        total++;
        const row: NoCompanyDataRow = { ...candidate, name: candidate.name ?? "Company", ref: candidate.ref ?? "—", confirmed: candidate.confirmed ?? "", valid: validCompanyNumber(candidate.reg) };
        if (data.before && sortKey(row) >= data.before) continue;
        remaining++;
        rows.push(row); rows.sort((a, b) => sortKey(b).localeCompare(sortKey(a))); if (rows.length > 25) rows.pop();
      }
      after = batch[batch.length - 1]?.id ?? null; if (!after) break;
    }
  }
  return { rows, total, next: remaining > rows.length && rows.length ? sortKey(rows[rows.length - 1]!) : null };
});
