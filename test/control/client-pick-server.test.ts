import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CHOICE, type ClientChoice } from "@/lib/control-client-groups";
import { encodePick, PICK_HEADER, PICK_REJECTED, PICK_USED_HEADER } from "@/lib/control-pick";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const MEMBER = "33333333-3333-4333-8333-333333333333";
const state = vi.hoisted(() => ({
  headers: {} as Record<string, string>,
  sent: {} as Record<string, string>,
  tables: {} as Record<string, unknown[]>,
  claims: { sub: "dan" } as { sub?: string } | null,
  check: vi.fn(async (_ctx: { userId: string }, _pick: unknown) => {}),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: (name: string) => state.headers[name],
  setResponseHeader: (name: string, value: string) => {
    state.sent[name] = value;
  },
}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getClaims: async () =>
        state.claims ? { data: { claims: state.claims }, error: null } : { data: null, error: {} },
    },
  }),
}));
vi.mock("@/lib/control-client-choice.server", () => ({ checkControlClientChoice: state.check }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: async () => ({ data: true, error: null }),
    from: (table: string) => {
      let offset = 0;
      const q: Record<string, unknown> = {
        select: () => q,
        eq: () => q,
        is: () => q,
        in: () => q,
        order: () => q,
        range: (from: number) => {
          offset = from;
          return q;
        },
        single: () => Promise.resolve({ data: state.tables[table]?.[0] ?? null }),
        maybeSingle: () => Promise.resolve({ data: state.tables[table]?.[0] ?? null }),
        then: (resolve: (value: { data: unknown[] }) => unknown) =>
          resolve({ data: (state.tables[table] ?? []).slice(offset, offset + 1000) }),
      };
      return q;
    },
  },
}));
import { checkRequestedPick, requestedPick } from "@/lib/control-pick.server";
import { controlInventoryIds, loadClientWorkspace } from "@/lib/control-client-groups.server";

const pick = (id: string, member: string | null = null): ClientChoice => ({
  clientMode: "client",
  clientKind: "seller",
  clientId: id,
  memberMode: member ? "member" : "everyone",
  memberId: member,
});
const root = (id: string) => ({
  id,
  registered_name: id,
  updated_at: "2027-01-01",
  tenant_id: null,
  client_profile_kind: "seller",
  client_profile_id: id,
});
const ask = (choice: ClientChoice | null) => {
  state.headers = choice ? { [PICK_HEADER]: encodePick(choice), authorization: "Bearer t" } : {};
  state.sent = {};
};
beforeEach(() => {
  process.env["SUPABASE_URL"] = "https://example.test";
  process.env["SUPABASE_PUBLISHABLE_KEY"] = "key";
  state.claims = { sub: "dan" };
  state.check.mockReset();
  state.check.mockResolvedValue(undefined);
  state.tables = {
    startups: [root(A), root(B)],
    team_members: [{ id: MEMBER, name: "Mali", role: "Lead", work_email: "mali@example.test" }],
    team_client_leads: [{ client_kind: "seller", client_id: B, member_id: MEMBER }],
    users: [{ email: "dan@example.test", account_role: "admin" }],
    // The account's saved pick, last written by another tab.
    control_workspace_preferences: [
      {
        initialized: true,
        client_mode: "client",
        client_kind: "seller",
        client_id: B,
        member_mode: "everyone",
        member_id: null,
      },
    ],
  };
  ask(null);
});

describe("the server answers for the pick the request names", () => {
  it("two tabs on different clients each get their own client, whatever pick is saved", async () => {
    ask(pick(A));
    expect(await controlInventoryIds("dan", "seller")).toEqual([A]);
    ask(pick(B));
    expect(await controlInventoryIds("dan", "seller")).toEqual([B]);
    ask({ ...EMPTY_CHOICE });
    expect(await controlInventoryIds("dan", "seller")).toEqual([A, B]);
    expect(state.sent).toEqual({});
  });
  it("a request that names no pick uses the saved pick and says which one", async () => {
    expect(await controlInventoryIds("dan", "seller")).toEqual([B]);
    expect(state.sent[PICK_USED_HEADER]).toBe(encodePick(pick(B)));
  });
  it("refuses a client the caller can not see instead of answering for another pick", async () => {
    ask(pick("44444444-4444-4444-8444-444444444444"));
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    await expect(loadClientWorkspace({ userId: "dan", supabase: sb }, false, true)).rejects.toThrow(
      PICK_REJECTED,
    );
  });
  it("refuses a removed team member and a client led by someone else", async () => {
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    ask({
      ...EMPTY_CHOICE,
      memberMode: "member",
      memberId: "55555555-5555-4555-8555-555555555555",
    });
    await expect(loadClientWorkspace({ userId: "dan", supabase: sb }, false, true)).rejects.toThrow(
      PICK_REJECTED,
    );
    ask(pick(A, MEMBER));
    await expect(loadClientWorkspace({ userId: "dan", supabase: sb }, false, true)).rejects.toThrow(
      PICK_REJECTED,
    );
    ask(pick(B, MEMBER));
    expect(
      (await loadClientWorkspace({ userId: "dan", supabase: sb }, false, true)).choice,
    ).toEqual(pick(B, MEMBER));
  });
  it("the saved pick still falls back to All clients when it is no longer available", async () => {
    state.tables["startups"] = [root(A)];
    expect(await controlInventoryIds("dan", "seller")).toEqual([A]);
    expect(state.sent[PICK_USED_HEADER]).toBe(encodePick(EMPTY_CHOICE));
  });
});

describe("every request that names a pick is checked before its handler runs", () => {
  it("checks the named pick for the signed-in caller, on reads and actions alike", async () => {
    ask(pick(A));
    await checkRequestedPick();
    expect(state.check).toHaveBeenCalledTimes(1);
    expect(state.check.mock.calls[0]?.[0]).toMatchObject({ userId: "dan" });
    expect(state.check.mock.calls[0]?.[1]).toEqual(pick(A));
  });
  it("stops the request when the caller may not use the pick", async () => {
    ask(pick(A));
    state.check.mockRejectedValue(new Error("Forbidden"));
    await expect(checkRequestedPick()).rejects.toThrow(PICK_REJECTED);
  });
  it("stops a malformed pick and an invalid sign-in", async () => {
    state.headers = { [PICK_HEADER]: "{}", authorization: "Bearer t" };
    await expect(requestedPick()).rejects.toThrow(PICK_REJECTED);
    await expect(checkRequestedPick()).rejects.toThrow(PICK_REJECTED);
    ask(pick(A));
    state.claims = null;
    await expect(checkRequestedPick()).rejects.toThrow("Unauthorized");
    expect(state.check).not.toHaveBeenCalled();
  });
  it("changes nothing for requests that name no pick", async () => {
    await checkRequestedPick();
    expect(state.check).not.toHaveBeenCalled();
  });
});
