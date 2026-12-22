/**
 * Browse investors and Browse listings (server only): who opened a card, and the two
 * numbers on its cover pill. listing_views and investor_profile_views have no client
 * policies, so everything here uses the service client after the caller's role check.
 */
import {
  countInvestorStats,
  countListingStats,
  lastOpens,
  type CardStats,
  type CardViewKind,
} from "@/lib/card-stats";
import { BUYER_VISIBLE } from "@/lib/hidden-profile";

export async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
type Sb = Awaited<ReturnType<typeof admin>>;

/** Every row of a small read, a page at a time (the Data API caps each response). */
async function pages<T>(
  read: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await read(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

/** The investor profiles shown in Browse investors, and who owns each. */
async function liveInvestors(sb: Sb, only?: string) {
  let q = sb
    .from("buyer_profiles")
    .select("investor_id, user_id")
    .eq("status", "live")
    .not("investor_id", "is", null);
  if (only) q = q.eq("investor_id", only);
  const { data, error } = await q.limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []).flatMap((b) =>
    b.investor_id ? [{ investor_id: b.investor_id, user_id: b.user_id }] : [],
  );
}

/** The listings shown in Browse listings. */
async function liveListings(sb: Sb, only?: string) {
  let q = sb
    .from("hidden_profiles")
    .select("id")
    .in("approval_status", [...BUYER_VISIBLE, "in_review"])
    .not("live", "is", null);
  if (only) q = q.eq("id", only);
  const { data, error } = await q.limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => r.id);
}

/** Whether this person is a Control account (their opens are recorded and counted like anyone's). */
export async function isControl(sb: Sb, userId: string): Promise<boolean> {
  const { data } = await sb.rpc("is_control", { _user_id: userId });
  return !!data;
}

/** This person's own opens only: { [card id]: the day it was last opened }. */
export async function myCardOpens(
  sb: Sb,
  kind: CardViewKind,
  userId: string,
): Promise<Record<string, string>> {
  if (kind === "investor") {
    const rows = await pages((a, b) =>
      sb
        .from("investor_profile_views")
        .select("investor_id, day")
        .eq("user_id", userId)
        .order("investor_id")
        .order("day")
        .range(a, b),
    );
    return lastOpens(rows.map((r) => ({ id: r.investor_id, day: r.day })));
  }
  const rows = await pages((a, b) =>
    sb
      .from("listing_views")
      .select("hidden_profile_id, day")
      .eq("user_id", userId)
      .order("hidden_profile_id")
      .order("day")
      .range(a, b),
  );
  return lastOpens(rows.map((r) => ({ id: r.hidden_profile_id, day: r.day })));
}

/** Cover pill numbers for every card on the page: only { views, connected } per card. */
export async function browseCardStats(
  sb: Sb,
  kind: CardViewKind,
): Promise<Record<string, CardStats>> {
  if (kind === "investor") {
    const ids = [...new Set((await liveInvestors(sb)).map((b) => b.investor_id))];
    if (!ids.length) return {};
    const [views, invitations] = await Promise.all([
      pages((a, b) =>
        sb
          .from("investor_profile_views")
          .select("investor_id, user_id")
          .order("investor_id")
          .order("user_id")
          .order("day")
          .range(a, b),
      ),
      pages((a, b) =>
        sb.from("listing_invitations").select("investor_id, startup_id").order("id").range(a, b),
      ),
    ]);
    return countInvestorStats(ids, views, invitations);
  }
  const ids = await liveListings(sb);
  if (!ids.length) return {};
  const [views, deals, profiles] = await Promise.all([
    pages((a, b) =>
      sb
        .from("listing_views")
        .select("hidden_profile_id, user_id")
        .order("hidden_profile_id")
        .order("user_id")
        .order("day")
        .range(a, b),
    ),
    pages((a, b) =>
      sb
        .from("deal_pipelines")
        .select("hidden_profile_id, investor_id, buyer_user_id")
        .order("id")
        .range(a, b),
    ),
    pages((a, b) =>
      sb
        .from("buyer_profiles")
        .select("user_id, investor_id")
        .eq("is_primary", true)
        .order("id")
        .range(a, b),
    ),
  ]);
  const primaryProfile: Record<string, string> = {};
  for (const b of profiles) if (b.investor_id) primaryProfile[b.user_id] = b.investor_id;
  return countListingStats(ids, views, deals, primaryProfile);
}

/**
 * Records that this person opened the card today. `first` is true only the first time
 * the person ever opened it, which is when the count on the pill goes up.
 */
export async function recordCardView(
  sb: Sb,
  kind: CardViewKind,
  id: string,
  userId: string,
  control = false,
  extra: ViewExtra = {},
): Promise<{ recorded: boolean; first: boolean }> {
  const none = { recorded: false, first: false };
  if (kind === "investor") {
    const rows = await liveInvestors(sb, id);
    // Not live in Browse investors, or the person's own profile. Only Control may
    // record a managed profile that is still linked to its own account.
    if (!rows.length || (!control && rows.some((b) => b.user_id === userId))) return none;
    const { count } = await sb
      .from("investor_profile_views")
      .select("user_id", { count: "exact", head: true })
      .eq("investor_id", id)
      .eq("user_id", userId);
    const { error } = await sb.from("investor_profile_views").upsert(
      {
        investor_id: id,
        user_id: userId,
        surface: extra.surface === "verification" ? "verification" : "profile",
        viewer_sector: extra.group ?? null,
        country: extra.country ?? null,
      },
      { onConflict: "investor_id,user_id,day,surface", ignoreDuplicates: true },
    );
    if (error) throw new Error(error.message);
    return { recorded: true, first: !count };
  }
  if (!(await liveListings(sb, id)).length) return none;
  const { count } = await sb
    .from("listing_views")
    .select("user_id", { count: "exact", head: true })
    .eq("hidden_profile_id", id)
    .eq("user_id", userId);
  const { error } = await sb.from("listing_views").upsert(
    {
      hidden_profile_id: id,
      user_id: userId,
      surface: listingSurface(extra.surface),
      viewer_type: extra.group ?? null,
      country: extra.country ?? null,
    },
    { onConflict: "hidden_profile_id,user_id,day,surface", ignoreDuplicates: true },
  );
  if (error) throw new Error(error.message);
  return { recorded: true, first: !count };
}

/** What Pipeline › Overview keeps with a view: the page opened and the viewer's kind and country, never who. */
export type ViewExtra = { surface?: string; group?: string | null; country?: string | null };
const listingSurface = (s: string | undefined) =>
  s === "listing" || s === "financial" ? s : "teaser";

/** The viewer's kind only: a buyer's investor type (listings) or a seller's company sector (profiles). */
export async function viewerGroup(
  sb: Sb,
  kind: CardViewKind,
  userId: string,
): Promise<string | null> {
  try {
    if (kind === "listing") {
      const { data: bp } = await sb
        .from("buyer_profiles")
        .select("investor_id")
        .eq("user_id", userId)
        .eq("is_primary", true)
        .not("investor_id", "is", null)
        .limit(1);
      const id = bp?.[0]?.investor_id;
      if (!id) return null;
      const { data: inv } = await sb
        .from("investors")
        .select("investor_type")
        .eq("id", id)
        .limit(1);
      return inv?.[0]?.investor_type ?? null;
    }
    const { data: su } = await sb
      .from("startup_users")
      .select("startup_id")
      .eq("user_id", userId)
      .limit(2);
    // Someone acting for several businesses has no single sector.
    if (!su || su.length !== 1 || !su[0]) return null;
    const { data: st } = await sb
      .from("startups")
      .select("sector")
      .eq("id", su[0].startup_id)
      .limit(1);
    return st?.[0]?.sector ?? null;
  } catch {
    return null;
  }
}

/** Adds the time a person spent on a card they opened today; nothing happens without today's view. */
export async function addCardTime(
  sb: Sb,
  kind: CardViewKind,
  id: string,
  userId: string,
  surface: string | undefined,
  seconds: number,
): Promise<void> {
  const add = Math.max(0, Math.min(1800, Math.round(seconds)));
  if (!add) return;
  const day = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  if (kind === "investor") {
    const s = surface === "verification" ? "verification" : "profile";
    const { data } = await sb
      .from("investor_profile_views")
      .select("seconds")
      .eq("investor_id", id)
      .eq("user_id", userId)
      .eq("day", day)
      .eq("surface", s)
      .limit(1);
    if (!data?.[0]) return;
    await sb
      .from("investor_profile_views")
      .update({ seconds: Math.min(3600, data[0].seconds + add) })
      .eq("investor_id", id)
      .eq("user_id", userId)
      .eq("day", day)
      .eq("surface", s);
    return;
  }
  const s = listingSurface(surface);
  const { data } = await sb
    .from("listing_views")
    .select("seconds")
    .eq("hidden_profile_id", id)
    .eq("user_id", userId)
    .eq("day", day)
    .eq("surface", s)
    .limit(1);
  if (!data?.[0]) return;
  await sb
    .from("listing_views")
    .update({ seconds: Math.min(3600, data[0].seconds + add) })
    .eq("hidden_profile_id", id)
    .eq("user_id", userId)
    .eq("day", day)
    .eq("surface", s);
}

/** A buyer opened the seller's shared financial report: one "Financial summary" view of the listing. */
export async function recordFinancialView(hiddenProfileId: string, userId: string): Promise<void> {
  try {
    const { roleOf } = await import("@/lib/plan-access.server");
    const { recordsView } = await import("@/lib/card-stats");
    if (!recordsView("listing", await roleOf(userId))) return;
    const sb = await admin();
    await recordCardView(sb, "listing", hiddenProfileId, userId, false, {
      surface: "financial",
      group: await viewerGroup(sb, "listing", userId),
    });
  } catch {
    /* counting a view never blocks opening the report */
  }
}

/** A seller opened a buyer's company report: one "Company verification" view of the investor profile. */
export async function recordVerificationView(investorId: string, userId: string): Promise<void> {
  try {
    const { roleOf } = await import("@/lib/plan-access.server");
    const { recordsView } = await import("@/lib/card-stats");
    if (!recordsView("investor", await roleOf(userId))) return;
    const sb = await admin();
    await recordCardView(sb, "investor", investorId, userId, false, {
      surface: "verification",
      group: await viewerGroup(sb, "investor", userId),
    });
  } catch {
    /* counting a view never blocks opening the report */
  }
}
