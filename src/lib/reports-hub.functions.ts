import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  REPORT_KEYS,
  HUB_NAMES,
  hubNdaActive,
  valuationCanGenerate,
  type HubKey,
} from "./reports-hub";
const scope = z.object({
  mode: z.enum(["buyer", "seller", "admin"]),
  companyId: z.string().uuid().optional(),
  pipelineId: z.string().uuid().optional(),
  subject: z.literal("buyer").optional(),
});
const keyed = scope.extend({ key: z.enum(REPORT_KEYS) });

export const getPipelineReportSummaries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ as: z.enum(["buyer", "seller"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { pipelineReportSummaries } = await import("./pipeline-report-summary.server");
    return pipelineReportSummaries(context, data.as);
  });

export const getReportsHub = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => scope.parse(d))
  .handler(async ({ data, context }) => {
    const { hubData } = await import("./reports-hub.server");
    return hubData(context, data.mode, data.companyId, data.pipelineId, data.subject);
  });
export const getSellerHubBuyers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<import("./reports-hub").Audience[]> => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb } = await hubScope(context, "seller", data.companyId);
    const { data: ps, error } = await sb
      .from("deal_pipelines")
      .select("*")
      .eq("startup_id", data.companyId);
    if (error) throw new Error("Buyers unavailable");
    const live = (ps ?? []).filter((p: any) => hubNdaActive(p));
    const ids = live.map((p: any) => p.buyer_user_id);
    const { data: bps } = ids.length
      ? await sb
          .from("buyer_profiles")
          .select("user_id,investor_id,is_primary,investors(investor_name,investor_type)")
          .in("user_id", ids)
      : { data: [] };
    return live.map((p: any) => {
      const bp = (p.investor_id && bps?.find((b: any) => b.investor_id === p.investor_id)) || bps?.find((b: any) => b.user_id === p.buyer_user_id && b.is_primary !== false);
      return {
        pipelineId: p.id,
        buyerId: p.buyer_user_id,
        name: bp?.investors?.investor_name ?? "Buyer",
        sub: bp?.investors?.investor_type ?? "",
        ref: null,
        contact: null,
        state: "asked" as const,
        at: p.nda_approved_at,
        openedAt: null,
      };
    });
  });
export const getHubReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => keyed.parse(d))
  .handler(async ({ data, context }) => {
    const { hubContent, hubScope, hubData } = await import("./reports-hub.server");
    if (data.subject === "buyer") {
      // Buyer report: the seller's own opening; the buyer's deal tracker and shares are untouched and the buyer isn't told.
      const { sb, companyId, p } = await hubScope(context, "buyer", undefined, data.pipelineId, "buyer");
      const result = await hubContent(context, "buyer", companyId, p.id, data.key, false, "buyer");
      const now = new Date().toISOString();
      await sb
        .from("buyer_report_access")
        .update({ last_opened_at: now })
        .eq("company_id", companyId)
        .eq("buyer_id", context.userId)
        .eq("report_key", data.key);
      const { error } = await sb.from("report_open_events").insert({
        company_id: companyId,
        pipeline_id: p.id,
        buyer_id: context.userId,
        report_key: data.key,
        via: "yours",
      });
      if (error) throw new Error("The report opening could not be logged");
      const investorId = (p as { investor_id?: string | null }).investor_id;
      if (investorId)
        await (await import("./card-views.server")).recordVerificationView(investorId, context.userId);
      return result;
    }
    const { sb, companyId, p } = await hubScope(
      context,
      data.mode,
      data.companyId,
      data.pipelineId,
    );
    const result = await hubContent(context, data.mode, companyId, data.pipelineId, data.key);
    if (data.mode === "buyer" && p) {
      const hub = await hubData(context, "buyer", companyId, p.id);
      const row = hub.rows.find((r) => r.key === data.key);
      const now = new Date().toISOString();
      if (row?.buyerState === "shared") {
        const { data: s, error } = await sb
          .from("report_shares")
          .select("id,report_opened_at")
          .eq("pipeline_id", p.id)
          .is("revoked_at", null)
          .single();
        if (error) throw new Error("Share access ended");
        const { error: openingError } = await sb
          .from("report_shares")
          .update({ report_opened_at: { ...s.report_opened_at, [data.key]: now } })
          .eq("id", s.id)
          .is("revoked_at", null);
        if (openingError) throw new Error("Report opening could not be saved");
      } else
        await sb
          .from("buyer_report_access")
          .update({ last_opened_at: now })
          .eq("company_id", companyId)
          .eq("buyer_id", context.userId)
          .eq("report_key", data.key);
      const { error: trackerError } = await sb
        .from("deal_pipelines")
        .update({ report_viewed_at: now })
        .eq("id", p.id);
      if (trackerError) throw new Error("Report tracker could not be saved");
      const listingId = (p as { hidden_profile_id?: string | null }).hidden_profile_id;
      if (listingId)
        await (await import("./card-views.server")).recordFinancialView(listingId, context.userId);
      const { error } = await sb.from("report_open_events").insert({
        company_id: companyId,
        pipeline_id: p.id,
        buyer_id: context.userId,
        report_key: data.key,
        via: row?.buyerState ?? "yours",
      });
      if (error) throw new Error("The report opening could not be logged");
    }
    return result;
  });
export const openHubWithPlan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        pipelineId: z.string().uuid(),
        key: z.enum(REPORT_KEYS),
        subject: z.literal("buyer").optional(),
        pay: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.key === "shareholders") throw new Error("Not available");
    if (data.subject === "buyer") {
      const { openBuyerCompanyReport } = await import("./buyer-company-reports.server");
      return openBuyerCompanyReport(context, data.pipelineId, data.key, !!data.pay);
    }
    const { hubData, hubScope } = await import("./reports-hub.server");
    const hub = await hubData(context, "buyer", undefined, data.pipelineId);
    const row = hub.rows.find((r) => r.key === data.key);
    if (!row) throw new Error("Report unavailable");
    const { sb, companyId } = await hubScope(context, "buyer", undefined, data.pipelineId);
    if (data.key === "credit" && row.status !== "ready") {
      const { makeCreditReport } = await import("./credit-risk.server");
      const made = await makeCreditReport(sb, companyId, true);
      if ("missing" in made) throw new Error("Not made yet");
    }
    const { data: r, error } = await sb.rpc("reports_open_plan", {
      _buyer: context.userId,
      _pipeline: data.pipelineId,
      _report: data.key,
      _plan_key: row.planKey,
      ...(data.pay ? { _pay: true } : {}),
    });
    if (error) throw new Error(error.message);
    const { makeOrderedReports } = await import("./report-delivery.server");
    if (!["verification", "credit", "shareholders"].includes(data.key))
      await makeOrderedReports(context, sb, companyId);
    return r;
  });
export const askHubReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ pipelineId: z.string().uuid(), key: z.enum(REPORT_KEYS) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb, companyId, p } = await hubScope(context, "buyer", undefined, data.pipelineId);
    const { data: existing } = await sb
      .from("report_share_requests")
      .select("id")
      .eq("company_id", companyId)
      .eq("buyer_id", context.userId)
      .eq("report_key", data.key)
      .eq("status", "open")
      .maybeSingle();
    if (existing) return { ok: true };
    const { data: r, error } = await sb
      .from("report_share_requests")
      .insert({
        company_id: companyId,
        pipeline_id: p.id,
        buyer_id: context.userId,
        report_key: data.key,
      })
      .select("id")
      .single();
    if (error) {
      if (error.code === "23505") return { ok: true };
      throw new Error("Request could not be saved");
    }
    const { sellerTeam, sendAlert } = await import("./email-alerts.server");
    const ids = await sellerTeam(companyId);
    const { data: bp } = p.investor_id
      ? await sb.from("buyer_profiles").select("investors(investor_name)").eq("investor_id", p.investor_id).maybeSingle()
      : await sb.from("buyer_profiles").select("investors(investor_name)").eq("user_id", context.userId).eq("is_primary", true).maybeSingle();
    const buyer = bp?.investors?.investor_name ?? "A buyer";
    const name = HUB_NAMES[data.key];
    const link = `/my-reports/buyer/${p.id}?report=${data.key}`;
    if (ids.length) {
      const { error: e } = await sb.from("notifications").insert(
        ids.map((user_id) => ({
          user_id,
          notification_type: "deal",
          title: `${buyer} asked you to share ${name}.`,
          message: "Open the buyer reports to share or decline.",
          link_url: link,
        })),
      );
      if (e) console.error("[reports] notification failed");
    }
    await sendAlert({
      alert: "report_share_request",
      role: "seller",
      userIds: ids,
      vars: { buyer, report: name, pipeline: p.id, key: data.key },
      refKey: r.id,
    });
    return { ok: true };
  });

export const resolveHubRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ pipelineId: z.string().uuid(), key: z.enum(REPORT_KEYS) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb } = await hubScope(context, "seller", undefined, data.pipelineId);
    const { error } = await sb
      .from("report_share_requests")
      .update({
        status: "declined",
        resolved_at: new Date().toISOString(),
        resolved_by: context.userId,
      })
      .eq("pipeline_id", data.pipelineId)
      .eq("report_key", data.key)
      .eq("status", "open");
    if (error) throw new Error("Request could not be declined");
    return { ok: true };
  });

export const saveHubShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        pipelineId: z.string().uuid(),
        keys: z.array(z.enum(REPORT_KEYS)).min(1),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { hubScope, hubData } = await import("./reports-hub.server");
    const { sb, p, companyId } = await hubScope(context, "seller", undefined, data.pipelineId);
    const { requireRole } = await import("./plan-access.server");
    const role = await requireRole(context.userId, ["seller"]);
    if (role === "admin") throw new Error("Admin cannot share or revoke reports");
    if (!hubNdaActive(p)) throw new Error("An approved active NDA is required");
    const hub = await hubData(context, "seller", companyId, p.id);
    if (data.keys.some((key) => hub.rows.find((r) => r.key === key)?.status !== "ready"))
      throw new Error("Admin must authorise the report first");
    const { data: cur } = await sb
      .from("report_shares")
      .select("id,report_keys,financials,valuation")
      .eq("pipeline_id", p.id)
      .is("revoked_at", null)
      .maybeSingle();
    const now = new Date().toISOString();
    const patch = {
      report_keys: [...new Set([...(cur?.report_keys ?? []), ...data.keys])],
      financials: !!cur?.financials || data.keys.includes("statements"),
      valuation: !!cur?.valuation || data.keys.includes("valuation"),
      updated_at: now,
      updated_by: context.userId,
    };
    const { data: s, error } = cur
      ? await sb.from("report_shares").update(patch).eq("id", cur.id).select("id").single()
      : await sb
          .from("report_shares")
          .insert({
            ...patch,
            business_id: companyId,
            buyer_id: p.buyer_user_id,
            pipeline_id: p.id,
            shared_by: context.userId,
            shared_at: now,
          })
          .select("id")
          .single();
    if (error) throw new Error("Share could not be saved");
    await sb.from("report_share_events").insert({
      share_id: s.id,
      event: cur ? "changed" : "shared",
      actor_id: context.userId,
      detail: data.keys.join(" · "),
    });
    await sb
      .from("report_share_requests")
      .update({ status: "shared", resolved_at: now, resolved_by: context.userId })
      .eq("pipeline_id", p.id)
      .in("report_key", data.keys)
      .eq("status", "open");
    await sb
      .from("deal_pipelines")
      .update({
        report_shared_at: p.report_shared_at ?? now,
      })
      .eq("id", p.id);
    if (data.keys.some((k) => !cur?.report_keys?.includes(k))) {
      await sb.from("notifications").insert({
        user_id: p.buyer_user_id,
        notification_type: "deal",
        title: "The seller shared reports with you",
        message: data.keys.map((k) => HUB_NAMES[k]).join(", "),
        link_url: "/marketplace/pipeline",
      });
      const { sendAlert } = await import("./email-alerts.server");
      await sendAlert({
        alert: "financial_report",
        role: "buyer",
        userIds: [p.buyer_user_id],
        vars: {
          "seller company": hub.company,
          "report name": data.keys.map((k) => HUB_NAMES[k]).join(", "),
        },
        refKey: s.id,
      });
    }
    return { ok: true };
  });
export const revokeHubShare = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ pipelineId: z.string().uuid(), key: z.enum(REPORT_KEYS) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb, p } = await hubScope(context, "seller", undefined, data.pipelineId);
    const { requireRole } = await import("./plan-access.server");
    if ((await requireRole(context.userId, ["seller"])) === "admin")
      throw new Error("Admin cannot share or revoke reports");
    const { data: s } = await sb
      .from("report_shares")
      .select("id,report_keys,financials,valuation")
      .eq("pipeline_id", p.id)
      .is("revoked_at", null)
      .maybeSingle();
    if (!s) return { ok: true };
    const keys = (s.report_keys ?? []).filter((k: HubKey) => k !== data.key);
    const now = new Date().toISOString();
    const fin = data.key === "statements" ? false : s.financials;
    const val = data.key === "valuation" ? false : s.valuation;
    const { error } = await sb
      .from("report_shares")
      .update({
        report_keys: keys,
        financials: fin,
        valuation: val,
        ...(!keys.length && !fin && !val ? { revoked_at: now, revoked_by: context.userId } : {}),
        updated_at: now,
        updated_by: context.userId,
      })
      .eq("id", s.id);
    if (error) throw new Error("Access could not be revoked");
    await sb.from("report_share_events").insert({
      share_id: s.id,
      event: "changed",
      actor_id: context.userId,
      detail: `Stopped sharing ${data.key}`,
    });
    return { ok: true };
  });
export const queueHubReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ companyId: z.string().uuid(), key: z.enum(REPORT_KEYS) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb } = await hubScope(context, "admin", data.companyId);
    if (data.key === "shareholders") throw new Error("Not available");
    // Financial generation is performed by the existing import/save actions in the client. For analyst-only reports, queue real work, never claim a generated record.
    const { data: cur } = await sb
      .from("company_report_records")
      .select("id,status,content")
      .eq("company_id", data.companyId)
      .eq("report_key", data.key)
      .maybeSingle();
    if (cur?.status === "ready" || cur?.status === "generated") return { ok: true };
    const { verificationDue } = await import("./company-verification");
    const patch = {
      company_id: data.companyId,
      report_key: data.key,
      status: "in_progress",
      ready_by: verificationDue(new Date().toISOString(), 1),
    };
    const { error } = await sb
      .from("company_report_records")
      .upsert(patch, { onConflict: "company_id,report_key" });
    if (error) throw new Error("Analyst work could not be queued");
    return { ok: true, queued: true };
  });
/** Admin's Generate report for Credit risk: worked out at once from the stored register data, no analyst queue. */
export const makeHubCredit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ companyId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb } = await hubScope(context, "admin", data.companyId);
    const { makeCreditReport } = await import("./credit-risk.server");
    const r = await makeCreditReport(sb, data.companyId, true);
    if ("missing" in r)
      return {
        ok: false as const,
        message: `Can't be made: ${r.missing} isn't in the register data`,
      };
    return { ok: true as const };
  });
export const syncHubGenerated = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        companyId: z.string().uuid(),
        key: z.enum(["statements", "valuation", "pnl", "risk"]),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { hubScope } = await import("./reports-hub.server");
    const { sb } = await hubScope(context, "admin", data.companyId);
    const { data: fs } = await sb
      .from("financial_statements")
      .select("id")
      .eq("startup_id", data.companyId)
      .limit(1);
    if (!fs?.length) throw new Error("No filed financials have been saved");
    if (data.key === "valuation") {
      const { hubContent } = await import("./reports-hub.server");
      if (
        !valuationCanGenerate(
          await hubContent(context, "admin", data.companyId, undefined, "valuation", true),
        )
      )
        throw new Error(
          "Valuation needs matched peers and sufficient verified financial inputs before it can be generated",
        );
    }
    const { data: cur } = await sb
      .from("company_report_records")
      .select("status")
      .eq("company_id", data.companyId)
      .eq("report_key", data.key)
      .maybeSingle();
    if (cur?.status === "ready") return { ok: true };
    const { error } = await sb.from("company_report_records").upsert(
      {
        company_id: data.companyId,
        report_key: data.key,
        status: "generated",
        generated_at: new Date().toISOString(),
      },
      { onConflict: "company_id,report_key" },
    );
    if (error) throw new Error("Report could not be marked generated");
    const { deliverCompanyOrders } = await import("./report-delivery.server");
    await deliverCompanyOrders(context, sb, data.companyId, data.key === "valuation");
    return { ok: true };
  });
export const listHubSummaries = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ companyIds: z.array(z.string().uuid()).max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: ctl } = await context.supabase.rpc("is_control", { _user_id: context.userId });
    if (!ctl) throw new Error("Control Admin only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    if (!data.companyIds.length) return {} as Record<string, { ready: number; waiting: number }>;
    const [{ data: orders }, { data: records }, { data: vs }] = await Promise.all([
      sb
        .from("report_orders")
        .select("startup_id,kind,status")
        .in("startup_id", data.companyIds)
        .not("status", "in", "(cancelled,refunded)"),
      sb
        .from("company_report_records")
        .select("company_id,report_key,status")
        .in("company_id", data.companyIds),
      sb
        .from("company_verifications")
        .select("company_id,status")
        .in("company_id", data.companyIds),
    ]);
    return Object.fromEntries(
      data.companyIds.map((id) => {
        const ready = new Set<string>();
        const waiting = new Set<string>();
        for (const r of records ?? []) {
          if (r.company_id !== id) continue;
          if (r.status === "ready") ready.add(r.report_key);
        }
        for (const o of orders ?? []) {
          if (o.startup_id !== id) continue;
          const keys =
            o.kind === "bundle"
              ? ["statements", "valuation", "pnl"]
              : o.kind === "financials"
                ? ["statements", "pnl"]
                : [o.kind];
          for (const key of keys) {
            if (o.status === "delivered") ready.add(key);
            else waiting.add(key);
          }
        }
        if (
          (vs ?? []).some(
            (v: any) => v.company_id === id && ["certified", "needs_fix"].includes(v.status),
          )
        )
          ready.add("verification");
        return [
          id,
          { ready: ready.size, waiting: [...waiting].filter((k) => !ready.has(k)).length },
        ];
      }),
    );
  });

/** Admin › Investors Directory: the hidden buyer company behind an investor's 13-digit number (made on first need). */
export const getInvestorReportsCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ investorId: z.string().uuid(), make: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data, context }): Promise<{ hasReg: boolean; companyId: string | null }> => {
    const { data: ctl } = await context.supabase.rpc("is_control", { _user_id: context.userId });
    if (!ctl) throw new Error("Control Admin only");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    const { data: iv } = await sb
      .from("investors")
      .select("registration_no")
      .eq("id", data.investorId)
      .maybeSingle();
    const reg = String(iv?.registration_no ?? "").replace(/\D/g, "");
    if (reg.length !== 13) return { hasReg: false, companyId: null };
    if (!data.make) return { hasReg: true, companyId: null };
    const { data: made, error } = await sb.rpc("buyer_company_ensure", { _reg: reg });
    if (error) throw new Error("Buyer company unavailable");
    if (made?.created && made?.stored) {
      const { produceSellerReports } = await import("./dbd-store.server");
      await produceSellerReports(context, sb, [made.id], context.userId);
    }
    return { hasReg: true, companyId: made?.id ?? null };
  });
