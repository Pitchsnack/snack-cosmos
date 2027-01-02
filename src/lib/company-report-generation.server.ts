import type { SupabaseClient } from "@supabase/supabase-js";
import { thaiCompanyNumber } from "./company-data-publishing";
import { HUB_NAMES, type HubKey } from "./reports-hub";
import { produceSellerReports, withBuyerCompanies } from "./dbd-store.server";

/** Stored data only. This module never imports or invokes a register fetch. */
export async function prepareStoredCompanyReports(
  context: { supabase: unknown; userId: string },
  sb: SupabaseClient,
  reg: string,
  ids: string[],
  actor: string,
) {
  const { data: token, error } = await sb.rpc("company_report_run_start", {
    _reg: reg,
    _actor: actor,
  });
  if (error) throw new Error("Report making could not be started");
  let outcomes: Record<string, string[]> = {};
  try {
    const companies = await withBuyerCompanies(sb, reg, ids);
    outcomes = await produceSellerReports(context, sb, companies, actor);
    const { error: finishError } = await sb.rpc("company_report_run_finish", {
      _reg: reg,
      _run: token,
      _outcomes: outcomes,
      _error: null,
    });
    if (finishError) throw new Error("Report completion could not be saved");
    await sb
      .from("dbd_extraction_jobs")
      .update({ report_error: null })
      .eq("registration_number", reg)
      .eq("status", "complete");
    return outcomes;
  } catch (e) {
    await sb.rpc("company_report_run_finish", {
      _reg: reg,
      _run: token,
      _outcomes: outcomes,
      _error: "The data is stored, but report making failed. Try again using the stored data.",
    });
    throw e;
  }
}

export async function publicationData(
  sb: SupabaseClient,
  kind: "startup" | "investor" | "advisor",
  id: string,
) {
  const table =
    kind === "startup" ? "startups" : kind === "investor" ? "investors" : "advisor_firms";
  const column = kind === "startup" ? "registered_number" : "registration_no";
  const { data: company, error } = await sb
    .from(table)
    .select(column as "*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error("Company registration could not be checked");
  if (!company) throw new Error("Company not found");
  const reg = thaiCompanyNumber(company[column]);
  if (!reg)
    return { reg: null, stored: false, running: false, error: null, unavailable: [] as string[] };
  const [
    { data: store, error: storeError },
    { data: run, error: runError },
    { data: extraction, error: extractionError },
  ] = await Promise.all([
    sb
      .from("dbd_company_records")
      .select("registration_number")
      .eq("registration_number", reg)
      .maybeSingle(),
    sb
      .from("company_report_runs")
      .select("status,outcomes,error_message,started_at")
      .eq("registration_number", reg)
      .maybeSingle(),
    sb
      .from("dbd_extraction_jobs")
      .select("id")
      .eq("registration_number", reg)
      .in("status", ["queued", "running"])
      .limit(1)
      .maybeSingle(),
  ]);
  if (storeError || runError || extractionError)
    throw new Error("Stored company data could not be checked");
  const expected: HubKey[] = ["verification", "statements", "pnl", "risk", "valuation", "credit"];
  let outcomeCompany = id;
  if (kind === "investor" && run?.status === "complete") {
    const { data: hidden, error: hiddenError } = await sb
      .from("startups")
      .select("id")
      .eq("buyer_company_reg", reg)
      .maybeSingle();
    if (hiddenError) throw new Error("Buyer company reports could not be checked");
    outcomeCompany = hidden?.id ?? id;
  }
  const ownOutcomes = run?.outcomes?.[outcomeCompany];
  const made = new Set<string>(Array.isArray(ownOutcomes) ? ownOutcomes : []);
  const running =
    !!extraction ||
    (["queued", "running"].includes(run?.status) &&
      Date.now() - Date.parse(run?.started_at) < 10 * 60_000);
  const failed =
    run?.status === "failed" || (["queued", "running"].includes(run?.status) && !running);
  return {
    reg,
    stored: !!store,
    running,
    error: failed
      ? (run?.error_message ?? "Report making did not finish. Try again using the stored data.")
      : null,
    unavailable:
      kind === "advisor" || run?.status !== "complete"
        ? []
        : expected.filter((key) => !made.has(key)).map((key) => HUB_NAMES[key]),
  };
}
export async function assertPublicationData(
  context: { supabase: unknown; userId: string },
  sb: SupabaseClient,
  kind: "startup" | "investor" | "advisor",
  id: string,
  bypass: boolean,
  individual = false,
) {
  if (individual) return false;
  const data = await publicationData(sb, kind, id);
  if (data.running)
    throw new Error("Company data is still being extracted or reports are being made");
  if (data.reg && bypass) return true;
  if (data.reg && !data.stored)
    throw new Error(
      "Company data hasn't been extracted. Choose Publish without data to publish anyway.",
    );
  if (data.reg && data.stored && kind !== "advisor") {
    if (kind === "startup") {
      const { error } = await sb.rpc("dbd_link_startup", { _actor: context.userId, _sid: id });
      if (error) throw new Error("Stored company data could not be linked");
    }
    await prepareStoredCompanyReports(
      context,
      sb,
      data.reg,
      kind === "startup" ? [id] : [],
      context.userId,
    );
  }
  return !!data.reg && !data.stored && bypass;
}
