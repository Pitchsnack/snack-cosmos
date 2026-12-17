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

/* ── "Already opened" look and the "Not viewed yet" chip ─────────────────────── */

/** The signed-in person's own opens: { [card id]: the Bangkok day it was last opened }. */
export type CardOpens = { tracked: boolean; opens: Record<string, string> };
export const NO_OPENS: CardOpens = { tracked: false, opens: {} };

/**
 * Whose opens are kept: the people counted on the pill, plus each Control person
 * (kept for their own grey cards only; never added to the pill's number).
 */
export function keepsOpens(
  kind: CardViewKind,
  role: string | null | undefined,
  control: boolean,
): boolean {
  return control || recordsView(kind, role);
}

/** The newest day per card from one person's view rows. */
export function lastOpens(rows: { id: string; day: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rows) {
    const had = out[r.id];
    if (!had || r.day > had) out[r.id] = r.day;
  }
  return out;
}

/** View rows without the given people (Admin and Control never count on the pill). */
export function withoutPeople<T extends { user_id: string }>(rows: T[], skip: Set<string>): T[] {
  return skip.size ? rows.filter((r) => !skip.has(r.user_id)) : rows;
}

/**
 * The day to show a card as already opened, or undefined to leave it as it is.
 * Only without an NDA (requested or approved), and never the card open right now.
 */
export function viewedDay(
  o: CardOpens,
  id: string,
  hasNda: boolean,
  openNow = false,
): string | undefined {
  if (!o.tracked || hasNda || openNow) return undefined;
  return o.opens[id];
}

/** The chip's cards: not opened by this person and no NDA. `keep` is the card open right now. */
export function notViewedYet<T extends { id: string }>(
  items: readonly T[],
  o: CardOpens,
  hasNda: (id: string) => boolean,
  keep?: string | null,
): T[] {
  return items.filter((x) => x.id === keep || (!o.opens[x.id] && !hasNda(x.id)));
}

/** "12 Dec" / "12 ธ.ค." from a stored day. */
export function shortDay(day: string, language: string): string {
  const d = new Date(`${day.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d
    .toLocaleDateString(language === "th" ? "th-TH-u-ca-gregory" : "en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    })
    .replace("Sept", "Sep");
}

/** Screen-reader ending of an opened card's label. */
export function viewedWords(day: string, language: string): string {
  return `${language === "th" ? "ดูแล้ว" : "Viewed"} ${shortDay(day, language)}`;
}

/** Today in Bangkok, as the view tables store it. */
export function bangkokToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(now);
}

export const NOT_VIEWED = {
  chip: (th: boolean) => (th ? "ยังไม่ได้ดู" : "Not viewed yet"),
  empty: (th: boolean, noun: "listing" | "investor profile") =>
    th
      ? "ท่านเปิดดูทุกรายการที่ตรงกับตัวกรองแล้ว คลิก “ยังไม่ได้ดู” อีกครั้งเพื่อดูทั้งหมด"
      : `You have opened every ${noun} that matches. Click “Not viewed yet” again to see them all.`,
};
