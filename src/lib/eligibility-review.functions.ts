/* eslint-disable @typescript-eslint/no-explicit-any -- rows from the untyped service client, as in the other server readers */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { publicExpressionPreview } from "@/lib/tier1-listing";
import {
  FUNDING_KEYS,
  TAKEOVER_KEYS,
  allPass,
  buyerNotice,
  criteriaSummary,
  publicRules,
  ruleLabel,
  type Contact,
  type Criteria,
  type Decision,
  type EligibilityInfo,
  type ListingEligibility,
  type ReviewStatus,
} from "@/lib/eligibility-review";

/**
 * Eligibility review by PitchSnack. The review tables have no client policies:
 * each handler checks the caller, then reads through the server helpers, which
 * decide what that viewer may receive.
 */
const S = () => import("./eligibility-review.server");

const CriteriaIn = z.object({
  requireVerified: z.boolean(),
  buyerTypesOn: z.boolean(),
  buyerTypes: z.array(z.string().max(80)).max(12),
  minTicketOn: z.boolean(),
  minTicketBand: z.string().max(40).nullable(),
  geographyOn: z.boolean(),
  geographies: z.array(z.string().max(40)).max(6),
  excludeOn: z.boolean(),
  excludeTerms: z.string().max(2000),
  reviewerId: z.string().uuid().nullable(),
  answerDays: z.union([z.literal(3), z.literal(5)]),
});
const ClientIn = z.object({ kind: z.enum(["seller", "buyer", "advisor"]), id: z.string().uuid() });

export type ControlEligibility = {
  /** Businesses Managed by PitchSnack: the only ones with the menu item. */
  managed: string[];
  /** Businesses with the review on, and their listings. */
  on: string[];
  refs: string[];
  /** Criteria summary per client ("kind:id"). */
  summary: Record<string, string>;
};
/** Control › My Company: which businesses have the review, and each client's criteria in a line. */
export const getControlEligibility = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ControlEligibility> => {
    const s = await S();
    const sb = await s.admin();
    await s.requireControl(context.supabase, context.userId);
    const [{ data: sts }, { data: crit }] = await Promise.all([
      sb
        .from("startups")
        .select("id, eligibility_review_enabled")
        .eq("run_by", "pitchsnack")
        .is("buyer_company_reg", null)
        .is("buyer_company_ref", null),
      sb.from("client_eligibility_criteria").select("*"),
    ]);
    const on = ((sts ?? []) as any[])
      .filter((x) => x.eligibility_review_enabled)
      .map((x) => x.id as string);
    const { data: hps } = on.length
      ? await sb.from("hidden_profiles").select("ref_no").in("startup_id", on)
      : { data: [] };
    const summary: Record<string, string> = {};
    for (const c of (crit ?? []) as any[])
      summary[s.clientKey(c.client_kind, c.client_id)] = criteriaSummary(s.toCriteria(c));
    return {
      managed: ((sts ?? []) as any[]).map((x) => x.id as string),
      on,
      refs: ((hps ?? []) as any[]).map((h) => h.ref_no as string).filter(Boolean),
      summary,
    };
  });

/** Control turns the review on or off for one managed business. The database checks both again and writes the audit log. */
export const setEligibilityReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ startupId: z.string().uuid(), on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: changed, error } = await (context.supabase as any).rpc("eligibility_review_set", {
      _startup: data.startupId,
      _on: data.on,
    });
    if (error) throw new Error(error.message);
    return { changed: changed === true };
  });

export type CriteriaView = {
  criteria: Criteria;
  members: { id: string; name: string }[];
  leadId: string | null;
};
export const getEligibilityCriteria = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ClientIn.parse(d))
  .handler(async ({ data, context }): Promise<CriteriaView> => {
    const s = await S();
    const sb = await s.admin();
    await s.requireControl(context.supabase, context.userId);
    const [criteria, { data: members }, { data: lead }] = await Promise.all([
      s.criteriaFor(sb, data.kind, data.id),
      sb.from("team_members").select("id, name").is("removed_at", null).order("name"),
      sb
        .from("team_client_leads")
        .select("member_id")
        .eq("client_kind", data.kind)
        .eq("client_id", data.id)
        .limit(1)
        .maybeSingle(),
    ]);
    return {
      criteria,
      members: ((members ?? []) as any[]).map((m) => ({
        id: m.id as string,
        name: (m.name as string) ?? "",
      })),
      leadId: lead?.member_id ?? null,
    };
  });

export const saveEligibilityCriteria = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => ClientIn.extend({ criteria: CriteriaIn }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await S();
    const sb = await s.admin();
    await s.requireControl(context.supabase, context.userId);
    const c = data.criteria;
    const { error } = await sb.from("client_eligibility_criteria").upsert(
      {
        client_kind: data.kind,
        client_id: data.id,
        require_verified: c.requireVerified,
        buyer_types_enabled: c.buyerTypesOn,
        buyer_types: c.buyerTypes,
        min_ticket_enabled: c.minTicketOn,
        min_ticket_band: c.minTicketBand,
        geography_enabled: c.geographyOn,
        geographies: c.geographies,
        exclude_enabled: c.excludeOn,
        exclude_terms: c.excludeTerms,
        reviewer_member_id: c.reviewerId,
        answer_days: c.answerDays,
        updated_at: new Date().toISOString(),
        updated_by: context.userId,
      },
      { onConflict: "client_kind,client_id" },
    );
    if (error) throw new Error("The criteria could not be saved");
    return { ok: true };
  });

/** Buyer: the listings that have the review, with the rules a buyer may read and their own latest request. */
export const myListingEligibility = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<Record<string, ListingEligibility>> => {
    const s = await S();
    const sb = await s.admin();
    const [{ data: sts }, { data: mine }] = await Promise.all([
      sb
        .from("startups")
        .select("id, client_profile_kind, client_profile_id")
        .eq("eligibility_review_enabled", true)
        .eq("run_by", "pitchsnack"),
      sb
        .from("eligibility_reviews")
        .select("id, hidden_profile_id, status, submitted_at")
        .eq("buyer_user_id", context.userId)
        .order("submitted_at", { ascending: true }),
    ]);
    const startups = (sts ?? []) as any[];
    const { data: hps } = startups.length
      ? await sb
          .from("hidden_profiles")
          .select("id, startup_id, code_name, ref_no")
          .in(
            "startup_id",
            startups.map((x) => x.id),
          )
      : { data: [] };
    const missing = [
      ...new Set(((mine ?? []) as any[]).map((r) => r.hidden_profile_id as string)),
    ].filter((id) => !((hps ?? []) as any[]).some((h) => h.id === id));
    const { data: mineHps } = missing.length
      ? await sb.from("hidden_profiles").select("id, code_name, ref_no").in("id", missing)
      : { data: [] };
    const out: Record<string, ListingEligibility> = {};
    const cache = new Map<string, Criteria>();
    for (const h of (hps ?? []) as any[]) {
      const st = startups.find((x) => x.id === h.startup_id);
      if (!st) continue;
      const k = s.clientOf(st);
      const key = s.clientKey(k.kind, k.id);
      if (!cache.has(key)) cache.set(key, await s.criteriaFor(sb, k.kind, k.id));
      const c = cache.get(key)!;
      out[h.id as string] = {
        on: true,
        rules: publicRules(c),
        rulesTh: publicRules(c, true),
        days: c.answerDays,
        name: h.code_name || h.ref_no || "Listing",
        ref: h.ref_no ?? null,
        mine: null,
      };
    }
    for (const r of (mine ?? []) as any[]) {
      const id = r.hidden_profile_id as string;
      const h = ((mineHps ?? []) as any[]).find((x) => x.id === id);
      const cur = out[id] ?? {
        on: false,
        rules: [],
        rulesTh: [],
        days: 5,
        name: h?.code_name || h?.ref_no || "Listing",
        ref: h?.ref_no ?? null,
        mine: null,
      };
      out[id] = {
        ...cur,
        mine: { id: r.id, status: r.status as ReviewStatus, sentAt: r.submitted_at },
      };
    }
    return out;
  });

export type ExpressionCheck = {
  eligible: boolean;
  checks: { label: string; labelTh: string; ok: boolean }[];
  contact: Contact;
  days: number;
  /** Display-only checks: excludes the private exclusion rule and adds no permission. */
  preview?: {
    checks: { key: string; label: string; labelTh: string; ok: boolean }[];
    verified: boolean;
    dealTypes: string[];
  };
};
/** Buyer: the must-pass rules, checked straight away. Returns no excluded term. */
export const checkExpression = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ listingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<ExpressionCheck> => {
    const s = await S();
    const sb = await s.admin();
    await (await import("./plan-access.server")).requireRole(context.userId, ["buyer"]);
    const l = await s.listingOf(sb, data.listingId);
    const { isBuyerVisible } = await import("@/lib/hidden-profile");
    if (!l || !l.on || !isBuyerVisible(l.hp)) throw new Error("This listing isn't available");
    const [c, buyer] = await Promise.all([
      s.criteriaFor(sb, l.client.kind, l.client.id),
      s.buyerOf(sb, context.userId),
    ]);
    const checks = s.checksFor(c, buyer);
    return {
      eligible: allPass(checks),
      checks: checks.map((x) => ({
        label: ruleLabel(x.key, c),
        labelTh: ruleLabel(x.key, c, true),
        ok: x.ok,
      })),
      contact: buyer.contact,
      days: c.answerDays,
      preview: publicExpressionPreview(checks, c, buyer.facts.verified, buyer.dealTypes ?? []),
    };
  });

const ContactIn = z.object({
  name: z.string().trim().min(1).max(120),
  role: z.string().trim().max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(3).max(40),
  line: z.string().trim().max(80).optional(),
  prefer: z.enum(["Email", "Phone", "LINE"]).optional(),
});
/** Buyer: sign the NDA and send the expression of interest to PitchSnack. The seller is told nothing. */
export const submitExpression = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        listingId: z.string().uuid(),
        takeover: z.enum(TAKEOVER_KEYS),
        funding: z.enum(FUNDING_KEYS),
        other: ContactIn.optional(),
        consent: z.string().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const s = await S();
    const sb = await s.admin();
    const { requireRole, planAccess, valueCap, spendRequest } =
      await import("./plan-access.server");
    await requireRole(context.userId, ["buyer"]);
    const l = await s.listingOf(sb, data.listingId);
    const { isBuyerVisible } = await import("@/lib/hidden-profile");
    if (!l || !l.on || !isBuyerVisible(l.hp)) throw new Error("This listing isn't available");
    const [c, buyer] = await Promise.all([
      s.criteriaFor(sb, l.client.kind, l.client.id),
      s.buyerOf(sb, context.userId),
    ]);
    const checks = s.checksFor(c, buyer);
    if (!allPass(checks)) throw new Error("You don't meet this seller's criteria yet.");
    const [{ data: live }, { data: open }] = await Promise.all([
      sb
        .from("deal_pipelines")
        .select("id, status")
        .eq("hidden_profile_id", l.hp.id)
        .eq("buyer_user_id", context.userId),
      sb
        .from("eligibility_reviews")
        .select("id")
        .eq("hidden_profile_id", l.hp.id)
        .eq("buyer_user_id", context.userId)
        .in("status", ["pending", "more_info"])
        .limit(1),
    ]);
    if (((live ?? []) as any[]).some((p) => !["withdrawn", "declined"].includes(p.status)))
      throw new Error("You already have an NDA for this listing");
    if ((open ?? []).length) throw new Error("Your expression of interest is already under review");
    const { thbOf } = await import("@/lib/asking-price");
    const cap = valueCap(await planAccess(context.userId));
    const ask = thbOf(l.hp.live as never);
    if (cap !== null && ask != null && ask / 1_000_000 > cap)
      throw new Error("This listing is above your plan's price range");
    await spendRequest(context.userId, "nda", l.hp.id);
    const now = new Date();
    const { data: row, error } = await sb
      .from("eligibility_reviews")
      .insert({
        hidden_profile_id: l.hp.id,
        startup_id: l.startup.id,
        client_kind: l.client.kind,
        client_id: l.client.id,
        buyer_user_id: context.userId,
        investor_id: buyer.investorId,
        takeover: data.takeover,
        funding: data.funding,
        alt_contact: data.other ?? null,
        auto_checks: checks,
        nda_consent: data.consent ?? null,
        reviewer_member_id: await s.reviewerFor(sb, c, l.client.kind, l.client.id),
        answer_days: c.answerDays,
        due_at: s.addBusinessDays(now, c.answerDays).toISOString(),
        submitted_at: now.toISOString(),
      })
      .select("id, submitted_at")
      .single();
    if (error || !row) throw new Error("Your expression of interest could not be sent");
    return { id: row.id as string, sentAt: row.submitted_at as string, days: c.answerDays };
  });

export type EligibilityRows = {
  control: boolean;
  /** Rows that are not an NDA yet. Seller side: Control only. */
  rows: EligibilityInfo[];
  /** Passed buyers, by their NDA request. */
  byPipeline: Record<string, EligibilityInfo>;
  /** Buyer side only: the listing behind each of the buyer's own rows. */
  listingIds: Record<string, string>;
};
/** NDA Invitations: the eligibility part for this viewer. */
export const eligibilityRows = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ as: z.enum(["seller", "buyer"]) }).parse(d))
  .handler(async ({ data, context }): Promise<EligibilityRows> => {
    const s = await S();
    if (data.as === "seller") {
      const r = await s.sellerSide(context.userId);
      return { control: r.control, rows: r.open, byPipeline: r.byPipeline, listingIds: {} };
    }
    const r = await s.buyerSide(context.userId);
    return { control: false, rows: r.rows, byPipeline: r.byPipeline, listingIds: r.listingIds };
  });

/** Control decides: decline, ask for more information or pass to the client. */
export const decideEligibility = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        action: z.enum(["decline", "pass", "ask"]),
        note: z.string().max(2000).optional(),
        question: z.string().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const s = await S();
    const sb = await s.admin();
    await s.requireControl(context.supabase, context.userId);
    const { data: res, error } = await sb.rpc("eligibility_review_decide", {
      _id: data.id,
      _actor: context.userId,
      _action: data.action,
      _note: data.note ?? null,
      _question: data.question ?? null,
    });
    if (error) throw new Error(error.message);
    const { data: r } = await sb.from("eligibility_reviews").select("*").eq("id", data.id).single();
    const [{ data: hp }, { data: st }, buyer] = await Promise.all([
      sb
        .from("hidden_profiles")
        .select("ref_no, code_name")
        .eq("id", r.hidden_profile_id)
        .maybeSingle(),
      sb.from("startups").select("startup_name").eq("id", r.startup_id).maybeSingle(),
      s.buyerOf(sb, r.buyer_user_id, r.investor_id),
    ]);
    // The buyer only ever reads the hidden listing name.
    const listing = hp?.code_name || hp?.ref_no || "Listing";
    const notice = buyerNotice(data.action as Decision, {
      listing,
      ref: hp?.code_name ? (hp?.ref_no ?? null) : null,
      question: data.question ?? null,
    });
    const link = `/marketplace/pipeline/invitations?open=${data.action === "pass" && res?.pipeline ? res.pipeline : r.id}`;
    await sb.from("eligibility_review_messages").insert({
      review_id: r.id,
      sender_id: context.userId,
      from_team: true,
      kind: "decision",
      body: `${notice.title}\n${notice.text}`,
    });
    await sb.from("notifications").insert({
      user_id: r.buyer_user_id,
      notification_type: "deal",
      title: notice.title,
      message: notice.text,
      link_url: link,
    });
    const { sendAlert, pipelineAlert } = await import("./email-alerts.server");
    await sendAlert({
      alert:
        data.action === "decline"
          ? "eligibility_declined"
          : data.action === "pass"
            ? "eligibility_passed"
            : "eligibility_more_info",
      role: "buyer",
      userIds: [r.buyer_user_id],
      refKey: `${r.id}:${data.action}:${Date.now()}`,
      vars: {
        listing: hp?.code_name && hp?.ref_no ? `${hp.code_name} (${hp.ref_no})` : listing,
        question: data.question ?? "",
        review: data.action === "pass" && res?.pipeline ? res.pipeline : r.id,
      },
    });
    if (data.action === "pass" && res?.pipeline) {
      await pipelineAlert(res.pipeline, "nda_requested");
      const { notifySellers } = await import("./invitations.server");
      await notifySellers(
        r.startup_id,
        "New NDA request",
        "A buyer passed PitchSnack's eligibility review. Open Pipeline › NDA Invitations to review and approve the NDA.",
        `/marketplace/pipeline/invitations?open=${res.pipeline}`,
      );
    }
    return {
      action: data.action,
      notice,
      buyerName: buyer.name,
      clientName:
        (await s.clientName(sb, r.client_kind, r.client_id)) ?? st?.startup_name ?? "the client",
    };
  });

export type ChatMessage = {
  id: string;
  mine: boolean;
  team: boolean;
  kind: "message" | "decision";
  body: string;
  at: string;
};
export type EligibilityChat = {
  title: string;
  sub: string;
  note: string;
  messages: ChatMessage[];
  status: ReviewStatus;
  control: boolean;
};
async function chatAccess(userId: string, ctxSb: any, id: string) {
  const s = await S();
  const sb = await s.admin();
  const { data: r } = await sb.from("eligibility_reviews").select("*").eq("id", id).maybeSingle();
  if (!r) throw new Error("This chat is not available");
  const control = await s.isControl(ctxSb, userId);
  // Only PitchSnack and the buyer are in this chat; the seller side never is.
  if (!control && r.buyer_user_id !== userId) throw new Error("This chat is not available");
  return { s, sb, r, control };
}
/** The eligibility review chat: PitchSnack and the buyer only. */
export const eligibilityChat = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }): Promise<EligibilityChat> => {
    const { s, sb, r, control } = await chatAccess(context.userId, context.supabase, data.id);
    const [{ data: msgs }, { data: hp }] = await Promise.all([
      sb
        .from("eligibility_review_messages")
        .select("*")
        .eq("review_id", r.id)
        .order("created_at", { ascending: true }),
      sb
        .from("hidden_profiles")
        .select("ref_no, code_name")
        .eq("id", r.hidden_profile_id)
        .maybeSingle(),
    ]);
    await sb
      .from("eligibility_review_reads")
      .upsert(
        { review_id: r.id, user_id: context.userId, read_at: new Date().toISOString() },
        { onConflict: "review_id,user_id" },
      );
    const listing = hp?.code_name || hp?.ref_no || "Listing";
    const head = control
      ? {
          title: (await s.buyerOf(sb, r.buyer_user_id, r.investor_id)).name,
          sub: r.ref_no as string,
          note: "The buyer sees this as a chat with PitchSnack. Also in Messages. The client does not see it.",
        }
      : {
          title: "PitchSnack",
          sub: `Eligibility review · ${listing}${hp?.code_name && hp?.ref_no ? ` (${hp.ref_no})` : ""}`,
          note: "Only PitchSnack sees this chat. The seller does not.",
        };
    return {
      ...head,
      status: r.status as ReviewStatus,
      control,
      messages: ((msgs ?? []) as any[]).map((m) => ({
        id: m.id,
        mine: control ? !!m.from_team : !m.from_team,
        team: !!m.from_team,
        kind: m.kind,
        body: m.body,
        at: m.created_at,
      })),
    };
  });

export const sendEligibilityMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ id: z.string().uuid(), body: z.string().trim().min(1).max(4000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { sb, r, control } = await chatAccess(context.userId, context.supabase, data.id);
    const { error } = await sb.from("eligibility_review_messages").insert({
      review_id: r.id,
      sender_id: context.userId,
      from_team: control,
      kind: "message",
      body: data.body,
    });
    if (error) throw new Error("The message could not be sent");
    if (!control && r.status === "more_info") {
      // The buyer replied: the review is Control's again and the timer runs on from where it paused.
      const paused = r.paused_at ? Date.now() - Date.parse(r.paused_at) : 0;
      await sb
        .from("eligibility_reviews")
        .update({
          status: "pending",
          paused_at: null,
          due_at: new Date(Date.parse(r.due_at) + Math.max(0, paused)).toISOString(),
        })
        .eq("id", r.id)
        .eq("status", "more_info");
    }
    if (control)
      await sb.from("notifications").insert({
        user_id: r.buyer_user_id,
        notification_type: "deal",
        title: "New message from PitchSnack",
        message: "PitchSnack replied about your eligibility review.",
        link_url: `/marketplace/pipeline/invitations?open=${r.pipeline_id ?? r.id}`,
      });
    return { ok: true };
  });

export type ControlChatRow = {
  id: string;
  ref: string;
  buyerName: string;
  listing: string;
  last: string;
  at: string;
  unread: boolean;
  status: ReviewStatus;
};
/** Control › Messages: every eligibility review chat. */
export const eligibilityChats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ControlChatRow[]> => {
    const s = await S();
    const sb = await s.admin();
    if (!(await s.isControl(context.supabase, context.userId))) return [];
    const { data: msgs } = await sb
      .from("eligibility_review_messages")
      .select("review_id, body, created_at, from_team")
      .order("created_at", { ascending: false })
      .limit(500);
    const latest = new Map<string, any>();
    for (const m of (msgs ?? []) as any[]) if (!latest.has(m.review_id)) latest.set(m.review_id, m);
    if (!latest.size) return [];
    const ids = [...latest.keys()];
    const [{ data: revs }, { data: reads }] = await Promise.all([
      sb.from("eligibility_reviews").select("*").in("id", ids),
      sb
        .from("eligibility_review_reads")
        .select("review_id, read_at")
        .eq("user_id", context.userId)
        .in("review_id", ids),
    ]);
    const readAt = new Map<string, string>(
      ((reads ?? []) as any[]).map((x) => [x.review_id, x.read_at]),
    );
    const out: ControlChatRow[] = [];
    for (const r of (revs ?? []) as any[]) {
      const m = latest.get(r.id);
      const info = await s.controlInfo(sb, r);
      out.push({
        id: r.id,
        ref: r.ref_no,
        buyerName: info.control!.buyerName,
        listing: info.control!.listingName,
        last: String(m.body).split("\n")[0] ?? "",
        at: m.created_at,
        unread: !m.from_team && (!readAt.get(r.id) || readAt.get(r.id)! < m.created_at),
        status: r.status,
      });
    }
    return out.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  });
