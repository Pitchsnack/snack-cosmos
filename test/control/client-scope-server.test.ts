import { buildClientGroups, EMPTY_CHOICE } from "@/lib/control-client-groups";
import { describe, it, expect, vi, beforeEach } from "vitest";
const state = vi.hoisted(() => ({
  control: true,
  cap: 1000,
  tables: {} as Record<string, unknown[]>,
  rpc: vi.fn(),
  reads: [] as string[],
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: (name: string, args: unknown) => {
      state.rpc(name, args);
      return Promise.resolve({
        data: name === "is_control" ? state.control : null,
        error: name === "control_group_counts" ? { message: "Forbidden" } : null,
      });
    },
    from: (table: string) => {
      state.reads.push(table);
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
          resolve({ data: (state.tables[table] ?? []).slice(offset, offset + state.cap) }),
      };
      return q;
    },
  },
}));
import {
  scopeControlProfiles,
  controlInventoryIds,
  creationWorkspace,
  projectPipelineClients,
  loadClientWorkspace,
} from "@/lib/control-client-groups.server";
beforeEach(() => {
  state.control = true;
  state.cap = 1000;
  state.rpc.mockClear();
  state.reads = [];
  state.tables = {
    startups: [
      {
        id: "business",
        registered_name: "Test company",
        created_at: "2026-12-26",
        updated_at: "2026-12-26",
        tenant_id: null,
      },
    ],
    users: [{ email: "control@example.test", account_role: "admin" }],
  };
});
describe("Stored private client contacts", () => {
  it("reads each root's stored contacts without substituting the team lead", async () => {
    state.tables["startups"] = [
      {
        id: "seller",
        registered_name: "Seller",
        contact_number: "02-111",
        email: "seller@example.test",
        updated_at: "2026-12-26",
      },
    ];
    state.tables["startup_founders"] = [
      {
        id: "founder",
        startup_id: "seller",
        full_name: "Seller person",
        position: "Founder",
        created_at: "2026-12-01",
      },
    ];
    state.tables["investors"] = [{ id: "buyer", legal_name: "Buyer", updated_at: "2026-12-26" }];
    state.tables["buyer_profiles"] = [
      {
        id: "bp",
        investor_id: "buyer",
        contact_number: "02-222",
        people: [{ name: "Buyer person", role: "Partner" }],
      },
    ];
    state.tables["advisor_firms"] = [
      {
        id: "advisor",
        name: "Advisor",
        contact_name: "Advisor person",
        contact_position: "Director",
        phone: "02-333",
        updated_at: "2026-12-26",
      },
    ];
    const result = await loadClientWorkspace(
      { userId: "user", supabase: { rpc: async () => ({ data: true }) } },
      false,
    );
    expect(result.profiles.find((p) => p.id === "seller")).toMatchObject({
      contact: "Seller person",
      contactRole: "Founder",
      phone: "02-111",
    });
    expect(result.profiles.find((p) => p.id === "buyer")).toMatchObject({
      contact: "Buyer person",
      contactRole: "Partner",
      phone: "02-222",
    });
    expect(result.profiles.find((p) => p.id === "advisor")).toMatchObject({
      contact: "Advisor person",
      contactRole: "Director",
      phone: "02-333",
    });
  });
});
describe("Control filtering with the existing service readers", () => {
  it("does not call a session-only count RPC from service-backed filtering", async () => {
    expect(await scopeControlProfiles("user", "seller", ["business", "other"])).toEqual([
      "business",
    ]);
    expect(state.rpc.mock.calls.some(([name]) => name === "control_group_counts")).toBe(false);
  });
  it("the fast inventory keeps authorization but omits optional founder and count reads", async () => {
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const dto = await loadClientWorkspace({ userId: "user", supabase: sb }, false, true);
    expect(dto.profiles.map((p) => p.id)).toEqual(["business"]);
    expect(state.reads).not.toContain("startup_founders");
    expect(state.reads).not.toContain("dbd_company_records");
    expect(state.rpc.mock.calls.some(([name]) => name === "is_control")).toBe(true);
    expect(state.rpc.mock.calls.some(([name]) => name === "control_group_counts")).toBe(false);
  });
  it("preserves normal callers' IDs and avoids all Control queries", async () => {
    state.control = false;
    expect(await scopeControlProfiles("normal", "seller", ["a", "b"])).toEqual(["a", "b"]);
    expect(await controlInventoryIds("normal", "buyer")).toBeNull();
  });
  it("uses the persisted member filter rather than granting a broader scope", async () => {
    state.tables.control_workspace_preferences = [
      { initialized: true, client_mode: "all", member_mode: "member", member_id: null },
    ];
    expect(await scopeControlProfiles("user", "seller", ["business"])).toEqual([]);
  });
  it("freezes the original workspace despite later header changes", async () => {
    state.tables.control_workspace_preferences = [
      { pending_origins: { held: { kind: "seller", workspaceId: "original" } } },
    ];
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    expect(
      await creationWorkspace({ userId: "user", supabase: sb }, "held", "seller", "later"),
    ).toBe("original");
  });
  it("rejects an expired opening before creation", async () => {
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    await expect(
      creationWorkspace({ userId: "user", supabase: sb }, "missing", "buyer", null),
    ).rejects.toThrow("no longer valid");
  });

  it("continues after a short successful response instead of losing profiles", async () => {
    state.cap = 1;
    state.tables.startups = [{ id: "a" }, { id: "b" }];
    expect(await scopeControlProfiles("user", "seller", ["a", "b"])).toEqual(["a", "b"]);
  });
  it("uses the client name for grouping without changing the deal's own company chip", async () => {
    const base = {
      ref: "REF",
      since: null,
      live: true,
      updatedAt: "2026-12-26",
      workspaceId: null,
      registration: null,
      email: null,
      contact: null,
      sector: null,
      hq: null,
      rootKind: "buyer" as const,
      rootId: "fund",
    };
    const profiles = [
      { ...base, kind: "buyer" as const, id: "fund", name: "Group name" },
      { ...base, kind: "seller" as const, id: "business", name: "Business legal name" },
    ];
    const dto = {
      profiles,
      groups: buildClientGroups(profiles, []),
      members: [],
      choice: { ...EMPTY_CHOICE },
      admin: true,
    };
    const sb = (await import("@/integrations/supabase/client.server")).supabaseAdmin;
    const rows = [
      {
        startupId: "business",
        ownCompanyName: "Business legal name",
        ownClient: { id: "business" },
      },
    ];
    await projectPipelineClients({ userId: "user", supabase: sb }, rows, "seller", dto);
    expect(rows[0]).toMatchObject({
      ownCompanyName: "Business legal name",
      ownClientName: "Group name",
      ownClient: { id: "buyer:fund" },
    });
  });
  it("the register tick requires an actual stored register record", async () => {
    state.tables.startups = [];
    state.tables.investors = [
      {
        id: "fund",
        investor_name: "Fund",
        client_profile_kind: "buyer",
        client_profile_id: "fund",
        registration_no: "stored",
        tenant_id: "workspace",
      },
    ];
    const ctx = {
      userId: "user",
      supabase: {
        rpc: async (name: string) => ({ data: name === "is_control" ? true : {}, error: null }),
      },
    };
    state.tables.tenants = [{ id: "workspace", tenant_name: "Client workspace" }];
    state.tables.dbd_company_records = [{ registration_number: "stored" }];
    const dto = await loadClientWorkspace(ctx);
    expect(dto.groups[0]?.root.registrationChecked).toBe(true);
    expect(dto.workspaceNames?.["workspace"]).toBe("Client workspace");
    state.tables.dbd_company_records = [];
    expect((await loadClientWorkspace(ctx)).groups[0]?.root.registrationChecked).toBe(false);
  });
});
