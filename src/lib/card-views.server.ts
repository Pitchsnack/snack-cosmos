/**
 * Browse investors and Browse listings (server only): who opened a card, and the two
 * numbers on its cover pill. listing_views and investor_profile_views have no client
 * policies, so everything here uses the service client after the caller's role check.
 */
import {
  countInvestorStats,
  countListingStats,
  lastOpens,
  withoutPeople,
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

/** Admin and Control accounts: their opens never count on the pill. */
async function staffIds(sb: Sb): Promise<Set<string>> {
  const [admins, roles] = await Promise.all([
    sb.from("users").select("id").eq("account_role", "admin").limit(1000),
    sb.from("roles").select("id").eq("role_code", "CONTROL"),
  ]);
  if (admins.error) throw new Error(admins.error.message);
  if (roles.error) throw new Error(roles.error.message);
  const out = new Set((admins.data ?? []).map((u) => u.id));
  const roleIds = (roles.data ?? []).map((r) => r.id);
  if (roleIds.length) {
    const { data, error } = await sb
      .from("user_roles")
      .select("user_id")
      .in("role_id", roleIds)
      .limit(1000);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) out.add(r.user_id);
  }
  return out;
}

/** Whether this person is a Control account (their own opens are kept, never counted). */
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
    const [views, invitations, staff] = await Promise.all([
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
      staffIds(sb),
    ]);
    return countInvestorStats(ids, withoutPeople(views, staff), invitations);
  }
  const ids = await liveListings(sb);
  if (!ids.length) return {};
  const [views, deals, profiles, staff] = await Promise.all([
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
    staffIds(sb),
  ]);
  const primaryProfile: Record<string, string> = {};
  for (const b of profiles) if (b.investor_id) primaryProfile[b.user_id] = b.investor_id;
  return countListingStats(ids, withoutPeople(views, staff), deals, primaryProfile);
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
): Promise<{ recorded: boolean; first: boolean }> {
  const none = { recorded: false, first: false };
  if (kind === "investor") {
    const rows = await liveInvestors(sb, id);
    // Not live in Browse investors, or the person's own profile.
    if (!rows.length || rows.some((b) => b.user_id === userId)) return none;
    const { count } = await sb
      .from("investor_profile_views")
      .select("user_id", { count: "exact", head: true })
      .eq("investor_id", id)
      .eq("user_id", userId);
    const { error } = await sb
      .from("investor_profile_views")
      .upsert(
        { investor_id: id, user_id: userId },
        { onConflict: "investor_id,user_id,day", ignoreDuplicates: true },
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
  const { error } = await sb
    .from("listing_views")
    .upsert(
      { hidden_profile_id: id, user_id: userId },
      { onConflict: "hidden_profile_id,user_id,day", ignoreDuplicates: true },
    );
  if (error) throw new Error(error.message);
  return { recorded: true, first: !count };
}
