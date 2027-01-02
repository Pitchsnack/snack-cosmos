import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CHOICE, type ClientChoice } from "@/lib/control-client-groups";
import {
  encodePick,
  PICK_HEADER,
  PICK_REJECTED,
  PICK_REJECTED_EVENT,
  PICK_SAVE_HEADER,
  setTabPick,
  tabPick,
} from "@/lib/control-pick";

const state = vi.hoisted(() => ({ user: "dan" as string | null }));
vi.mock("@tanstack/react-start", () => ({
  createMiddleware: () => ({
    client: (client: unknown) => ({ server: (server: unknown) => ({ client, server }) }),
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({
        data: { session: state.user ? { user: { id: state.user } } : null },
      }),
    },
  },
}));
import { attachClientPick } from "@/lib/control-pick-attacher";

type Sent = { headers?: Record<string, string>; fetch?: typeof fetch } | undefined;
const run = (
  attachClientPick as unknown as {
    client: (o: {
      next: (ctx?: Sent) => Promise<unknown>;
      headers?: HeadersInit;
      method?: string;
    }) => Promise<unknown>;
  }
).client;
const A: ClientChoice = {
  ...EMPTY_CHOICE,
  clientMode: "client",
  clientKind: "buyer",
  clientId: "11111111-1111-4111-8111-111111111111",
};
const events: string[] = [];
const page = (pathname: string) =>
  vi.stubGlobal("window", {
    location: { pathname },
    dispatchEvent: (e: Event) => events.push(e.type),
  });
beforeEach(() => {
  state.user = "dan";
  events.length = 0;
  page("/marketplace/pipeline/overview");
  vi.stubGlobal("fetch", vi.fn());
  setTabPick(A, "dan");
});
afterEach(() => vi.unstubAllGlobals());

describe("every Marketplace request carries the tab's Client and Team member", () => {
  it.each([
    "/marketplace/my-company",
    "/my-reports",
    "/marketplace/pipeline/deals",
    "/marketplace/messages",
    "/marketplace/contacts",
  ])("names the pick on %s, for reads and actions alike", async (path) => {
    page(path);
    const next = vi.fn(async (_ctx?: Sent) => "ok");
    await run({ next });
    expect(next.mock.calls[0]?.[0]?.headers).toEqual({ [PICK_HEADER]: encodePick(A) });
    expect(next.mock.calls[0]?.[0]?.fetch).toBeTypeOf("function");
  });
  it("leaves Admin requests exactly as they were", async () => {
    page("/admin/users");
    const next = vi.fn(async (_ctx?: Sent) => "ok");
    await run({ next });
    expect(next).toHaveBeenCalledWith();
  });
  it("never sends a pick kept for another account, or after sign-out", async () => {
    state.user = "someone-else";
    const next = vi.fn(async (_ctx?: Sent) => "ok");
    await run({ next });
    expect(next.mock.calls[0]?.[0]?.headers).toEqual({});
    expect(tabPick()).toBeNull();
  });
  it("keeps a pick the caller named itself instead of replacing it", async () => {
    const next = vi.fn(async (_ctx?: Sent) => "ok");
    await run({ next, headers: { [PICK_HEADER]: encodePick(EMPTY_CHOICE) } });
    expect(next.mock.calls[0]?.[0]?.headers).toEqual({});
  });
  it("reports a refused pick so the tab can return to the saved one", async () => {
    await expect(
      run({
        next: async () => {
          throw new Error(PICK_REJECTED);
        },
      }),
    ).rejects.toThrow(PICK_REJECTED);
    expect(events).toEqual([PICK_REJECTED_EVENT]);
  });
  it("an action marks every pick's kept data out of date; reads and the pick save do not", async () => {
    const note = vi.spyOn(await import("@/lib/control-choice-switch"), "noteDataAction");
    const next = vi.fn(async (_ctx?: Sent) => "ok");
    await run({ next, method: "GET" });
    await run({ next, method: "POST", headers: { [PICK_SAVE_HEADER]: "1" } });
    expect(note).not.toHaveBeenCalled();
    await run({ next, method: "POST" });
    expect(note).toHaveBeenCalledOnce();
    note.mockRestore();
  });
});
