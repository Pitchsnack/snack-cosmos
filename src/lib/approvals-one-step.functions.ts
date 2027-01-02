import { PROFILE_COLUMNS } from "@/lib/profile-columns";
import { createServerFn } from "@tanstack/react-start";
import { advisorRegistrationMissing } from "./advisor-firm";
import { z } from "zod";
import { buyerApprovalTextMissing, buyerListingName, buyerRegistrationMissing } from "./buyer-listing-identity";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { resetApprovalNotice } from "@/lib/approval-notices.functions";
import { TR_LIST, TR_MAX, setupLanguageOf, trBase, type TrKey, type TrRow } from "@/lib/review-translation";
import { advisorReview, buyerReview, sellerReview, waitingDays, type OneStepItem, type OneStepKind } from "@/lib/one-step.server";
import { buyerIdentityFacts, buyerIdentityValues, scanIdentityReview, sellerIdentityFacts, sellerIdentityValues } from "@/lib/identity-review";

/**
 * One-step approval: one Admin decision per profile/listing publishes AND
 * verifies it (buyers: buyer_profiles + investor_profile_verifications move
 * together; sellers: the listing goes live Certified; advisors: the firm is
 * verified and live in Browse advisors at once). Every register and decision is
 * logged to approval_events with the reasons and the note.
 */

type Ctx = { supabase: any; userId: string };
async function assertAdmin(ctx: Ctx) {
  const { data } = await ctx.supabase.rpc("is_control", { _user_id: ctx.userId });
  const { data: role } = await ctx.supabase.rpc("account_role_of", { _uid: ctx.userId });
  if (!data || role !== "admin") throw new Error("Admin only");
}
async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}
const fullName = (u: any) => (u ? [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email : null);
const firstName = (u: any) => (u?.first_name ?? "").trim() || (u?.email ?? "").split("@")[0] || "there";

async function logEvent(e: Record<string, unknown>) {
  const sb = await admin();
  await sb.from("approval_events").insert(e);
}
/** Fetch source + date of the stored DBD data, written onto Verify and publish. */
async function dbdStamp(reg: string | null | undefined) {
  const { normReg } = await import("./dbd-store.server");
  const r = normReg(reg);
  if (!r) return { dbd_source: null, dbd_retrieved_at: null };
  const { data } = await (await admin()).from("dbd_company_records").select("source, retrieved_at").eq("registration_number", r).maybeSingle();
  return { dbd_source: data?.source ?? null, dbd_retrieved_at: data?.retrieved_at ?? null };
}
async function notify(userId: string | null | undefined, title: string, message: string, link?: string) {
  if (!userId) return;
  const sb = await admin();
  await sb.from("notifications").insert({ user_id: userId, notification_type: "approval", title, message, link_url: link ?? null });
}

export const DECISION_REASONS = [
  "Company name is not correct",
  "Address is not correct",
  "Website cannot be accessed",
  "Not a corporate email address",
  "Another reason",
] as const;

/* ================================================================ translation */

function tr(key: TrKey, group: TrRow["group"], label: string, en: string | null | undefined, th: string | null | undefined, extra: Partial<TrRow> = {}): TrRow {
  return { key, group, label, en: en ?? "", th: th ?? "", max: TR_MAX[trBase(key)], ...extra };
}
function personRows(u: any): TrRow[] {
  return [
    tr("person_name", "company", "Name", [u?.first_name, u?.last_name].filter(Boolean).join(" "), u?.full_name_th, { enLocked: true }),
    tr("person_title", "company", "Position", u?.title, u?.title_th),
  ];
}
function headlineRows(draft: any, suggested: string | null, published: string | null, publishedTh: string | null, suggestedTh: string | null): TrRow[] {
  return [
    tr("published_headline", "texts", "Headline (published)", draft?.headline ?? published ?? suggested, draft?.headlineTh ?? publishedTh ?? suggestedTh),
    tr("suggested_headline", "texts", "Headline (suggested)", suggested, suggestedTh),
  ];
}
function extras(x: { person: any; draft: any; savedAt: string | null; suggestedTh: string | null; publishedTh: string | null; descriptionTh: string | null; rows: TrRow[] }) {
  return {
    translation: x.rows,
    setupLanguage: setupLanguageOf(x.person?.setup_language, x.rows),
    savedAt: x.savedAt ?? null,
    draft: x.draft && typeof x.draft === "object" ? { name: String(x.draft.name ?? ""), headline: String(x.draft.headline ?? ""), headlineTh: String(x.draft.headlineTh ?? "") } : null,
    suggestedHeadlineTh: x.suggestedTh ?? null, publishedHeadlineTh: x.publishedTh ?? null, descriptionTh: x.descriptionTh ?? null,
  };
}

/* ================================================================ queue */

export const listOneStepApprovals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();

    // ---- sellers: hidden_profiles waiting or sent back
    const { data: hps, error: hpError } = await sb.from("hidden_profiles")
      .select("id, startup_id, ref_no, code_name, description, highlights, customers_summary, deal_type, owner_stays, handover_months, asking_price_thb, asking_price_band, approval_status, submitted_at, submitted_by, decided_at, decision_note, decision_reasons, suggested_listing_name, suggested_headline, published_headline, review_checks, headline_th, description_th, highlights_th, customers_summary_th, published_headline_th, review_draft, review_saved_at, reason, reason_th")
      .in("approval_status", ["in_review", "changes_requested"]).order("submitted_at", { ascending: true });
    if (hpError) throw new Error(hpError.message);
    const stIds = [...new Set((hps ?? []).map((h: any) => h.startup_id).filter(Boolean))];
    const { data: sts } = stIds.length
      ? await sb.from("startups").select("id, startup_name, registered_name, registered_number, website_url, email, city, sector, year_founded, last_year_revenue, business_address, contact_number, startup_name_th, business_address_th, short_description, short_description_th, long_description, long_description_th, product_tags, product_tags_th, market_tags, market_tags_th, address_line1, address_city_district, company_size").in("id", stIds)
      : { data: [] };
    const stBy = new Map<string, any>((sts ?? []).map((s: any) => [s.id, s]));
    const { data: founders } = stIds.length
      ? await sb.from("startup_founders").select("id, startup_id, full_name, position, bio, bio_th, bio_story").in("startup_id", stIds).order("created_at", { ascending: true })
      : { data: [] };
    const founderBy = new Map<string, any>();
    const foundersBy = new Map<string, any[]>();
    for (const f of founders ?? []) { if (!founderBy.has(f.startup_id)) founderBy.set(f.startup_id, f); foundersBy.set(f.startup_id, [...(foundersBy.get(f.startup_id) ?? []), f]); }

    // ---- buyers: buyer_profiles waiting or sent back
    const { data: bpRows, error: bpError } = await sb.from("buyer_profiles")
      .select("user_id, ref_no, investor_id, approval_status, status, submitted_at, decided_at, decision_note, decision_reasons, suggested_listing_name, suggested_headline, published_listing_name, published_headline, description, geography, suggested_headline_th, published_headline_th, description_th, review_draft, review_saved_at, sectors, city, country, people, buyer_relation, contact_number, address, legal_name, portfolio, aum_exact")
      .in("approval_status", ["in_review", "changes_requested"]).eq("is_primary", true).order("submitted_at", { ascending: true });
    if (bpError) throw new Error(bpError.message);
    const { listAdminExtraBuyerApprovals } = await import("./buyer-approval-profile.server");
    const extraBuyers = await listAdminExtraBuyerApprovals(sb);
    const bps = [
      ...(bpRows ?? []),
      ...extraBuyers.filter((r: any) => ["in_review", "changes_requested"].includes(r.p.approval_status)).map((r: any) => ({ ...r.p, __key: r.key })),
    ];
    const invIds = [...new Set((bps ?? []).map((b: any) => b.investor_id).filter(Boolean))];
    const { data: invs } = invIds.length
      ? await sb.from("investors").select("id, investor_name, investor_type, country, website_url, registration_no, year_founded, email, aum_band, ticket_band, revenue_min_band, investment_focus, preferred_industries, preferred_stages, address_line1, address_line2, address_city_district, address_province_state, postal_code, investor_name_th, address_th, short_description, short_description_th, keywords, keywords_th").in("id", invIds)
      : { data: [] };
    const invBy = new Map<string, any>((invs ?? []).map((i: any) => [i.id, i]));
    const { data: verificationRows } = invIds.length
      ? await sb.from("investor_profile_verifications").select("investor_id, status, review_checks").in("investor_id", invIds)
      : { data: [] };
    const verByInvestor = new Map<string, any>((verificationRows ?? []).map((v: any) => [v.investor_id, v]));

    // ---- advisors: firms waiting or sent back
    const { data: firms } = await sb.from("advisor_firms")
      .select(PROFILE_COLUMNS.advisor_firms).in("advisor_verification", ["pending", "more_info"]).order("verification_requested_at", { ascending: true });

    // ---- people
    const uids = new Set<string>();
    for (const h of hps ?? []) if (h.submitted_by) uids.add(h.submitted_by);
    for (const b of bps ?? []) uids.add(b.user_id);
    for (const f of firms ?? []) if (f.owner_user_id) uids.add(f.owner_user_id);
    const { data: us } = uids.size ? await sb.from("users").select("id, first_name, last_name, email, setup_language").in("id", [...uids]) : { data: [] };
    const { data: profiles } = uids.size ? await sb.from("user_profiles").select("user_id, title, phone, full_name_th, title_th").in("user_id", [...uids]) : { data: [] };
    const pBy = new Map<string, any>((profiles ?? []).map((p: any) => [p.user_id, p]));
    const uBy = new Map<string, any>((us ?? []).map((u: any) => [u.id, { ...u, ...pBy.get(u.id) }]));

    const sellers: OneStepItem[] = [];
    for (const hp of hps ?? []) {
      const st = stBy.get(hp.startup_id);
      const review = await sellerReview(sb, { ...hp, __personName: fullName(uBy.get(hp.submitted_by)), __personTitle: uBy.get(hp.submitted_by)?.title }, st, founderBy.get(hp.startup_id), (hp.review_checks ?? []) as string[]);
      sellers.push({
        kind: "seller", id: hp.id, ref: hp.ref_no, name: st?.startup_name ?? hp.code_name ?? hp.ref_no,
        type: st?.sector ?? null, place: st?.city ?? null,
        person: fullName(uBy.get(hp.submitted_by)), submittedAt: hp.submitted_at,
        decisionNote: hp.decision_note,
        sentBackAt: hp.approval_status === "changes_requested" ? hp.decided_at : null,
        chip: hp.approval_status === "changes_requested" ? "sent_back" : "waiting",
        suggestedName: hp.suggested_listing_name, suggestedHeadline: hp.suggested_headline,
        publishedName: hp.code_name, publishedHeadline: hp.published_headline, review,
        identityCount: scanIdentityReview(sellerIdentityValues(hp, st ?? {}), sellerIdentityFacts(st ?? {}, foundersBy.get(hp.startup_id) ?? [], hp)).length,
        ...extras({ person: uBy.get(hp.submitted_by), draft: hp.review_draft, savedAt: hp.review_saved_at, suggestedTh: hp.headline_th, publishedTh: hp.published_headline_th, descriptionTh: hp.description_th,
          rows: [
            tr("company_name", "company", "Company name", st?.startup_name, st?.startup_name_th),
            tr("address", "company", "Address", st?.business_address, st?.business_address_th, { multiline: true }),
            ...personRows(uBy.get(hp.submitted_by)),
            ...headlineRows(hp.review_draft, hp.suggested_headline, hp.published_headline, hp.published_headline_th, hp.headline_th),
            tr("description", "texts", "Description", hp.description, hp.description_th, { multiline: true }),
            tr("highlights", "texts", "Highlights", (hp.highlights ?? []).filter(Boolean).join("\n"), (hp.highlights_th ?? []).filter(Boolean).join("\n"), { list: true, multiline: true }),
            tr("customers", "texts", "Customer profile", hp.customers_summary, hp.customers_summary_th, { multiline: true }),
            tr("reason", "texts", "Reason for sale", hp.reason, hp.reason_th, { multiline: true }),
            tr("short_description", "texts", "Short Description", st?.short_description, st?.short_description_th, { multiline: true }),
            tr("long_description", "texts", "Long Description", st?.long_description, st?.long_description_th, { multiline: true }),
            tr("product_tags", "texts", "Product & Service Tags", (st?.product_tags ?? []).join("\n"), (st?.product_tags_th ?? []).join("\n"), { list: true, multiline: true }),
            tr("market_tags", "texts", "Market Tags", (st?.market_tags ?? []).join("\n"), (st?.market_tags_th ?? []).join("\n"), { list: true, multiline: true }),
            ...(foundersBy.get(hp.startup_id) ?? []).map((f: any, _i: number, all: any[]) => tr(`owner_bio:${f.id}`, "texts", all.length > 1 ? `About the owner · ${f.full_name ?? ""}` : "About the owner", f.bio, f.bio_th, { multiline: true })),
          ] }),
      });
    }

    const buyers: OneStepItem[] = [];
    for (const p of bps ?? []) {
      const inv = p.investor_id ? invBy.get(p.investor_id) : null;
      const ver = verByInvestor.get(p.investor_id);
      const review = await buyerReview(sb, p, inv, uBy.get(p.user_id), (ver?.review_checks ?? []) as string[]);
      buyers.push({
        kind: "buyer", id: p.__key ?? p.user_id, ref: p.ref_no ?? "—", name: inv?.investor_name ?? "Investor profile",
        type: inv?.investor_type ?? null, place: [p.city, inv?.country ?? p.country].filter(Boolean).join(" · ") || null,
        person: fullName(uBy.get(p.user_id)), submittedAt: p.submitted_at,
        decisionNote: p.decision_note,
        sentBackAt: p.approval_status === "changes_requested" ? p.decided_at : null,
        chip: p.approval_status === "changes_requested" ? "sent_back" : "waiting",
        suggestedName: buyerListingName(inv?.investor_type, p.ref_no, p.suggested_listing_name || p.published_listing_name), suggestedHeadline: p.suggested_headline || p.published_headline,
        publishedName: p.published_listing_name, publishedHeadline: p.published_headline, review,
        identityCount: scanIdentityReview(buyerIdentityValues(p), buyerIdentityFacts(p, inv ?? {})).length,
        ...extras({ person: uBy.get(p.user_id), draft: p.review_draft, savedAt: p.review_saved_at, suggestedTh: p.suggested_headline_th, publishedTh: p.published_headline_th, descriptionTh: p.description_th,
          rows: [
            tr("company_name", "company", p.buyer_relation === "individual" ? "Name" : "Company Name", inv?.investor_name, inv?.investor_name_th),
            tr("address", "company", "Address", review.card.address, inv?.address_th, { multiline: true, enLocked: !!review.card.address }),
            ...personRows(uBy.get(p.user_id)),
            ...headlineRows(p.review_draft, p.suggested_headline, p.published_headline, p.published_headline_th, p.suggested_headline_th),
            tr("description", "texts", "Description", p.description, p.description_th, { multiline: true }),
            tr("short_description", "texts", "About Company", inv?.short_description, inv?.short_description_th, { multiline: true }),
            tr("keywords", "texts", "Keywords", (inv?.keywords ?? []).join("\n"), (inv?.keywords_th ?? []).join("\n"), { list: true, multiline: true }),
          ] }),
      });
    }

    const advisors: OneStepItem[] = [];
    for (const f of firms ?? []) {
      const review = await advisorReview(sb, f, f.owner_user_id ? uBy.get(f.owner_user_id) : null, (f.review_checklist ?? []) as string[]);
      advisors.push({
        kind: "advisor", id: f.id, ref: f.ref_no, name: f.name,
        type: f.firm_type ?? null, place: [f.city, f.country].filter(Boolean).join(" · ") || null,
        person: fullName(uBy.get(f.owner_user_id)), submittedAt: f.verification_requested_at,
        decisionNote: f.more_info_note,
        sentBackAt: f.advisor_verification === "more_info" ? f.more_info_at : null,
        chip: f.advisor_verification === "more_info" ? "sent_back" : "waiting",
        suggestedName: null, suggestedHeadline: null,
        publishedName: f.name, publishedHeadline: null, review,
        ...extras({ person: f.owner_user_id ? uBy.get(f.owner_user_id) : null, draft: null, savedAt: f.review_saved_at, suggestedTh: null, publishedTh: null, descriptionTh: f.description_th,
          rows: [
            tr("company_name", "company", "Firm name", f.name, f.name_th),
            tr("address", "company", "Address", review.card.address, f.address_th, { multiline: true, enLocked: !!review.card.address }),
            ...(f.owner_user_id ? personRows(uBy.get(f.owner_user_id)) : []),
            tr("description", "texts", "Description", f.description, f.description_th, { multiline: true }),
          ] }),
      });
    }

    for (const queue of [sellers, buyers, advisors]) queue.sort((a, b) => Number(a.chip === "sent_back") - Number(b.chip === "sent_back") || (a.submittedAt ?? "").localeCompare(b.submittedAt ?? ""));
    const { data: history } = await sb.from("approval_events").select("*").order("created_at", { ascending: false }).limit(500);
    const actorIds = [...new Set((history ?? []).map((h: any) => h.actor_id).filter(Boolean))];
    const { data: actors } = actorIds.length ? await sb.from("users").select("id, first_name, last_name, email").in("id", actorIds) : { data: [] };
    const actorNames = Object.fromEntries((actors ?? []).map((u: any) => [u.id, fullName(u)]));
    const [allListings, allBuyers, allAdvisors] = await Promise.all([
      sb.from("hidden_profiles").select("id,ref_no,startups(startup_name)"),
      sb.from("buyer_profiles").select("user_id,ref_no,investors(investor_name)"),
      sb.from("advisor_firms").select("id,ref_no,name"),
    ]);
    const subject = new Map<string, string>();
    for (const x of allListings.data ?? []) { const st = Array.isArray(x.startups) ? x.startups[0] : x.startups; subject.set(`listing:${x.id}`, `${st?.startup_name ?? x.ref_no} (${x.ref_no})`); }
    for (const x of allBuyers.data ?? []) { const inv = Array.isArray(x.investors) ? x.investors[0] : x.investors; subject.set(`buyer_profile:${x.user_id}`, `${inv?.investor_name ?? x.ref_no} (${x.ref_no})`); }
    for (const r of extraBuyers) subject.set(`buyer_profile:${r.key}`, `${r.investor?.investor_name ?? r.p.ref_no} (${r.p.ref_no})`);
    for (const x of allAdvisors.data ?? []) subject.set(`advisor:${x.id}`, `${x.name} (${x.ref_no})`);
    return { sellers, buyers, advisors, history: (history ?? []).map((h: any) => ({ ...h, actor_name: actorNames[h.actor_id], subject_name: subject.get(`${h.item_type}:${h.item_id}`) ?? h.item_id })), me: context.userId };
  });

/* ================================================================ decide */

const Decide = z.object({
  kind: z.enum(["seller", "buyer", "advisor"]),
  id: z.string().uuid(),
  action: z.enum(["approve", "request_changes", "decline"]),
  publishWithoutData: z.boolean().default(false),
  publishedName: z.string().trim().max(120).optional(),
  publishedHeadline: z.string().trim().max(120).optional(),
  publishedHeadlineTh: z.string().trim().max(120).optional(),
  note: z.string().max(2000).optional(),
  reasons: z.array(z.enum(DECISION_REASONS)).max(5).optional(),
});

export const decideOneStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => Decide.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const now = new Date().toISOString();

    if (data.action === "approve" && data.kind !== "advisor") {
      const missingText = buyerApprovalTextMissing(data.publishedName, data.publishedHeadline, data.kind, data.publishedHeadlineTh);
      if (missingText) throw new Error(missingText);
    } else if (data.action !== "approve") {
      if (!data.reasons?.length) throw new Error("Choose at least one reason.");
    }

    if (data.kind === "buyer") {
      const { findBuyerApprovalProfile, updateBuyerApprovalProfile } = await import("./buyer-approval-profile.server");
      const record = await findBuyerApprovalProfile(sb, data.id);
      if (!record) throw new Error("Profile not found");
      const { p, subjectUserId, key } = record;
      const { data: u } = await sb.from("users").select("first_name, last_name, email").eq("id", subjectUserId).maybeSingle();
      const first = firstName(u);
      if (data.action !== "approve" && data.reasons?.includes("Another reason") && !data.note?.trim())
        throw new Error(`Say what the other reason is, so ${first} knows what to fix.`);

      if (data.action === "approve") {
        const { assertPublicationData } = await import("./company-report-generation.server");
        const bypass = record.investorId
          ? await assertPublicationData(
              context,
              sb,
              "investor",
              record.investorId,
              data.publishWithoutData,
              p.buyer_relation === "individual",
            )
          : false;
        const { data: inv } = record.investorId ? await sb.from("investors").select("ticket_band, investor_type").eq("id", record.investorId).maybeSingle() : { data: null };
        const publishedName = buyerListingName(inv?.investor_type, p.ref_no, data.publishedName || p.published_listing_name);
        const publishedHeadline = data.publishedHeadline?.trim() || p.published_headline || null;
        await updateBuyerApprovalProfile(sb, record, {
          approval_status: "approved", status: "live", live_since: p.live_since ?? now,
          decided_at: now, decided_by: context.userId, decision_note: null, decision_reasons: [],
          published_listing_name: publishedName, published_headline: publishedHeadline,
          published_headline_th: data.publishedHeadlineTh?.trim() || p.published_headline_th || null, review_draft: null, review_saved_at: null, updated_at: now,
        });
        // The verification moves with the profile, in the same decision.
        if (record.investorId) {
          await sb.from("investor_profile_verifications").upsert({
            investor_id: record.investorId, user_id: subjectUserId, status: "verified",
            decided_at: now, decision_note: null, decision_reasons: [], updated_at: now,
          }, { onConflict: "investor_id" });
        }
        if (!record.extra) await sb.from("user_verifications").upsert({ user_id: subjectUserId, verified_at: now, verified_by: context.userId });
        await resetApprovalNotice(sb, subjectUserId, "buyer_profile", key, now);
        await logEvent({
          item_type: "buyer_profile",
          item_id: key,
          subject_user_id: subjectUserId,
          action: "approve",
          actor_id: context.userId,
          note: bypass ? "Published without company data" : null,
          reasons: [],
          ...(await dbdStamp(record.investorId ? (await sb.from("investors").select("registration_no").eq("id", record.investorId).maybeSingle()).data?.registration_no : null)) });
        await notify(subjectUserId, "Your profile is approved", `Sellers can now find your firm as ${publishedName} in Browse investors, and you can request NDAs.`, "/marketplace/my-company");
        const { sendAlert } = await import("./email-alerts.server");
        const { bandText } = await import("@/lib/investor-bands");
        const rewrote = !!p.suggested_listing_name?.trim() && p.suggested_listing_name.trim() !== publishedName || !!p.suggested_headline?.trim() && p.suggested_headline.trim() !== publishedHeadline;
        await sendAlert({
          alert: "approved", role: "buyer", userIds: [subjectUserId],
          vars: { "listing name": publishedName, ref: p.ref_no ?? "", rewrote: rewrote ? " PitchSnack rewrote your listing name and headline." : "" },
          details: [["Listing name", publishedName], ...(publishedHeadline ? [["Headline", publishedHeadline] as [string, string]] : []), ["Verified", new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" })], ["Ticket size", bandText(inv?.ticket_band) ?? "—"]],
          refKey: `buyer_profile:${key}:approved:${now}`,
        });
        return { ok: true };
      }

      const status = data.action === "request_changes" ? "changes_requested" : "declined";
      await updateBuyerApprovalProfile(sb, record, {
        approval_status: status, decided_at: now, decided_by: context.userId,
        decision_note: data.note?.trim() || null, decision_reasons: data.reasons ?? [], updated_at: now,
      });
      if (record.investorId) {
        await sb.from("investor_profile_verifications").upsert({
          investor_id: record.investorId, user_id: subjectUserId,
          status: data.action === "request_changes" ? "more_info" : "declined",
          decided_at: now, decision_note: data.note?.trim() || null, decision_reasons: data.reasons ?? [], updated_at: now,
        }, { onConflict: "investor_id" });
      }
      await resetApprovalNotice(sb, subjectUserId, "buyer_profile", key, now);
      await logEvent({ item_type: "buyer_profile", item_id: key, subject_user_id: subjectUserId, action: data.action, actor_id: context.userId, note: data.note ?? null, reasons: data.reasons ?? [] });
      await notify(subjectUserId, data.action === "request_changes" ? "PitchSnack needs a change to your profile" : "Your PitchSnack profile was not approved", data.note ?? (data.reasons ?? []).join(" · "), "/marketplace/my-company");
      const { sendAlert } = await import("./email-alerts.server");
      await sendAlert({
        alert: data.action === "request_changes" ? "changes_requested" : "declined", role: "buyer", userIds: [subjectUserId],
        details: [["Reason", (data.reasons ?? []).map((r) => r === "Another reason" ? "Another reason (see the note)" : r).join(" · ")]],
        quote: data.note ?? null, refKey: "buyer_profile:" + key + ":" + data.action + ":" + now,
      });
      return { ok: true };
    }

    if (data.kind === "seller") {
      const { data: hp } = await sb.from("hidden_profiles").select("*").eq("id", data.id).maybeSingle();
      if (!hp) throw new Error("Listing not found");
      const { data: u } = await sb.from("users").select("first_name, last_name, email").eq("id", hp.submitted_by).maybeSingle();
      const first = firstName(u);
      if (data.action !== "approve" && data.reasons?.includes("Another reason") && !data.note?.trim())
        throw new Error(`Say what the other reason is, so ${first} knows what to fix.`);

      if (data.action === "approve") {
        const { assertPublicationData } = await import("./company-report-generation.server");
        const bypass = await assertPublicationData(
          context,
          sb,
          "startup",
          hp.startup_id,
          data.publishWithoutData,
        );

        const { data: sub } = await sb.from("listing_submissions").select("snapshot").eq("hidden_profile_id", hp.id).eq("version", hp.version).maybeSingle();
        const cover = hp.pending_cover ?? hp.cover_image_url ?? null;
        const { pickDraft } = await import("@/lib/hidden-profile");
        const pub = { ...pickDraft(hp), code_name: (data.publishedName ?? "").trim(), headline: (data.publishedHeadline ?? "").trim(), headline_th: data.publishedHeadlineTh?.trim() || (pickDraft(hp) as any).headline_th || null, cover_image_url: cover };
        const { loadIdentityReview } = await import("./identity-review.server");
        const identityReview = await loadIdentityReview(sb, "seller", hp.id);
        const { error } = await sb.from("hidden_profiles").update({
          identity_notice_count: identityReview.fixed.length,
          approval_status: "live", status: "live", live: pub,
          live_snapshot: sub?.snapshot ? { ...sub.snapshot, public: pub } : null,
          code_name: (data.publishedName ?? "").trim(), published_headline: (data.publishedHeadline ?? "").trim(),
          published_headline_th: data.publishedHeadlineTh?.trim() || null, review_draft: null, review_saved_at: null,
          cover_image_url: cover, decided_at: now, decision_note: null, decision_reasons: [], decision_fields: [],
          has_unpublished_changes: false, published_at: hp.live && hp.published_at ? hp.published_at : now, published_by: context.userId,
        }).eq("id", hp.id);
        if (error) throw new Error(error.message);
        if (hp.startup_id) {
          // Verify and publish also certifies the company and its owner.
          await sb.from("startups").update({ visibility: "Tenant", registration_verified_at: now }).eq("id", hp.startup_id);
        }
        await resetApprovalNotice(sb, hp.submitted_by, "listing", hp.id, now);
        await logEvent({
          item_type: "listing",
          item_id: hp.id,
          startup_id: hp.startup_id,
          subject_user_id: hp.submitted_by,
          version: hp.version,
          action: "approve",
          actor_id: context.userId,
          note: bypass ? "Published without company data" : null,
          ...(await dbdStamp(hp.startup_id ? (await sb.from("startups").select("registered_number").eq("id", hp.startup_id).maybeSingle()).data?.registered_number : null)) });
        await notify(hp.submitted_by, "Your listing is approved", `Buyers can now find it as ${data.publishedName} (${hp.ref_no}) in Browse listings, and you can connect with buyers.`, "/my-startups");
        const { sendAlert, sellerTeam } = await import("./email-alerts.server");
        await sendAlert({
          alert: "approved", role: "seller", userIds: [hp.submitted_by, ...(await sellerTeam(hp.startup_id))],
          vars: { "listing name": (data.publishedName ?? ""), ref: hp.ref_no ?? "", "listing code name": (data.publishedName ?? ""), rewrote: (hp.suggested_listing_name ?? "").trim() !== (data.publishedName ?? "").trim() || (hp.suggested_headline ?? "").trim() !== (data.publishedHeadline ?? "").trim() ? " PitchSnack rewrote your listing name and headline." : "" },
          details: [["Listing name", (data.publishedName ?? "")], ["Headline", (data.publishedHeadline ?? "")], ["Certified", new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" })], ["Asking price", hp.asking_price_band ?? "—"]],
          refKey: `listing:${hp.id}:v${hp.version}:approved`,
        });
        return { ok: true };
      }

      const status = data.action === "request_changes" ? "changes_requested" : "rejected";
      const { error } = await sb.from("hidden_profiles").update({
        approval_status: status, decided_at: now, decision_note: data.note?.trim() || null,
        decision_reasons: data.reasons ?? [], decision_fields: [],
      }).eq("id", hp.id);
      if (error) throw new Error(error.message);
      await resetApprovalNotice(sb, hp.submitted_by, "listing", hp.id, now);
      await logEvent({ item_type: "listing", item_id: hp.id, startup_id: hp.startup_id, subject_user_id: hp.submitted_by, version: hp.version, action: data.action === "decline" ? "reject" : "request_changes", actor_id: context.userId, note: data.note ?? null, reasons: data.reasons ?? [] });
      await notify(hp.submitted_by, data.action === "request_changes" ? "PitchSnack needs a change to your listing" : "Your PitchSnack listing was not approved", data.note ?? (data.reasons ?? []).join(" · "), "/my-startups");
      const { sendAlert, sellerTeam } = await import("./email-alerts.server");
      await sendAlert({
        alert: data.action === "request_changes" ? "changes_requested" : "declined", role: "seller",
        userIds: [hp.submitted_by, ...(await sellerTeam(hp.startup_id))],
        vars: { "listing code name": hp.code_name || hp.ref_no },
        details: [["Reason", (data.reasons ?? []).map((r) => (r === "Another reason" ? "Another reason (see the note)" : r)).join(" · ")]],
        quote: data.note ?? null, refKey: `listing:${hp.id}:v${hp.version}:${data.action}`,
      });
      return { ok: true };
    }

    // ---- advisor
    const { data: f } = await sb.from("advisor_firms").select(PROFILE_COLUMNS.advisor_firms).eq("id", data.id).maybeSingle();
    if (!f) throw new Error("Firm not found");
    const { data: u } = f.owner_user_id ? await sb.from("users").select("first_name, last_name, email").eq("id", f.owner_user_id).maybeSingle() : { data: null };
    const first = firstName(u);
    if (data.action !== "approve" && data.reasons?.includes("Another reason") && !data.note?.trim())
      throw new Error(`Say what the other reason is, so ${first} knows what to fix.`);

    if (data.action === "approve") {
      const { assertPublicationData } = await import("./company-report-generation.server");
      const bypass = await assertPublicationData(
        context,
        sb,
        "advisor",
        f.id,
        data.publishWithoutData,
      );

      const { error } = await sb.from("advisor_firms").update({
        advisor_verification: "verified", verification_reason: null, verified_at: now, verified_by: context.userId,
        assigned_admin_id: null, more_info_note: null, more_info_fields: [], review_checklist: [],
        status: "live", live_since: f.live_since ?? now,
        review_draft: null, review_saved_at: null,
        updated_at: now,
      }).eq("id", f.id);
      if (error) throw new Error(error.message);
      await resetApprovalNotice(sb, f.owner_user_id, "advisor", f.id, now);
      await logEvent({
        item_type: "advisor",
        item_id: f.id,
        subject_user_id: f.owner_user_id,
        action: "approve",
        actor_id: context.userId,
        note: bypass ? "Published without company data" : null,
        ...(await dbdStamp(f.registration_no)),
      });
      await notify(f.owner_user_id, "Your profile is approved", `Admin verified your firm and published your profile. Sellers and buyers can now find ${f.name} in Browse advisors.`, "/marketplace/my-company");
      if (f.owner_user_id) {
        const { sendAlert } = await import("./email-alerts.server");
        await sendAlert({
          alert: "approved", role: "advisor", userIds: [f.owner_user_id],
          vars: { firm: f.name, ref: f.ref_no },
          details: [["Verified", new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" })]],
          refKey: `advisor:${f.id}:approved:${now}`,
        });
      }
      return { ok: true };
    }

    const patch: Record<string, unknown> = data.action === "request_changes"
      ? { advisor_verification: "more_info", more_info_note: data.note?.trim() || null, more_info_fields: data.reasons ?? [], more_info_at: now, more_info_by: context.userId, updated_at: now }
      : { advisor_verification: "declined", decline_reason: (data.reasons ?? []).join(" · "), decline_note: data.note?.trim() || null, declined_at: now, declined_by: context.userId, verified_at: null, verified_by: null, status: f.status === "live" ? "paused" : f.status, updated_at: now };
    const { error } = await sb.from("advisor_firms").update(patch).eq("id", f.id);
    if (error) throw new Error(error.message);
    await resetApprovalNotice(sb, f.owner_user_id, "advisor", f.id, now);
    await logEvent({ item_type: "advisor", item_id: f.id, subject_user_id: f.owner_user_id, action: data.action, actor_id: context.userId, note: data.note ?? null, reasons: data.reasons ?? [] });
    await notify(f.owner_user_id, data.action === "request_changes" ? "PitchSnack needs a change to your profile" : "Your PitchSnack profile was not approved", data.note ?? (data.reasons ?? []).join(" · "), "/marketplace/my-company");
    if (f.owner_user_id) {
      const { sendAlert } = await import("./email-alerts.server");
      await sendAlert({
        alert: data.action === "request_changes" ? "changes_requested" : "declined", role: "advisor", userIds: [f.owner_user_id],
        vars: { firm: f.name },
        details: [["Reason", (data.reasons ?? []).map((r) => (r === "Another reason" ? "Another reason (see the note)" : r)).join(" · ")]],
        quote: data.note ?? null, refKey: `advisor:${f.id}:${data.action}:${now}`,
      });
    }
    return { ok: true };
  });

/* ================================================================ save without verifying */

const SaveReview = z.object({
  kind: z.enum(["seller", "buyer", "advisor"]),
  id: z.string().uuid(),
  publishedName: z.string().max(120),
  publishedHeadline: z.string().max(120),
  publishedHeadlineTh: z.string().max(120),
  texts: z.array(z.object({ key: z.string().regex(/^[a-z_]+(:[0-9a-f-]{36})?$/), en: z.string().max(6000).optional(), th: z.string().max(6000) })).max(40),
});

/** Admin › Approvals › Save: keeps the review's changes without verifying, publishing or emailing. */
export const saveOneStepReview = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => SaveReview.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const now = new Date().toISOString();
    for (const t of data.texts) {
      if (!(trBase(t.key) in TR_MAX)) throw new Error("Unknown text");
      const max = TR_MAX[trBase(t.key)];
      const parts = TR_LIST.includes(trBase(t.key)) ? [...(t.en ?? "").split("\n"), ...t.th.split("\n")] : [t.en ?? "", t.th];
      if (parts.some((x) => x.trim().length > max)) throw new Error(`Too long: ${t.key}`);
    }
    const clean = (v: string) => v.trim() || null;
    const list = (v: string) => v.split("\n").map((x) => x.trim()).filter(Boolean);
    /** Writes the Thai twin always, and the English only where it was empty. */
    async function put(table: string, match: [string, string], col: string | null, colTh: string, t: { en?: string; th: string }, asList = false) {
      const patch: Record<string, unknown> = { [colTh]: asList ? list(t.th) : clean(t.th) };
      if (col && t.en !== undefined && t.en.trim()) {
        const { data: cur } = await sb.from(table).select(col).eq(match[0], match[1]).maybeSingle();
        const v = cur?.[col];
        if (asList ? !(v ?? []).filter(Boolean).length : !String(v ?? "").trim()) patch[col] = asList ? list(t.en) : t.en.trim();
      }
      const { error } = await sb.from(table).update(patch).eq(match[0], match[1]);
      if (error) throw new Error(error.message);
    }
    const draft = { name: data.publishedName.trim(), headline: data.publishedHeadline.trim(), headlineTh: data.publishedHeadlineTh.trim() };
    let userId: string | null = null;

    if (data.kind === "seller") {
      const { data: hp } = await sb.from("hidden_profiles").select("id, startup_id, submitted_by").eq("id", data.id).maybeSingle();
      if (!hp) throw new Error("Listing not found");
      userId = hp.submitted_by;
      for (const t of data.texts) {
        if (t.key === "company_name" && hp.startup_id) await put("startups", ["id", hp.startup_id], "startup_name", "startup_name_th", t);
        if (t.key === "address" && hp.startup_id) await put("startups", ["id", hp.startup_id], "business_address", "business_address_th", t);
        if (t.key === "suggested_headline") await put("hidden_profiles", ["id", hp.id], "suggested_headline", "headline_th", t);
        if (t.key === "description") await put("hidden_profiles", ["id", hp.id], "description", "description_th", t);
        if (t.key === "highlights") await put("hidden_profiles", ["id", hp.id], "highlights", "highlights_th", t, true);
        if (t.key === "customers") await put("hidden_profiles", ["id", hp.id], "customers_summary", "customers_summary_th", t);
        if (t.key === "reason") await put("hidden_profiles", ["id", hp.id], "reason", "reason_th", t);
        if (hp.startup_id && t.key === "short_description") await put("startups", ["id", hp.startup_id], "short_description", "short_description_th", t);
        if (hp.startup_id && t.key === "long_description") await put("startups", ["id", hp.startup_id], "long_description", "long_description_th", t);
        if (hp.startup_id && t.key === "product_tags") await put("startups", ["id", hp.startup_id], "product_tags", "product_tags_th", t, true);
        if (hp.startup_id && t.key === "market_tags") await put("startups", ["id", hp.startup_id], "market_tags", "market_tags_th", t, true);
        if (t.key.startsWith("owner_bio:")) {
          const fid = t.key.slice(10);
          const { data: own } = await sb.from("startup_founders").select("id").eq("id", fid).eq("startup_id", hp.startup_id).maybeSingle();
          if (own) await put("startup_founders", ["id", fid], "bio", "bio_th", t);
        }
      }
      const { error } = await sb.from("hidden_profiles").update({ review_draft: draft, review_saved_at: now }).eq("id", hp.id);
      if (error) throw new Error(error.message);
    } else if (data.kind === "buyer") {
      const { findBuyerApprovalProfile, updateBuyerApprovalProfile } = await import("./buyer-approval-profile.server");
      const record = await findBuyerApprovalProfile(sb, data.id);
      if (!record) throw new Error("Profile not found");
      const { p } = record;
      userId = record.extra ? null : record.subjectUserId;
      const extraPatch: Record<string, unknown> = {};
      const putExtra = (col: string, colTh: string, t: { en?: string; th: string }) => {
        extraPatch[colTh] = clean(t.th);
        if (t.en !== undefined && t.en.trim() && !String(p[col] ?? "").trim()) extraPatch[col] = t.en.trim();
      };
      for (const t of data.texts) {
        if (t.key === "company_name" && record.investorId) await put("investors", ["id", record.investorId], "investor_name", "investor_name_th", t);
        if (t.key === "address" && record.investorId) await put("investors", ["id", record.investorId], "address_line1", "address_th", t);
        if (t.key === "suggested_headline") record.extra ? putExtra("suggested_headline", "suggested_headline_th", t) : await put("buyer_profiles", ["user_id", p.user_id], "suggested_headline", "suggested_headline_th", t);
        if (t.key === "description") record.extra ? putExtra("description", "description_th", t) : await put("buyer_profiles", ["user_id", p.user_id], "description", "description_th", t);
        if (t.key === "short_description" && record.investorId) await put("investors", ["id", record.investorId], "short_description", "short_description_th", t);
        if (t.key === "keywords" && record.investorId) await put("investors", ["id", record.investorId], "keywords", "keywords_th", t, true);
      }
      await updateBuyerApprovalProfile(sb, record, { ...extraPatch, review_draft: draft, review_saved_at: now });
    } else {
      const { data: f } = await sb.from("advisor_firms").select("id, owner_user_id").eq("id", data.id).maybeSingle();
      if (!f) throw new Error("Firm not found");
      userId = f.owner_user_id;
      for (const t of data.texts) {
        if (t.key === "company_name") await put("advisor_firms", ["id", f.id], "name", "name_th", t);
        if (t.key === "address") await put("advisor_firms", ["id", f.id], "addr_street", "address_th", t);
        if (t.key === "description") await put("advisor_firms", ["id", f.id], "description", "description_th", t);
      }
      const { error } = await sb.from("advisor_firms").update({ review_saved_at: now }).eq("id", f.id);
      if (error) throw new Error(error.message);
    }
    if (userId) {
      for (const t of data.texts) {
        if (t.key === "person_name") await put("user_profiles", ["user_id", userId], null, "full_name_th", t);
        if (t.key === "person_title") await put("user_profiles", ["user_id", userId], "title", "title_th", t);
      }
    }
    return { ok: true, savedAt: now };
  });

/* ================================================================ review checks */

export const markReviewCheck = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(["seller", "buyer", "advisor"]), id: z.string().uuid(), row: z.enum(["name", "address", "year", "director", "revenue", "website"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    if (data.kind === "seller") {
      const { data: hp } = await sb.from("hidden_profiles").select("review_checks").eq("id", data.id).maybeSingle();
      const next = [...new Set([...((hp?.review_checks ?? []) as string[]), data.row])];
      await sb.from("hidden_profiles").update({ review_checks: next }).eq("id", data.id);
    } else if (data.kind === "buyer") {
      const { findBuyerApprovalProfile } = await import("./buyer-approval-profile.server");
      const record = await findBuyerApprovalProfile(sb, data.id);
      if (!record?.investorId) throw new Error("Profile not found");
      const ver = await (await import("./profile-verification.server")).verificationByInvestor(sb, record.investorId, "id, review_checks");
      if (!ver) throw new Error("No verification row");
      const next = [...new Set([...((ver.review_checks ?? []) as string[]), data.row])];
      await sb.from("investor_profile_verifications").update({ review_checks: next, updated_at: new Date().toISOString() }).eq("id", ver.id);
    } else {
      const { data: f } = await sb.from("advisor_firms").select("review_checklist").eq("id", data.id).maybeSingle();
      const next = [...new Set([...((f?.review_checklist ?? []) as string[]), data.row])];
      await sb.from("advisor_firms").update({ review_checklist: next }).eq("id", data.id);
    }
    return { ok: true };
  });

export const paidReportsCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: ok } = await (context.supabase as any).rpc("is_control", { _user_id: context.userId });
    if (!ok) return 0;
    const sb = await admin();
    const { count } = await sb.from("report_orders").select("id", { count: "exact", head: true }).in("status", ["paid", "generated"]);
    return count ?? 0;
  });

/* ================================================================ register */

/** Post your profile online — buyer: profile + verification move together. */
export const registerBuyerCompany = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await admin();
    const uid = context.userId;
    // No id means the caller's own profile. An id is authorized by resolveBuyer;
    // Control can register only its own extra or another manageable Directory profile.
    const { resolveBuyer } = await import("./buyer-investor.functions");
    const r = await resolveBuyer(uid, data.id);
    if (r.directory && r.extra) throw new Error("This profile isn't yours.");
    const p = r.p;
    if (!p) throw new Error("Set up your investor profile first");
    if (p.approval_status === "in_review") return { ok: true, already: true };

    const { data: inv } = await sb.from("investors").select("investor_name, investor_type, ticket_band, preferred_stages, preferred_industries, setup_done_at, website_url, registration_no, linkedin_url, email").eq("id", r.investorId).maybeSingle();

    // Identity wording never blocks registration; Admin reviews it after submission.
    const missing = buyerRegistrationMissing(inv, p);
    if (missing.length) throw new Error(`Add ${missing.join(", ")} before registering.`);

    const now = new Date().toISOString();
    const { updateBuyerApprovalProfile } = await import("./buyer-approval-profile.server");
    await updateBuyerApprovalProfile(sb, r, {
      approval_status: "in_review", submitted_at: now, decision_note: null, decision_reasons: [], updated_at: now,
    });
    const key = r.extra ? r.investorId : r.bpUser ?? uid;
    const subjectUserId = r.bpUser ?? uid;
    const { captureIdentityBaseline } = await import("./identity-review.server");
    await captureIdentityBaseline(sb, "buyer", key);

    // The verification row goes with the profile, filled from it — no separate form.
    const { data: u } = await sb.from("users").select("email").eq("id", subjectUserId).maybeSingle();
    const domainOf = (v?: string | null) => {
      if (!v) return "";
      const s = v.includes("@") ? v.split("@")[1] : v.replace(/^https?:\/\//, "").split("/")[0];
      return s.toLowerCase().replace(/^www\./, "");
    };
    const workEmail = inv?.email || u?.email || "";
    await sb.from("investor_profile_verifications").upsert({
      investor_id: r.investorId, user_id: subjectUserId,
      company_name: inv?.investor_name ?? "", buyer_type: inv?.investor_type ?? null,
      registration_no: inv?.registration_no ?? null, website: inv?.website_url ?? null,
      linkedin: inv?.linkedin_url ?? null, work_email: workEmail,
      email_domain_match: inv?.website_url && workEmail ? domainOf(workEmail) === domainOf(inv.website_url) : null,
      status: "pending", submitted_at: now, decided_at: null, decision_note: null, decision_reasons: [], updated_at: now,
    }, { onConflict: "investor_id" });

    await logEvent({ item_type: "buyer_profile", item_id: key, subject_user_id: subjectUserId, action: p.approval_status === "draft" || !p.approval_status ? "submit" : "resubmit", actor_id: uid });
    await notify(subjectUserId, "Sent for approval", "PitchSnack checks your firm and publishes your profile together, usually within 1 business day.", "/marketplace/my-company");
    return { ok: true };
  });

/** Post your profile online — advisor: verification request replaces Submit for verification + Publish. */
export const registerAdvisorFirm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ firmId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = await admin();
    const { data: f } = await sb.from("advisor_firms").select("id, owner_user_id, name, setup_done_at, advisor_verification").eq("id", data.firmId).maybeSingle();
    if (!f) throw new Error("Firm not found");
    if (f.owner_user_id !== context.userId) throw new Error("Not your firm");
    if (f.advisor_verification === "pending") return { ok: true, already: true };
    const missing = advisorRegistrationMissing(f);
    if (missing.length) throw new Error(`Add ${missing.join(", ")} before registering.`);
    const now = new Date().toISOString();
    const { error } = await sb.from("advisor_firms").update({
      advisor_verification: "pending", verification_reason: f.advisor_verification === "unverified" ? "first_check" : "re_check",
      verification_requested_at: now, decline_reason: null, decline_note: null, declined_at: null, declined_by: null,
      more_info_note: null, more_info_fields: [], updated_at: now,
    }).eq("id", f.id);
    if (error) throw new Error(error.message);
    await logEvent({ item_type: "advisor", item_id: f.id, subject_user_id: f.owner_user_id, action: f.advisor_verification === "unverified" ? "submit" : "resubmit", actor_id: context.userId });
    await notify(f.owner_user_id, "Sent for approval", "PitchSnack checks your firm and your profile, usually within 1 business day.", "/marketplace/my-company");
    return { ok: true };
  });

export { waitingDays };
