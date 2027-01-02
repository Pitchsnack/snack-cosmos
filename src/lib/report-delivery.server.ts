import type { SupabaseClient } from "@supabase/supabase-js";
import { thaiCompanyNumber } from "./company-data-publishing";
import { HUB_NAMES, type HubKey } from "./reports-hub";

/** Every caller has already checked ownership or NDA. Only stored data is used. */
export async function makeOrderedReports(
  context: { supabase: unknown; userId: string },
  sb: SupabaseClient,
  company: string,
) {
  const { data: row, error } = await sb
    .from("startups")
    .select("registered_number")
    .eq("id", company)
    .maybeSingle();
  if (error) throw new Error("Company registration could not be checked");
  const reg = thaiCompanyNumber(row?.registered_number);
  if (!reg) throw new Error("No Thai company registration number");
  const { data: stored, error: storeError } = await sb
    .from("dbd_company_records")
    .select("registration_number")
    .eq("registration_number", reg)
    .maybeSingle();
  if (storeError) throw new Error("Stored company data could not be checked");
  if (!stored) return;
  // Finished reports are delivered first; ordering must not regenerate them.
  await deliverCompanyOrders(context, sb, company, true);
  const { data: pending, error: pendingError } = await sb
    .from("report_orders")
    .select("id")
    .eq("startup_id", company)
    .in("status", ["paid", "generated"])
    .limit(1);
  if (pendingError) throw new Error("Waiting orders could not be checked");
  if (!pending?.length) return;
  const { error: linkError } = await sb.rpc("report_link_stored_company", { _company: company });
  if (linkError) throw new Error("Stored company data could not be linked");
  const { prepareStoredCompanyReports } = await import("./company-report-generation.server");
  await prepareStoredCompanyReports(context, sb, reg, [company], context.userId);
}
export async function deliverCompanyOrders(
  context: { supabase: unknown; userId: string },
  sb: SupabaseClient,
  company: string,
  valuationReady: boolean,
) {
  let after: string | null = null;
  for (;;) {
    let query = sb
      .from("report_orders")
      .select("id,kind")
      .eq("startup_id", company)
      .in("status", ["paid", "generated"])
      .order("id")
      .limit(100);
    if (after) query = query.gt("id", after);
    const { data: orders, error } = await query;
    if (error) throw new Error("Waiting orders could not be checked");
    if (!orders?.length) break;
    for (const order of orders) {
      if (["valuation", "bundle"].includes(order.kind) && !valuationReady) continue;
      const { data: delivered, error: deliveryError } = await sb.rpc("report_deliver_auto", {
        _order: order.id,
      });
      if (deliveryError) throw new Error("The report could not be delivered");
      if (delivered?.ordered_by) await notifyAutomaticReport(sb, delivered);
    }
    after = orders[orders.length - 1]?.id ?? null;
    if (!after) break;
  }
  void context;
}
async function notifyAutomaticReport(
  sb: SupabaseClient,
  order: {
    id: string;
    startup_id: string;
    kind: HubKey | "financials" | "bundle";
    ordered_by: string;
  },
) {
  const { data: company } = await sb
    .from("startups")
    .select("startup_name,buyer_company_reg")
    .eq("id", order.startup_id)
    .maybeSingle();
  const key: HubKey =
    order.kind === "financials" || order.kind === "bundle" ? "statements" : order.kind;
  const report = HUB_NAMES[key];
  const { data: grant } = await sb
    .from("buyer_report_access")
    .select("pipeline_id")
    .eq("order_id", order.id)
    .limit(1)
    .maybeSingle();
  const link = grant?.pipeline_id
    ? "/marketplace/pipeline/all-deals"
    : `/my-reports?company=${order.startup_id}&report=${key}`;
  void link; // The in-app notification is committed with the delivery transaction.
  const { sendAlert } = await import("./email-alerts.server");
  const { data: role } = await sb.rpc("account_role_of", { _uid: order.ordered_by });
  await sendAlert({
    alert: "report_ready",
    role: role === "buyer" ? "buyer" : "seller",
    userIds: [order.ordered_by],
    vars: {
      company: company?.startup_name ?? "your company",
      report,
      companyId: order.startup_id,
      key,
    },
    refKey: order.id,
  });
}

/** Comparable-data edits retry only already-ordered valuation work, never a register fetch. */
export async function retryWaitingValuations(
  context: { supabase: SupabaseClient; userId: string },
  company?: string,
) {
  const { data: control } = await context.supabase.rpc("is_control", { _user_id: context.userId });
  if (!control) {
    if (!company) throw new Error("Admin only");
    const { data: allowed } = await context.supabase.rpc("can_access_startup", {
      _user_id: context.userId,
      _startup_id: company,
    });
    if (!allowed) throw new Error("Not your company");
    const { scopeStartupIds } = await import("./workspace-scope.server");
    if (!(await scopeStartupIds(context.userId, [company])).includes(company))
      throw new Error("Not in your workspace");
  }
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin;
  let after: string | null = null;
  for (;;) {
    let query = sb
      .from("report_orders")
      .select("id,startup_id")
      .in("kind", ["valuation", "bundle"])
      .in("status", ["paid", "generated"])
      .order("id")
      .limit(10);
    if (company) query = query.eq("startup_id", company);
    if (after) query = query.gt("id", after);
    const { data: orders, error } = await query;
    if (error) throw new Error("Waiting valuation orders could not be loaded");
    if (!orders?.length) break;
    for (const id of new Set<string>(orders.map((row: { startup_id: string }) => row.startup_id)))
      await makeOrderedReports(context, sb, id);
    after = orders[orders.length - 1]?.id ?? null;
    if (!after) break;
  }
}
