import { beforeEach, describe, expect, it, vi } from "vitest";
import { EMPTY_CHOICE, type ClientChoice } from "@/lib/control-client-groups";
const state = vi.hoisted(() => ({
  rows: {} as Record<string, Record<string, unknown>[]>,
  reads: [] as string[],
  control: true,
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      state.reads.push(table);
      let rows = state.rows[table] ?? [];
      const q = {
        select: () => q,
        eq: (k: string, v: unknown) => {
          rows = rows.filter((r) => r[k] === v);
          return q;
        },
        is: (k: string, v: unknown) => {
          rows = rows.filter((r) => (r[k] ?? null) === v);
          return q;
        },
        limit: () => q,
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (resolve: (v: unknown) => unknown) =>
          Promise.resolve({ data: rows, error: null }).then(resolve),
      };
      return q;
    },
  },
}));
import { checkControlClientChoice } from "@/lib/control-client-choice.server";
const ctx = {
  userId: "dan",
  supabase: { rpc: async () => ({ data: state.control, error: null }) },
};
const pick: ClientChoice = {
  ...EMPTY_CHOICE,
  clientMode: "client",
  clientKind: "seller",
  clientId: "root",
};
beforeEach(() => {
  state.control = true;
  state.reads = [];
  state.rows = {
    startups: [
      {
        id: "root",
        run_by: "pitchsnack",
        client_profile_kind: "seller",
        client_profile_id: "root",
        tenant_id: "own",
      },
    ],
    workspace_context: [{ user_id: "dan", active_tenant_id: "own" }],
    team_members: [{ id: "member", workspace_key: "control", removed_at: null }],
    team_client_leads: [
      { workspace_key: "control", client_kind: "seller", client_id: "root", member_id: "member" },
    ],
  };
});
describe("lightweight choice authorization", () => {
  it("checks only selected root/workspace/member/lead, no founders, media, register, counts or preference reads", async () => {
    await checkControlClientChoice(ctx, { ...pick, memberMode: "member", memberId: "member" });
    expect(new Set(state.reads)).toEqual(
      new Set([
        "startups",
        "investors",
        "advisor_firms",
        "workspace_context",
        "team_members",
        "team_client_leads",
      ]),
    );
  });
  it("requires Control before privileged reads", async () => {
    state.control = false;
    await expect(checkControlClientChoice(ctx, pick)).rejects.toThrow("Forbidden");
    expect(state.reads).toEqual([]);
  });
  it("rejects founder-run and non-root profiles", async () => {
    state.rows["startups"]![0]!.run_by = "founder";
    await expect(checkControlClientChoice(ctx, pick)).rejects.toThrow("Choose a client");
  });
  it("rejects a client outside the selected workspace", async () => {
    state.rows["workspace_context"]![0]!.active_tenant_id = "other";
    await expect(checkControlClientChoice(ctx, pick)).rejects.toThrow("Choose a client");
  });
  it("accepts a root outside the workspace when its managed member belongs to it", async () => {
    state.rows["startups"]![0]!.tenant_id = "other";
    state.rows["startups"]!.push({
      id: "child",
      run_by: "pitchsnack",
      client_profile_kind: "seller",
      client_profile_id: "root",
      tenant_id: "own",
    });
    await expect(checkControlClientChoice(ctx, pick)).resolves.toBeUndefined();
  });
  it("preserves global advisor visibility inside a group", async () => {
    state.rows["startups"]![0]!.tenant_id = "other";
    state.rows["advisor_firms"] = [
      {
        id: "advisor",
        run_by: "pitchsnack",
        client_profile_kind: "seller",
        client_profile_id: "root",
      },
    ];
    await expect(checkControlClientChoice(ctx, pick)).resolves.toBeUndefined();
  });
  it("rejects removed team members", async () => {
    state.rows["team_members"]![0]!.removed_at = "today";
    await expect(
      checkControlClientChoice(ctx, { ...EMPTY_CHOICE, memberMode: "member", memberId: "member" }),
    ).rejects.toThrow("active team member");
  });
  it("rejects a root led by a different member", async () => {
    state.rows["team_client_leads"]![0]!.member_id = "other";
    await expect(
      checkControlClientChoice(ctx, { ...pick, memberMode: "member", memberId: "member" }),
    ).rejects.toThrow("Choose a client");
  });
  it("keeps All clients and No client choices without a root read", async () => {
    await checkControlClientChoice(ctx, EMPTY_CHOICE);
    await checkControlClientChoice(ctx, { ...EMPTY_CHOICE, clientMode: "none" });
    expect(state.reads).toEqual([]);
  });
  it("excludes buyer-report company rows", async () => {
    state.rows["startups"]![0]!.buyer_company_reg = "123";
    await expect(checkControlClientChoice(ctx, pick)).rejects.toThrow("Choose a client");
  });
});
