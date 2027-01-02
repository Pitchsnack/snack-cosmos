import type { HubKey } from "./reports-hub";

/**
 * Seller opens or orders a report on the deal's buyer company. Same tables and quote as the seller's own
 * orders (report_orders, plan_usage, buyer_report_access); buyer_company_open re-checks the active NDA.
 */
export async function openBuyerCompanyReport(
  ctx: { supabase: unknown; userId: string },
  pipelineId: string,
  key: HubKey,
  pay: boolean,
) {
  const { hubData, hubScope } = await import("./reports-hub.server");
  const hub = await hubData(ctx, "buyer", undefined, pipelineId, "buyer");
  if (hub.noRecord || !hub.companyId) throw new Error("No reports on this buyer");
  const row = hub.rows.find((r) => r.key === key);
  if (!row) throw new Error("Report unavailable");
  const { sb, companyId } = await hubScope(ctx, "buyer", undefined, pipelineId, "buyer");
  if (key === "credit" && row.status !== "ready") {
    const { makeCreditReport } = await import("./credit-risk.server");
    const made = await makeCreditReport(sb, companyId, true);
    if ("missing" in made) throw new Error("Not made yet");
  }
  const { data, error } = await sb.rpc("buyer_company_open", {
    _uid: ctx.userId,
    _pipeline: pipelineId,
    _company: companyId,
    _report: key,
    _pay: pay,
  });
  if (error) throw new Error(error.message);
  const { makeOrderedReports } = await import("./report-delivery.server");
  if (!["verification", "credit", "shareholders"].includes(key))
    await makeOrderedReports(ctx, sb, companyId);
  return data as { reopened: boolean; method?: string; group?: string };
}
