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
