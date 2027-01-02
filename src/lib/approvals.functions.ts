import { sellerWordingError } from './seller-listing-wording';
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { pickDraft, type HiddenDraft } from "@/lib/hidden-profile";

/**
 * Approval flow: sellers submit a snapshot (version) of both views, Admin
 * approves / requests changes / rejects; buyers submit for verification.
 * Every action is written to approval_events and notifies the user in-app.
 */

type Ctx = { supabase: any; userId: string };

async function assertAdmin(ctx: Ctx) {
  const { data, error } = await ctx.supabase.rpc("is_control", { _user_id: ctx.userId });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Admin only");
}

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

async function notify(userId: string | null | undefined, tenantId: string | null, title: string, message: string) {
  if (!userId) return;
  const sb = await admin();
  await sb.from("notifications").insert({ user_id: userId, tenant_id: tenantId, notification_type: "approval", title, message });
}

const STARTUP_COLS =
  "id, tenant_id, startup_name, registered_name, registered_number, website_url, email, city, headquarters, region, company_type, year_founded, company_size, last_year_revenue, sector, business_model, product_tags, market_tags, product_tags_th, market_tags_th, long_description, short_description, regulatory_licenses, iso_standards";

async function buildSnapshot(sb: any, startupId: string, hp: any) {
  const { data: st, error } = await sb.from("startups").select(STARTUP_COLS).eq("id", startupId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!st) throw new Error("Business not found");
  const { data: founders } = await sb.from("startup_founders").select("full_name").eq("startup_id", startupId);
  const { data: fin } = await sb.from("financial_statements").select("fiscal_year").eq("startup_id", startupId);
  const { count: photos } = await sb.from("startup_media").select("id", { count: "exact", head: true }).eq("startup_id", startupId);
  const draft = pickDraft(hp as HiddenDraft);
  const people = ((founders ?? []) as { full_name: string | null }[]).map((f) => f.full_name ?? "").filter(Boolean);
  // Legacy snapshots no longer carry user-facing identity flags. Admin uses identity-review.server.
  const findings: { field: string; term: string; reason: string }[] = [];
  return {
    public: draft,
    private: { ...st, people, financial_years: ((fin ?? []) as any[]).map((f) => f.fiscal_year), photos: photos ?? 0 },
    identity_flags: findings.map((f) => f.term),
  };
}

async function logEvent(e: Record<string, unknown>) {
  const sb = await admin();
  await sb.from("approval_events").insert(e);
}

// ---------------------------------------------------------------- seller

export const submitListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ startupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: hp, error } = await sb.from("hidden_profiles").select("*").eq("startup_id", data.startupId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!hp) throw new Error("Create the Listing view first");
    if (hp.approval_status === "in_review") throw new Error("Already in review");
    const { data: st } = await sb.from("startups").select("startup_name").eq("id", data.startupId).maybeSingle();
    if (!st?.startup_name?.trim()) throw new Error("Add the company name before you submit.");
    // Registration checks all saved wording, including unchanged legacy values.
    const { data: control } = await sb.rpc("is_control", { _user_id: context.userId });
    const listingName = control ? hp.code_name : hp.suggested_listing_name;
    if (!listingName?.trim()) throw new Error("Write a listing name.");
    if (!(hp.headline?.trim() || hp.headline_th?.trim())) throw new Error("Write a headline.");
    for (const [value, kind] of [[listingName, "name"], [hp.headline, "headline"], [hp.headline_th, "headline"], [hp.suggested_headline, "headline"]] as const) {
      const error = sellerWordingError(value, kind);
      if (error) throw new Error(error);
    }
    const snapshot = await buildSnapshot(sb, data.startupId, hp);
    // Identity wording is reviewed and fixed by Admin; it never blocks the seller.
    const version = (hp.version ?? 0) + 1;
    const { error: e2 } = await sb.from("listing_submissions").insert({
      hidden_profile_id: hp.id, startup_id: hp.startup_id, tenant_id: hp.tenant_id, version, snapshot, submitted_by: context.userId,
    });
    if (e2) throw new Error(e2.message);
    const now = new Date().toISOString();
    const { error: e3 } = await sb.from("hidden_profiles").update({
      approval_status: "in_review", version, submitted_at: now, submitted_by: context.userId, updated_by: context.userId, identity_notice_count: 0,
    }).eq("id", hp.id);
    if (e3) throw new Error(e3.message);
    const { captureIdentityBaseline } = await import("./identity-review.server");
    await captureIdentityBaseline(await admin(), "seller", hp.id);
    const action = version > 1 ? "resubmit" : "submit";
    await logEvent({ item_type: "listing", item_id: hp.id, startup_id: hp.startup_id, subject_user_id: context.userId, version, action, actor_id: context.userId });
    await notify(context.userId, hp.tenant_id, "Submitted for approval", `${hp.code_name || hp.ref_no} (v${version}) is in review. Admin usually reviews within 1 business day.`);
    return { ok: true };
  });

export const withdrawListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ startupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: hp } = await sb.from("hidden_profiles").select("id, startup_id, tenant_id, version, live, code_name").eq("startup_id", data.startupId).maybeSingle();
    if (!hp) throw new Error("Not found");
    const next = hp.live ? "live_edits_pending" : "draft";
    const { error } = await sb.from("hidden_profiles").update({ approval_status: next, updated_by: context.userId }).eq("id", hp.id);
    if (error) throw new Error(error.message);
    await logEvent({ item_type: "listing", item_id: hp.id, startup_id: hp.startup_id, subject_user_id: context.userId, version: hp.version, action: "withdraw", actor_id: context.userId });
    await notify(context.userId, hp.tenant_id, "Submission withdrawn", `${hp.code_name || hp.ref_no} is back to ${next === "draft" ? "Draft" : "Live · edits pending"}.`);
    return { ok: true };
  });

export const unpublishListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ startupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: hp } = await sb.from("hidden_profiles").select("id, startup_id, tenant_id, version, code_name").eq("startup_id", data.startupId).maybeSingle();
    if (!hp) throw new Error("Not found");
    const { error } = await sb.from("hidden_profiles").update({
      status: "draft", live: null, approval_status: "unpublished", has_unpublished_changes: false, unpublished_at: new Date().toISOString(), updated_by: context.userId,
    }).eq("id", hp.id);
    if (error) throw new Error(error.message);
    // Approval controls directory visibility; unpublishing takes it back out.
    const sbAdmin = await admin();
    await sbAdmin.from("startups").update({ visibility: "Private" }).eq("id", hp.startup_id).neq("visibility", "Private");

    await logEvent({ item_type: "listing", item_id: hp.id, startup_id: hp.startup_id, subject_user_id: context.userId, version: hp.version, action: "unpublish", actor_id: context.userId });
    await notify(context.userId, hp.tenant_id, "Listing unpublished", `${hp.code_name || hp.ref_no} is no longer visible to buyers.`);
    return { ok: true };
  });

/** User resumes a paused (unpublished) listing at once — no Admin step. The
 *  live snapshot from the last approval is restored as-is. */
export const resumeListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ listingId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { restoreApprovedListing } = await import("@/lib/resume-listing.server");
    return restoreApprovedListing(context.supabase, data.listingId, context.userId, admin, logEvent);
  });

/** Snapshot preview for the seller's confirmation dialog. */
export const getSubmissionPreview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ startupId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const sb = context.supabase as any;
    const { data: hp } = await sb.from("hidden_profiles").select("*").eq("startup_id", data.startupId).maybeSingle();
    if (!hp) throw new Error("Create the Listing view first");
    return buildSnapshot(sb, data.startupId, hp);
  });

// ---------------------------------------------------------------- admin

export const listApprovals = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { data: listings } = await sb
      .from("hidden_profiles")
      .select("id, startup_id, ref_no, code_name, cover_art, public_image_id, live, approval_status, version, submitted_at, submitted_by, assignee_id, decided_at, startups!inner(startup_name, sector, last_year_revenue, company_type)")
      .in("approval_status", ["in_review", "changes_requested"])
      .order("submitted_at", { ascending: true });
    const { data: buyers } = await sb.from("investor_profile_verifications").select("*").in("status", ["pending", "more_info"]).order("submitted_at", { ascending: true });
    const { data: history } = await sb.from("approval_events").select("*").order("created_at", { ascending: false }).limit(500);
    const userIds = new Set<string>();
    for (const l of listings ?? []) { if (l.submitted_by) userIds.add(l.submitted_by); if (l.assignee_id) userIds.add(l.assignee_id); }
    for (const b of buyers ?? []) { userIds.add(b.user_id); if (b.assignee_id) userIds.add(b.assignee_id); }
    for (const h of history ?? []) userIds.add(h.actor_id);
    const names = await userNames(sb, [...userIds]);
    const emails = await userEmails(sb, [...userIds]);
    const sids = [...new Set((history ?? []).map((h: any) => h.startup_id).filter(Boolean))];
    const startupInfo: Record<string, { name: string; code: string | null; ref: string | null }> = {};
    if (sids.length) {
      const { data: st } = await sb.from("startups").select("id, startup_name, hidden_profiles(code_name, ref_no)").in("id", sids);
      for (const x of st ?? []) { const h = Array.isArray(x.hidden_profiles) ? x.hidden_profiles[0] : x.hidden_profiles; startupInfo[x.id] = { name: x.startup_name, code: h?.code_name ?? null, ref: h?.ref_no ?? null }; }
    }
    const bids = (history ?? []).filter((h: any) => h.item_type !== "listing").map((h: any) => h.item_id);
    const buyerInfo: Record<string, any> = {};
    if (bids.length) {
      const { data: bv } = await sb.from("investor_profile_verifications").select("id, user_id, company_name, buyer_type").in("id", bids);
      for (const b of bv ?? []) buyerInfo[b.id] = b;
      Object.assign(names, await userNames(sb, (bv ?? []).map((b: any) => b.user_id)));
    }
    // Investor profiles waiting to go live in Browse investors (firm data from the linked investors row).
    // Legacy approval links identify only the account's primary buyer profile.
    const { data: profRows } = await sb.from("buyer_profiles")
      .select("user_id, ref_no, investor_id, approval_status, submitted_at, description, buyer_relation, deal_types, pof_verified_at")
      .in("approval_status", ["in_review", "changes_requested"]).eq("is_primary", true);
    const invIds = (profRows ?? []).map((r: any) => r.investor_id).filter(Boolean);
    const { data: invs } = invIds.length
      ? await sb.from("investors").select("id, investor_name, investor_type, website_url, registration_no, aum_band, ticket_band, revenue_min_band, preferred_industries, preferred_stages, investment_focus").in("id", invIds)
      : { data: [] };
    const invById = new Map((invs ?? []).map((i: any) => [i.id, i]));
    const profUids = (profRows ?? []).map((r: any) => r.user_id);
    Object.assign(names, await userNames(sb, profUids));
    const { data: profBv } = profUids.length ? await (await import("./profile-verification.server")).verificationsByUsers(sb, profUids, "status, decided_at").then((mp: Map<string, any>) => ({ data: [...mp.values()] })) : { data: [] };
    const bvByUser = new Map((profBv ?? []).map((b: any) => [b.user_id, b]));
    const profiles = (profRows ?? []).map((r: any) => {
      const inv: any = invById.get(r.investor_id);
      const row = { ...r, id: r.user_id, investor_name: inv?.investor_name ?? null, investor_type: inv?.investor_type ?? null, investor: inv ?? null, verification: bvByUser.get(r.user_id) ?? null };
      buyerInfo[row.id] ??= { id: row.id, user_id: r.user_id, company_name: row.investor_name ? `${row.investor_name} · investor profile` : "Investor profile", buyer_type: row.investor_type };
      return row;
    });
    // Latest submitted snapshot per listing powers the split-view review panel.
    const hpIds = (listings ?? []).map((l: any) => l.id);
    const snaps: Record<string, any> = {};
    if (hpIds.length) {
      const { data: subs } = await sb.from("listing_submissions").select("hidden_profile_id, version, snapshot").in("hidden_profile_id", hpIds).order("version", { ascending: false });
      for (const s of subs ?? []) {
        const cur = snaps[s.hidden_profile_id];
        if (!cur) snaps[s.hidden_profile_id] = { ...s.snapshot, version: s.version };
        else if (!cur.prev) cur.prev = s.snapshot;
      }
    }
    // "Live · edits pending" is derived from the approved snapshot, never the legacy status column.
    const listingRows = (listings ?? []).map(({ live, ...l }: any) => ({ ...l, has_live: !!live, snapshot: snaps[l.id] ?? null }));
    return { listings: listingRows, buyers: buyers ?? [], profiles, history: history ?? [], names, emails, me: context.userId, startupInfo, buyerInfo };
  });

async function userNames(sb: any, ids: string[]) {
  if (!ids.length) return {} as Record<string, string>;
  const { data } = await sb.from("users").select("id, first_name, last_name, email").in("id", ids);
  const out: Record<string, string> = {};
  for (const u of data ?? []) out[u.id] = [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email || "User";
  return out;
}

async function userEmails(sb: any, ids: string[]) {
  if (!ids.length) return {} as Record<string, string>;
  const { data } = await sb.from("users").select("id, email").in("id", ids);
  const out: Record<string, string> = {};
  for (const u of data ?? []) out[u.id] = u.email ?? "";
  return out;
}

export const pendingApprovalsCount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await (context.supabase as any).rpc("is_control", { _user_id: context.userId });
    if (!isAdmin) return 0;
    const { data: role } = await (context.supabase as any).rpc("account_role_of", { _uid: context.userId });
    if (role !== "admin") return 0;
    const sb = await admin();
    // One-step approval: one count for Sellers + Buyers + Advisors waiting.
    // Buyer profile and verification move together, so they count once.
    // Paid reports have their own menu item and count (paidReportsCount).
    const { count: a } = await sb.from("hidden_profiles").select("id", { count: "exact", head: true }).eq("approval_status", "in_review");
    const { count: d } = await sb.from("buyer_profiles").select("user_id", { count: "exact", head: true }).eq("approval_status", "in_review").eq("is_primary", true);
    const { count: e } = await sb.from("advisor_firms").select("id", { count: "exact", head: true }).eq("advisor_verification", "pending");
    const { listAdminExtraBuyerApprovals } = await import("./buyer-approval-profile.server");
    const extraBuyers = await listAdminExtraBuyerApprovals(sb, ["in_review"]);
    const { count: requests } = await sb.from("contact_enquiries").select("id", { count: "exact", head: true }).eq("status", "new");
    return (a ?? 0) + (d ?? 0) + extraBuyers.length + (e ?? 0) + (requests ?? 0);
  });

export const getListingReview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { data: hp } = await sb.from("hidden_profiles").select("*").eq("id", data.id).maybeSingle();
    if (!hp) throw new Error("Listing not found");
    const { data: subs } = await sb.from("listing_submissions").select("*").eq("hidden_profile_id", hp.id).order("version", { ascending: false }).limit(2);
    const { data: events } = await sb.from("approval_events").select("*").eq("item_id", hp.id).order("created_at", { ascending: false });
    const { data: fin } = await sb.from("financial_statements").select("startup_id").eq("startup_id", hp.startup_id).limit(1);
    const current = subs?.[0] ?? null;
    const previous = subs?.[1] ?? null;
    const { buildPublicListing } = await import("@/lib/public-listing");
    const snap = current?.snapshot ?? (await buildSnapshot(sb, hp.startup_id, hp));
    const listing = buildPublicListing(snap.private, { ...snap.public, ref_no: hp.ref_no, public_image_id: hp.public_image_id ?? null, live: false, published_at: hp.published_at }, (fin ?? []).length > 0);
    const changed = previous ? diffKeys(previous.snapshot.public, snap.public) : [];
    const ids = [hp.submitted_by, hp.assignee_id, ...(events ?? []).map((e: any) => e.actor_id)].filter(Boolean);
    const { data: edits } = await sb.from("listing_admin_edits").select("*").eq("hidden_profile_id", hp.id).eq("version", hp.version ?? 0).is("undone_at", null).order("created_at", { ascending: false });
    for (const e of edits ?? []) ids.push(e.admin_id);
    return { hp, snapshot: snap, listing, changed, events: events ?? [], edits: edits ?? [], names: await userNames(sb, ids) };
  });

function diffKeys(a: Record<string, unknown> = {}, b: Record<string, unknown> = {}) {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].filter((k) => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));
}

export const assignApproval = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ kind: z.enum(["listing", "buyer"]), id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const table = data.kind === "listing" ? "hidden_profiles" : "investor_profile_verifications";
    const { error } = await sb.from(table).update({ assignee_id: context.userId }).eq("id", data.id);
    if (error) throw new Error(error.message);
    await logEvent({ item_type: data.kind, item_id: data.id, action: "assign", actor_id: context.userId });
    return { ok: true };
  });

export const decideListing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      id: z.string().uuid(),
      action: z.enum(["approve", "request_changes", "reject"]),
        publishWithoutData: z.boolean().default(false),
      note: z.string().max(2000).optional(),
      reasons: z.array(z.string().max(80)).max(10).optional(),
      fields: z.array(z.string().max(60)).max(10).optional(),
      category: z.string().max(80).optional(),
      isNew: z.boolean().optional(),
      featured: z.boolean().optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    if (data.action !== "approve" && !data.note?.trim()) throw new Error("Add a note for the seller");
    const sb = await admin();
    const { data: hp } = await sb.from("hidden_profiles").select("*").eq("id", data.id).maybeSingle();
    if (!hp) throw new Error("Listing not found");
    const now = new Date().toISOString();
    const base = { decided_at: now, decision_note: data.note ?? null, decision_reasons: data.reasons ?? [], decision_fields: data.fields ?? [] };
    let patch: Record<string, unknown>;
    let withoutData = false;
    if (data.action === "approve") {
      const { assertPublicationData } = await import("./company-report-generation.server");
      withoutData = await assertPublicationData(
        context,
        sb,
        "startup",
        hp.startup_id,
        data.publishWithoutData,
      );

      const { data: sub } = await sb.from("listing_submissions").select("snapshot").eq("hidden_profile_id", hp.id).eq("version", hp.version).maybeSingle();
      // Admin-chosen public image goes live now, replacing the locked placeholder.
      const cover = hp.pending_cover ?? hp.cover_image_url ?? null;
      const pub = { ...pickDraft(hp), cover_image_url: cover };
      const { loadIdentityReview } = await import("./identity-review.server");
      const identityReview = await loadIdentityReview(sb, "seller", hp.id);
      patch = {
        ...base, identity_notice_count: identityReview.fixed.length, approval_status: "live", status: "live", live: pub, live_snapshot: sub?.snapshot ? { ...sub.snapshot, public: pub } : null,
        cover_image_url: cover, directory_category: data.category ?? hp.directory_category ?? null, featured: !!data.featured,
        new_until: data.isNew === false ? null : new Date(Date.now() + 14 * 86_400_000).toISOString(),
        has_unpublished_changes: false, published_at: hp.live && hp.published_at ? hp.published_at : now, published_by: context.userId,
      };
    } else if (data.action === "request_changes") {
      patch = { ...base, approval_status: "changes_requested" };
    } else {
      patch = { ...base, approval_status: "rejected" };
    }
    const { error } = await sb.from("hidden_profiles").update(patch).eq("id", hp.id);
    if (error) throw new Error(error.message);
    if (data.action === "approve" && hp.startup_id) {
      // Approved businesses must leave Private so the Startup Directory lists them.
      await sb.from("startups").update({ visibility: "Tenant" }).eq("id", hp.startup_id).eq("visibility", "Private");
    }

    await logEvent({
      item_type: "listing", item_id: hp.id, startup_id: hp.startup_id, subject_user_id: hp.submitted_by, version: hp.version,
      action: data.action,
      actor_id: context.userId,
      note: withoutData ? "Published without company data" : (data.note ?? null),
      reasons: data.reasons ?? [],
      fields: data.fields ?? [],
    });
    const msg = {
      approve: ["Listing approved", `${hp.code_name || hp.ref_no} is live in the Marketplace.`],
      request_changes: ["Changes requested", `Admin asked for changes to ${hp.code_name || hp.ref_no}: ${data.note ?? ""}`],
      reject: ["Listing rejected", `${hp.code_name || hp.ref_no} was rejected: ${data.note ?? ""}`],
    }[data.action];
    let extra = "";
    if (data.action === "approve" && hp.notify_admin_edits) {
      const { data: edits } = await sb.from("listing_admin_edits").select("field").eq("hidden_profile_id", hp.id).eq("version", hp.version ?? 0).is("undone_at", null);
      const f = [...new Set(((edits ?? []) as any[]).map((e) => FIELD_LABEL[e.field] ?? e.field))];
      if (f.length) extra = ` Admin edited: ${f.join(", ")}.`;
    }
    await notify(hp.submitted_by, hp.tenant_id, msg[0], msg[1] + extra);
    {
      const { sendAlert, sellerTeam } = await import("./email-alerts.server");
      const key = { approve: "approved", request_changes: "changes_requested", reject: "declined" }[data.action];
      const det: [string, string][] = data.action === "approve"
        ? [["Listing", hp.code_name || hp.ref_no], ["Approved", new Date().toLocaleString("en-GB", { timeZone: "Asia/Bangkok" })], ["Visible as", "Identity hidden until you approve an NDA"]]
        : [...((data.fields ?? []).length ? [["Fields to fix", (data.fields ?? []).map((f: string) => FIELD_LABEL[f] ?? f).join(", ")] as [string, string]] : []), ...((data.reasons ?? []).length ? [["Reason", (data.reasons ?? []).join(", ")] as [string, string]] : [])];
      await sendAlert({ alert: key, role: "seller", userIds: [hp.submitted_by, ...(await sellerTeam(hp.startup_id))], vars: { "listing code name": hp.code_name || hp.ref_no }, details: det, quote: data.action === "approve" ? null : data.note, refKey: `listing:${hp.id}:v${hp.version}:${data.action}` });
    }
    return { ok: true };
  });

// ---------------------------------------------------------------- buyers

export const getMyVerification = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase as any;
    const data = await (await import("./profile-verification.server")).verificationByUser(sb, context.userId);
    const { data: uv } = await sb.from("user_verifications").select("user_id").eq("user_id", context.userId).maybeSingle();
    const verified = !!uv || data?.status === "verified";
    const { buyerContactPending } = await import("./pending-contact");
    return { request: data ?? null, verified, pendingContact: buyerContactPending(data?.status, verified) };
  });

const domainOf = (v?: string | null) => {
  if (!v) return "";
  const s = v.includes("@") ? v.split("@")[1] : v.replace(/^https?:\/\//, "").split("/")[0];
  return s.toLowerCase().replace(/^www\./, "");
};

export const submitVerification = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      company_name: z.string().trim().min(1).max(200),
      buyer_type: z.string().max(60).optional(),
      registration_no: z.string().max(60).optional(),
      work_email: z.string().trim().email().max(255),
      website: z.string().max(255).optional(),
      linkedin: z.string().max(255).optional(),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const sb = await admin();
    const match = data.website ? domainOf(data.work_email) === domainOf(data.website) : null;
    const row = { ...data, user_id: context.userId, status: "pending", email_domain_match: match, submitted_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    const pv = (await import("./profile-verification.server"));
    const investorId = (await pv.linkedInvestorIds(sb, [context.userId])).get(context.userId);
    if (!investorId) throw new Error("Set up your investor profile first");
    const existing = await pv.verificationByInvestor(sb, investorId, "id, submitted_at");
    const res = await sb.from("investor_profile_verifications").upsert({ ...row, investor_id: investorId }, { onConflict: "investor_id" }).select("*").single();
    if (res.error) throw new Error(res.error.message);
    await logEvent({ item_type: "buyer", item_id: res.data.id, subject_user_id: context.userId, action: existing?.submitted_at ? "resubmit" : "submit", actor_id: context.userId });
    await notify(context.userId, null, "Submitted for verification", "Admin usually reviews within 1 business day.");
    return res.data;
  });

export const getBuyerReview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { data: bv } = await sb.from("investor_profile_verifications").select("*").eq("id", data.id).maybeSingle();
    if (!bv) throw new Error("Buyer not found");
    const { data: profile } = await sb.from("user_profiles").select("*").eq("user_id", bv.user_id).maybeSingle();
    const { data: user } = await sb.from("users").select("first_name, last_name, email").eq("id", bv.user_id).maybeSingle();
    const { data: events } = await sb.from("approval_events").select("*").eq("item_id", bv.id).order("created_at", { ascending: false });
    const ids = [bv.assignee_id, ...(events ?? []).map((e: any) => e.actor_id)].filter(Boolean);
    return { bv, profile, user, events: events ?? [], names: await userNames(sb, ids) };
  });

export const decideBuyer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        action: z.enum(["verify", "more_info", "decline"]),
        publishWithoutData: z.boolean().default(false),
        note: z.string().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    if (data.action !== "verify" && !data.note?.trim()) throw new Error("Add a note for the buyer");
    const sb = await admin();
    if (data.action === "verify") {
      const { data: pending } = await sb
        .from("investor_profile_verifications")
        .select("investor_id")
        .eq("id", data.id)
        .maybeSingle();
      if (!pending) throw new Error("Buyer not found");
      const { assertPublicationData } = await import("./company-report-generation.server");
      const withoutData = await assertPublicationData(
        context,
        sb,
        "investor",
        pending.investor_id,
        data.publishWithoutData,
      );
      if (withoutData)
        data.note = [data.note, "Published without company data"].filter(Boolean).join(" · ");
    }
    const status = { verify: "verified", more_info: "more_info", decline: "declined" }[data.action];
    const { data: bv, error } = await sb.from("investor_profile_verifications")
      .update({ status, decision_note: data.note ?? null, decided_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq("id", data.id).select("*").single();
    if (error) throw new Error(error.message);
    if (data.action === "verify") {
      await sb.from("user_verifications").upsert({ user_id: bv.user_id, verified_at: new Date().toISOString(), verified_by: context.userId });
    }
    await logEvent({ item_type: "buyer", item_id: bv.id, subject_user_id: bv.user_id, action: data.action, actor_id: context.userId, note: data.note ?? null });
    const msg = {
      verify: ["You're a verified buyer", "You can now request NDAs."],
      more_info: ["More information needed", data.note ?? ""],
      decline: ["Verification declined", data.note ?? ""],
    }[data.action];
    await notify(bv.user_id, null, msg[0], msg[1]);
    if (data.action !== "verify") {
      const { sendAlert } = await import("./email-alerts.server");
      await sendAlert({ alert: data.action === "more_info" ? "changes_requested" : "declined", role: "buyer", userIds: [bv.user_id], details: data.action === "more_info" ? [["Needed", data.note ?? ""]] : [["Reason", data.note ?? ""]], quote: data.action === "more_info" ? data.note : null, refKey: `buyer:${bv.id}:${data.action}:${bv.decided_at}` });
    }
    return bv;
  });

// ---------------------------------------------------------------- buyer investor profiles (publish to Browse investors)

export const decideBuyerProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        id: z.string().uuid(),
        action: z.enum(["approve", "request_changes", "decline"]),
        publishWithoutData: z.boolean().default(false),
        note: z.string().max(2000).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    if (data.action !== "approve" && !data.note?.trim()) throw new Error("Add a note for the buyer");
    const sb = await admin();
    // Legacy approval links use the primary buyer's user_id.
    const { data: p } = await sb
      .from("buyer_profiles")
      .select("user_id, approval_status, live_since, investor_id, buyer_relation")
      .eq("user_id", data.id)
      .eq("is_primary", true)
      .maybeSingle();
    if (!p) throw new Error("Profile not found");
    if (p.approval_status !== "in_review") throw new Error("This profile is no longer waiting for review");
    const { assertPublicationData } = await import("./company-report-generation.server");
    const withoutData =
      data.action === "approve" && p.investor_id
        ? await assertPublicationData(
            context,
            sb,
            "investor",
            p.investor_id,
            data.publishWithoutData,
            p.buyer_relation === "individual",
          )
        : false;
    const now = new Date().toISOString();
    const approval_status = { approve: "approved", request_changes: "changes_requested", decline: "declined" }[data.action];
    const patch: Record<string, unknown> = { approval_status, decided_at: now, decided_by: context.userId, decision_note: data.note ?? null, updated_at: now };
    if (data.action === "approve") { patch.status = "live"; if (!p.live_since) patch.live_since = now; }
    const { error } = await sb.from("buyer_profiles").update(patch).eq("user_id", p.user_id).eq("is_primary", true);
    if (error) throw new Error(error.message);
    await logEvent({
      item_type: "buyer_profile",
      item_id: p.user_id,
      subject_user_id: p.user_id,
      action: data.action === "approve" ? "approve" : data.action,
      actor_id: context.userId,
      note: withoutData ? "Published without company data" : (data.note ?? null),
    });
    const msg = {
      approve: ["Your investor profile is live", "Sellers can now find you in Browse investors."],
      request_changes: ["Changes requested on your investor profile", data.note ?? ""],
      decline: ["Investor profile not approved", data.note ?? ""],
    }[data.action];
    await notify(p.user_id, null, msg[0], msg[1]);
    {
      const { sendAlert } = await import("./email-alerts.server");
      const key = { approve: "approved", request_changes: "changes_requested", decline: "declined" }[data.action];
      const { data: bp } = await sb.from("buyer_profiles").select("investor_id").eq("user_id", p.user_id).eq("is_primary", true).maybeSingle();
      const { data: iv } = bp?.investor_id ? await sb.from("investors").select("investor_type").eq("id", bp.investor_id).maybeSingle() : { data: null };
      const code = iv?.investor_type ? `a ${iv.investor_type} investor` : "a verified investor";
      await sendAlert({ alert: key, role: "buyer", userIds: [p.user_id], vars: { "buyer code name": code }, details: data.action === "approve" ? [["Shown as", code], ["Verified", new Date().toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" })]] : [["Reason", data.note ?? ""]], quote: data.action === "approve" ? null : data.note, refKey: `buyer_profile:${p.user_id}:${data.action}:${now}` });
    }
    return { ok: true };
  });




// ---------------------------------------------------------------- admin edits & image library

export const FIELD_LABEL: Record<string, string> = {
  headline: "Headline", description: "Description", product_tags: "Products & services", market_tags: "Markets", code_name: "Code name",
  region: "Region", deal_type: "Deal type", owner_stays: "Owner handover", handover_months: "Handover months", asking_price: "Asking price", asking_price_thb: "Asking price (Estimate)", reason: "Reason for sale",
  highlights: "Highlights", customers_summary: "Customers", cover_art: "Sector artwork",
  pending_cover: "Public image", nda_approver: "NDA approver",
};
const UNDOABLE = new Set(Object.keys(FIELD_LABEL));

/** Records each changed field as an admin edit against the current version. Called from saveHiddenProfile. */
export async function recordAdminEdits(hp: any, next: Record<string, unknown>, adminId: string) {
  const rows = Object.keys(next).filter((k) => UNDOABLE.has(k) && JSON.stringify(hp[k] ?? null) !== JSON.stringify(next[k] ?? null))
    .map((k) => ({ hidden_profile_id: hp.id, version: hp.version ?? 0, field: k, old_value: hp[k] ?? null, new_value: next[k] ?? null, admin_id: adminId }));
  if (!rows.length) return;
  const sb = await admin();
  await sb.from("listing_admin_edits").insert(rows);
}

export const undoAdminEdit = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ editId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { data: e } = await sb.from("listing_admin_edits").select("*").eq("id", data.editId).maybeSingle();
    if (!e || e.undone_at) throw new Error("Edit not found");
    if (!UNDOABLE.has(e.field)) throw new Error("Can't undo this field");
    const { error } = await sb.from("hidden_profiles").update({ [e.field]: e.old_value }).eq("id", e.hidden_profile_id);
    if (error) throw new Error(error.message);
    await sb.from("listing_admin_edits").update({ undone_at: new Date().toISOString() }).eq("id", e.id);
    return { ok: true };
  });

export const setNotifyAdminEdits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), value: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    await sb.from("hidden_profiles").update({ notify_admin_edits: data.value }).eq("id", data.id);
    return { ok: true };
  });

/** Admin picks the public image (library upload path or "art:<sector>"); it goes live on approval. */
export const setPublicImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), cover: z.string().max(300).regex(/^(art:.+|library\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp))$/i).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { data: hp } = await sb.from("hidden_profiles").select("id, version, pending_cover").eq("id", data.id).maybeSingle();
    if (!hp) throw new Error("Listing not found");
    const { error } = await sb.from("hidden_profiles").update({ pending_cover: data.cover }).eq("id", hp.id);
    if (error) throw new Error(error.message);
    await recordAdminEdits(hp, { pending_cover: data.cover }, context.userId);
    return { ok: true };
  });

export const listImageLibrary = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { data } = await sb.from("listing_image_library").select("*").order("created_at", { ascending: false });
    const rows = (data ?? []) as { id: string; path: string; label: string }[];
    const out = [];
    for (const r of rows) {
      const { data: s } = await sb.storage.from("startup-media").createSignedUrl(r.path, 3600);
      out.push({ ...r, url: s?.signedUrl ?? null });
    }
    return out;
  });

export const createLibraryUpload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ ext: z.enum(["jpg", "jpeg", "png", "webp"]) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const path = `library/${crypto.randomUUID()}.${data.ext}`;
    const { data: u, error } = await sb.storage.from("startup-media").createSignedUploadUrl(path);
    if (error) throw new Error(error.message);
    return { path, uploadUrl: u.signedUrl as string };
  });

export const addLibraryImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ path: z.string().regex(/^library\/[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i), label: z.string().max(80) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as Ctx);
    const sb = await admin();
    const { error } = await sb.from("listing_image_library").insert({ path: data.path, label: data.label, created_by: context.userId });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
