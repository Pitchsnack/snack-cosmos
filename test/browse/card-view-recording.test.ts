import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const fixture = vi.hoisted(() => ({
  role: "seller" as string | null,
  control: false,
  profiles: [] as Row[],
  views: [] as Row[],
  controlChecks: 0,
}));

vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const chain = {
      middleware: () => chain,
      inputValidator: () => chain,
      handler: (handler: unknown) => handler,
    };
    return chain;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/lib/plan-access.server", () => ({ roleOf: async () => fixture.role }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: async (name: string) => {
      if (name !== "is_control") throw new Error(`Unexpected RPC: ${name}`);
      fixture.controlChecks += 1;
      return { data: fixture.control, error: null };
    },
    from: (table: string) => {
      const filters: ((row: Row) => boolean)[] = [];
      let head = false;
      const query = {
        select: (_columns: string, options?: { head?: boolean }) => {
          head = options?.head === true;
          return query;
        },
        eq: (key: string, value: unknown) => {
          filters.push((row) => row[key] === value);
          return query;
        },
        not: (key: string, _operator: string, _value: null) => {
          filters.push((row) => row[key] != null);
          return query;
        },
        limit: () => query,
        upsert: async (row: Row) => {
          fixture.views.push(row);
          return { error: null };
        },
        then: (resolve: (result: unknown) => unknown) => {
          const source = table === "buyer_profiles" ? fixture.profiles : fixture.views;
          const rows = source.filter((row) => filters.every((filter) => filter(row)));
          return resolve(head ? { count: rows.length, error: null } : { data: rows, error: null });
        },
      };
      return query;
    },
  },
}));

import { recordBrowseCardView } from "@/lib/card-views.functions";

type Handler = (input: {
  data: { kind: "investor"; id: string };
  context: { userId: string };
}) => Promise<{ counted: boolean; recorded: boolean }>;

const ownInvestor = "10000000-0000-4000-8000-000000000001";
const otherInvestor = "10000000-0000-4000-8000-000000000002";

function open(userId: string, investorId: string) {
  return (recordBrowseCardView as unknown as Handler)({
    data: { kind: "investor", id: investorId },
    context: { userId },
  });
}

beforeEach(() => {
  fixture.role = "seller";
  fixture.control = false;
  fixture.views = [];
  fixture.controlChecks = 0;
  fixture.profiles = [
    { investor_id: ownInvestor, user_id: "person-1", status: "live" },
    { investor_id: otherInvestor, user_id: "another-owner", status: "live" },
  ];
});

describe("Browse investor own-profile recording", () => {
  it("lets Control record and count a managed profile linked to its own account", async () => {
    fixture.role = "admin";
    fixture.control = true;
    await expect(open("person-1", ownInvestor)).resolves.toEqual({ counted: true, recorded: true });
    // Control's view keeps the page opened, never a sector (Control acts for many businesses).
    expect(fixture.views).toEqual([
      {
        investor_id: ownInvestor,
        user_id: "person-1",
        surface: "profile",
        viewer_sector: null,
        country: null,
      },
    ]);
    expect(fixture.controlChecks).toBe(1);
  });

  it("keeps the own-profile block for an ordinary seller", async () => {
    await expect(open("person-1", ownInvestor)).resolves.toEqual({
      counted: false,
      recorded: false,
    });
    expect(fixture.views).toEqual([]);
    expect(fixture.controlChecks).toBe(0);
  });

  it("does not record a non-Control Admin, including on their own profile", async () => {
    fixture.role = "admin";
    fixture.control = false;
    await expect(open("person-1", ownInvestor)).resolves.toEqual({
      counted: false,
      recorded: false,
    });
    expect(fixture.views).toEqual([]);
    expect(fixture.controlChecks).toBe(1);
  });

  it("still lets an ordinary seller record somebody else's profile", async () => {
    await expect(open("person-1", otherInvestor)).resolves.toEqual({
      counted: true,
      recorded: true,
    });
    expect(fixture.views).toEqual([
      {
        investor_id: otherInvestor,
        user_id: "person-1",
        surface: "profile",
        viewer_sector: null,
        country: null,
      },
    ]);
  });
});
