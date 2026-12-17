/** The cover pill on Browse cards: two numbers only, counted on the server. Browser-safe. */
export type CardStats = { views: number; connected: number };

const fmt = new Intl.NumberFormat("en-US");
export const statNumber = (n: number) => fmt.format(Math.max(0, Math.trunc(n || 0)));

/** The words shown on hover/focus and read by screen readers. */
export function statsWords(s: CardStats, language: string): string {
  const v = statNumber(s.views),
    c = statNumber(s.connected);
  return language === "th"
    ? `เข้าชม ${v} · เชื่อมต่อ ${c}`
    : `${v} ${s.views === 1 ? "view" : "views"} · ${c} connected`;
}

/**
 * Firm cards: views are people (each person once, however many days they opened it);
 * connected are enquiring companies (each once, whatever happened to the enquiry).
 */
export function countFirmStats(
  ids: string[],
  views: { firm_profile_id: string; user_id: string }[],
  enquiries: { firm_profile_id: string; client_side: string; client_org_id: string }[],
): Record<string, CardStats> {
  const people = new Map<string, Set<string>>(),
    orgs = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, id: string, key: string) => {
    (m.get(id) ?? m.set(id, new Set()).get(id)!).add(key);
  };
  for (const v of views) add(people, v.firm_profile_id, v.user_id);
  for (const e of enquiries) add(orgs, e.firm_profile_id, `${e.client_side}:${e.client_org_id}`);
  const out: Record<string, CardStats> = {};
  for (const id of ids)
    out[id] = { views: people.get(id)?.size ?? 0, connected: orgs.get(id)?.size ?? 0 };
  return out;
}

/** The two Browse pages that record who opens a card, besides Browse advisors. */
export type CardViewKind = "investor" | "listing";

/**
 * Whose opens are recorded: sellers on Browse investors, buyers on Browse listings.
 * Admin (Control included) is never recorded, and no other role opens these pages.
 */
export function recordsView(kind: CardViewKind, role: string | null | undefined): boolean {
  return kind === "investor" ? role === "seller" : role === "buyer";
}

type Pair = readonly [id: string, key: string];
function countPairs(ids: string[], views: Pair[], connections: Pair[]): Record<string, CardStats> {
  const seen = new Map<string, Set<string>>(),
    linked = new Map<string, Set<string>>();
  const add = (m: Map<string, Set<string>>, [id, key]: Pair) => {
    (m.get(id) ?? m.set(id, new Set()).get(id)!).add(key);
  };
  for (const v of views) add(seen, v);
  for (const c of connections) add(linked, c);
  const out: Record<string, CardStats> = {};
  for (const id of ids)
    out[id] = { views: seen.get(id)?.size ?? 0, connected: linked.get(id)?.size ?? 0 };
  return out;
}

/**
 * Investor cards: views are people (each once); connected are seller businesses that
 * pressed Connect buyer on that investor (each once, whatever happened after).
 */
export function countInvestorStats(
  ids: string[],
  views: { investor_id: string; user_id: string }[],
  invitations: { investor_id: string; startup_id: string }[],
): Record<string, CardStats> {
  return countPairs(
    ids,
    views.map((v) => [v.investor_id, v.user_id] as const),
    invitations.map((i) => [i.investor_id, i.startup_id] as const),
  );
}

/**
 * Listing cards: views are people (each once); connected are buyer profiles that pressed
 * Connect seller (an NDA request) on that listing, each once, whatever happened after.
 * Older deals without a profile count as the buyer's primary profile.
 */
export function countListingStats(
  ids: string[],
  views: { hidden_profile_id: string; user_id: string }[],
  deals: { hidden_profile_id: string; investor_id: string | null; buyer_user_id: string }[],
  primaryProfile: Record<string, string> = {},
): Record<string, CardStats> {
  return countPairs(
    ids,
    views.map((v) => [v.hidden_profile_id, v.user_id] as const),
    deals.map(
      (d) =>
        [
          d.hidden_profile_id,
          d.investor_id ?? primaryProfile[d.buyer_user_id] ?? `user:${d.buyer_user_id}`,
        ] as const,
    ),
  );
}

/** Space the pill takes at the cover's bottom right, so the badges on the left stop short of it. */
export function statsReserve(s: CardStats): number {
  const chars = statNumber(s.views).length + statNumber(s.connected).length;
  return 12 + 73 + 8 * chars + 8;
}
