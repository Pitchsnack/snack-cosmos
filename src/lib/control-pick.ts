import { z } from "zod";
import type { ClientChoice } from "./control-client-groups";

/** The Client and Team member a request was started for. Sent with every Marketplace request. */
export const PICK_HEADER = "x-ps-client-pick";
/** The saved pick the server fell back to when a request named none. */
export const PICK_USED_HEADER = "x-ps-client-pick-used";
/** Marks the pick save itself, which changes no page data. */
export const PICK_SAVE_HEADER = "x-ps-client-pick-save";
export const PICK_REJECTED = "CLIENT_PICK_REJECTED";
export const PICK_REJECTED_EVENT = "ps-client-pick-rejected";

const kind = z.enum(["seller", "buyer", "advisor"]);
const schema = z
  .object({
    clientMode: z.enum(["all", "none", "client"]),
    clientKind: kind.nullable(),
    clientId: z.string().uuid().nullable(),
    memberMode: z.enum(["everyone", "member"]),
    memberId: z.string().uuid().nullable(),
  })
  .strict();

export const encodePick = (c: ClientChoice) =>
  JSON.stringify({
    clientMode: c.clientMode,
    clientKind: c.clientKind,
    clientId: c.clientId,
    memberMode: c.memberMode,
    memberId: c.memberId,
  });
/** Throws on anything that is not exactly one well-formed pick. */
export function decodePick(value: string): ClientChoice {
  return schema.parse(JSON.parse(value));
}
export const samePick = (a: ClientChoice | null | undefined, b: ClientChoice | null | undefined) =>
  !!a && !!b && encodePick(a) === encodePick(b);
export const pickHeaders = (choice: ClientChoice) => ({ [PICK_HEADER]: encodePick(choice) });

export class PickMismatchError extends Error {
  constructor() {
    super("The client selection changed while this was loading");
    this.name = "PickMismatchError";
  }
}

type TabPick = { choice: ClientChoice; user: string | null; scope: string | null };
// One browser tab, one pick. Never touched on the server, where module state is shared by all users.
let tab: TabPick | null = null;
const inBrowser = () => typeof window !== "undefined";
export const tabPick = () => (inBrowser() ? tab : null);
export function setTabPick(choice: ClientChoice | null, user: string | null = null) {
  if (!inBrowser()) return;
  tab = choice ? { choice: { ...choice }, user, scope: tab?.scope ?? null } : null;
}
/** The pick belongs to one account and workspace; forget it when either changes. */
export function syncTabPickScope(scope: string) {
  if (!tab) return;
  if (tab.scope && tab.scope !== scope) tab = null;
  else tab.scope = scope;
}

function withPick(init: RequestInit | undefined, choice: ClientChoice | null): RequestInit {
  const headers = new Headers(init?.headers);
  if (choice) headers.set(PICK_HEADER, encodePick(choice));
  else headers.delete(PICK_HEADER);
  return { ...init, headers };
}
const isRead = (init: RequestInit | undefined) => (init?.method ?? "GET").toUpperCase() === "GET";

/**
 * Deliver a read only while the pick it was answered for is still the pick this tab shows.
 * `explicit` marks a request whose cache entry is stored for `sent`: it is dropped, never re-asked,
 * so another pick's answer can not land in it. Other reads are asked again for the shown pick.
 */
export function pickFetch(
  base: typeof fetch,
  sent: ClientChoice | null,
  user: string | null,
  explicit = false,
): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const res = await base(input, init);
    const now = tabPick()?.choice ?? null;
    let answered = sent;
    if (!sent) {
      const used = res.headers.get(PICK_USED_HEADER);
      if (!used) return res;
      answered = decodePick(used);
      if (!now) {
        setTabPick(answered, user);
        return res;
      }
    }
    if (samePick(answered, now) || !isRead(init)) return res;
    if (explicit) throw new PickMismatchError();
    const again = await base(input, withPick(init, now));
    const latest = tabPick()?.choice ?? null;
    if (now ? !samePick(now, latest) : !!latest) throw new PickMismatchError();
    return again;
  }) as typeof fetch;
}
