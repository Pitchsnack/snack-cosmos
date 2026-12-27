import { beforeEach, describe, expect, it, vi } from "vitest";
import { PROFILE_COLUMNS } from "../../src/lib/profile-columns";

type Row = Record<string, unknown>;
const fixture = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  reads: [] as { table: string; columns: string; ids: unknown[] }[],
  allowed: true,
  managed: [] as string[],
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
vi.mock("../../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("../../src/lib/plan-access.server", () => ({
  requireRole: async () => {
    if (!fixture.allowed) throw new Error("Seller required");
  },
}));
vi.mock("../../src/lib/workspace-scope.server", () => ({
  scopeStartupIds: async (_user: string, ids: string[]) => ids,
}));
vi.mock("../../src/lib/managed.server", () => ({
  managedInvestorIds: async () => new Set<string>(fixture.managed),
}));
vi.mock("../../src/lib/last-login.server", () => ({
  investorLoginSteps: async () => new Map<string, number>(),
}));
vi.mock("../../src/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: async () => ({ data: [], error: null }),
    storage: { from: () => ({ createSignedUrls: async () => ({ data: [] }) }) },
    from: (table: string) => {
      let columns = "*";
      const filters: ((row: Row) => boolean)[] = [];
      const query = {
        select: (value: string) => {
          columns = value;
          return query;
        },
        eq: (key: string, value: unknown) => {
          filters.push((row) => row[key] === value);
          return query;
        },
        in: (key: string, values: unknown[]) => {
          filters.push((row) => values.includes(row[key]));
          return query;
        },
        not: (key: string, _operator: string, _value: null) => {
          filters.push((row) => row[key] != null);
          return query;
        },
        limit: () => query,
        order: () => query,
        then: (resolve: (result: { data: Row[]; error: null }) => unknown) => {
          const rows = (fixture.tables[table] ?? []).filter((row) =>
            filters.every((filter) => filter(row)),
          );
          fixture.reads.push({
            table,
            columns,
            ids: rows.map((row) => row["id"] ?? row["investor_id"]),
          });
          const data =
            columns === "*" || columns.includes("startups:")
              ? rows
              : rows.map((row) =>
                  Object.fromEntries(
                    columns.split(",").map((key) => [key.trim(), row[key.trim()]]),
                  ),
                );
          return resolve({ data, error: null });
        },
      };
      return query;
    },
  },
}));

import {
  listSellerFavourites,
  loadSellerFavourites,
} from "../../src/lib/investor-browse.functions";

const approvedAt = "2026-12-12T18:00:00.000Z";
const expiresAt = "2028-12-12T18:00:00.000Z";
function deal(investorId: string | null, extra: Row = {}): Row {
  return {
    buyer_user_id: "shared-account",
    investor_id: investorId,
    startup_id: "seller-company",
    hidden_profile_id: "listing",
    status: "active",
    nda_requested_at: "2026-12-10T18:00:00.000Z",
    nda_approved_at: approvedAt,
    nda_expires_at: expiresAt,
    ended_at: null,
    ...extra,
  };
}
function privateReads() {
  return fixture.reads.filter(
    (read) =>
      (read.table === "investors" &&
        (read.columns === "*" || read.columns === PROFILE_COLUMNS.investors)) ||
      (read.table === "buyer_profiles" && read.columns.includes("private_description")) ||
      read.table === "startup_investors",
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-12T19:01:00.000Z"));
  fixture.allowed = true;
  fixture.managed = [];
  fixture.reads = [];
  fixture.tables = {
    saved_investors: ["primary", "extra", "requested"].map((id) => ({
      investor_id: id,
      user_id: "seller",
      created_at: "2026-12-11T00:00:00.000Z",
    })),
    startup_ownership: [{ startup_id: "seller-company", owning_agent_user_id: "seller" }],
    startup_users: [],
    hidden_profiles: [{ id: "listing", ref_no: "PS-1004" }],
    deal_pipelines: [deal("primary"), deal("requested", { nda_approved_at: null })],
    buyer_profiles: ["primary", "extra", "requested"].map((id) => ({
      id: `row-${id}`,
      investor_id: id,
      user_id: "shared-account",
      is_primary: id === "primary",
      status: "live",
      ref_no: id,
      description: `Public ${id}`,
      private_description: `Confidential ${id}`,
      people: [
        {
          name: `Person ${id}`,
          role: "Director",
          email: `${id}@example.test`,
          phone: "private-phone",
        },
      ],
    })),
    investors: ["primary", "extra", "requested"].map((id) => ({
      id,
      investor_name: `Secret ${id}`,
      investor_type: "Private Equity",
      logo_url: `https://example.test/${id}.png`,
      website_url: `https://example.test/${id}`,
      linkedin_url: `https://example.test/linkedin/${id}`,
      email: `${id}@example.test`,
      short_description: `Secret description ${id}`,
      long_description: `Private long ${id}`,
      created_at: "2026-11-30T17:30:00.000Z",
    })),
    users: [{ id: "shared-account", created_at: "2026-10-05T03:12:45.000Z" }],
    startup_investors: [],
  };
});

describe("seller investor profile-specific NDA privacy", () => {
  it("unlocks only the profile with its own approved NDA and preserves its private fields", async () => {
    const rows = await loadSellerFavourites("seller");
    expect(rows.find((row) => row.id === "primary")).toMatchObject({
      status: "approved",
      listingCode: "PS-1004",
      priv: {
        investor_name: "Secret primary",
        logo_signed_url: "https://example.test/primary.png",
        website_url: "https://example.test/primary",
        ndaApprovedAt: approvedAt,
        ndaValidUntil: expiresAt,
        private_description: "Confidential primary",
        people: [
          {
            name: "Person primary",
            role: "Director",
            email: "primary@example.test",
            phone: "private-phone",
          },
        ],
      },
    });
  });

  it("sends no private payload for another profile on the same account", async () => {
    const rows = await loadSellerFavourites("seller");
    const extra = rows.find((row) => row.id === "extra");
    expect(extra).toMatchObject({ status: "saved", name: null, priv: null, ndaRequestedAt: null });
    expect(JSON.stringify(extra)).not.toMatch(
      /Secret extra|Confidential extra|Person extra|extra@example|private-phone|example.test/,
    );
    expect(privateReads()).toHaveLength(3);
    for (const read of privateReads())
      expect(read.ids).toEqual(
        read.table === "startup_investors"
          ? []
          : read.table === "buyer_profiles"
            ? ["row-primary"]
            : ["primary"],
      );
  });

  it("keeps a separate profile's own request requested, with no private details", async () => {
    const rows = await loadSellerFavourites("seller");
    expect(rows.find((row) => row.id === "requested")).toMatchObject({
      status: "requested",
      priv: null,
      name: null,
    });
    expect(rows.map((row) => row.id)).toEqual(["primary", "requested", "extra"]);
  });

  it("resolves an account-only historical deal only to its primary profile", async () => {
    fixture.tables["deal_pipelines"] = [deal(null)];
    const rows = await loadSellerFavourites("seller");
    expect(rows.filter((row) => row.status === "approved").map((row) => row.id)).toEqual([
      "primary",
    ]);
    expect(rows.find((row) => row.id === "extra")?.priv).toBeNull();
    expect(
      fixture.reads
        .filter(
          (read) => read.table === "buyer_profiles" && read.columns === "user_id, investor_id",
        )
        .map((read) => read.ids),
    ).toEqual([["row-primary"]]);
  });

  it("never substitutes the primary profile for an explicit extra-profile deal", async () => {
    fixture.tables["deal_pipelines"] = [deal("extra")];
    const rows = await loadSellerFavourites("seller");
    expect(rows.filter((row) => row.status === "approved").map((row) => row.id)).toEqual(["extra"]);
    expect(rows.find((row) => row.id === "primary")?.priv).toBeNull();
  });

  it("fails closed when a historical deal has no primary profile", async () => {
    fixture.tables["deal_pipelines"] = [deal(null)];
    fixture.tables["buyer_profiles"] = (fixture.tables["buyer_profiles"] ?? []).filter(
      (row) => !row["is_primary"],
    );
    const rows = await loadSellerFavourites("seller");
    expect(rows.map((row) => row.status)).toEqual(["saved", "saved"]);
    expect(privateReads()).toEqual([]);
  });

  it.each([
    { status: "ended" },
    { ended_at: "2026-12-12T18:30:00.000Z" },
    { nda_expires_at: "2026-12-12T19:01:00.000Z" },
    { nda_expires_at: null, nda_approved_at: "2024-01-01T00:00:00.000Z" },
  ])("does not unlock a closed or expired NDA: %j", async (extra) => {
    fixture.tables["deal_pipelines"] = [deal("primary", extra)];
    const rows = await loadSellerFavourites("seller");
    expect(rows.every((row) => row.status === "saved" && row.priv === null)).toBe(true);
    expect(privateReads()).toEqual([]);
  });

  it("does not add an unsaved unrelated profile to the seller's Watchlist", async () => {
    fixture.tables["saved_investors"] = [];
    const rows = await loadSellerFavourites("seller");
    expect(rows.map((row) => row.id)).toEqual(["primary", "requested"]);
  });

  it("keeps approved ahead of requested for the same profile across seller businesses", async () => {
    fixture.tables["deal_pipelines"] = [
      deal("primary", { nda_approved_at: null }),
      deal("primary"),
      deal("primary", { nda_approved_at: null }),
    ];
    const rows = await loadSellerFavourites("seller");
    expect(rows.find((row) => row.id === "primary")).toMatchObject({
      status: "approved",
      priv: { ndaApprovedAt: approvedAt },
    });
    expect(rows.find((row) => row.id === "extra")?.priv).toBeNull();
  });

  it("preserves an ordinary single-profile account's approved view", async () => {
    fixture.tables["buyer_profiles"] = (fixture.tables["buyer_profiles"] ?? []).filter(
      (row) => row["is_primary"],
    );
    const rows = await loadSellerFavourites("seller");
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: "primary",
      status: "approved",
      priv: { investor_name: "Secret primary" },
    });
  });

  it("the shared server function returns the same privacy-safe result", async () => {
    type Handler = (input: {
      context: { userId: string };
    }) => ReturnType<typeof loadSellerFavourites>;
    const rows = await (listSellerFavourites as unknown as Handler)({
      context: { userId: "seller" },
    });
    expect(rows.filter((row) => row.priv !== null).map((row) => row.id)).toEqual(["primary"]);
  });

  it("checks seller access before any privileged read", async () => {
    fixture.allowed = false;
    await expect(loadSellerFavourites("seller")).rejects.toThrow("Seller required");
    expect(fixture.reads).toEqual([]);
  });
});

describe("PitchSnack member since", () => {
  it("sends the owning account's created month and never the exact date", async () => {
    const rows = await loadSellerFavourites("seller");
    expect(rows.map((row) => row.memberSince)).toEqual(["2026-10", "2026-10", "2026-10"]);
    expect(JSON.stringify(rows.filter((row) => !row.priv))).not.toMatch(
      /2026-10-05|03:12:45|17:30:00/,
    );
    expect(Object.keys(rows[0]?.priv ?? {})).not.toContain("memberSince");
  });

  it("uses the profile's own created month (Bangkok) when Managed by PitchSnack", async () => {
    fixture.managed = ["extra"];
    const rows = await loadSellerFavourites("seller");
    // 30 Nov 17:30 UTC is already 1 Dec in Bangkok.
    expect(rows.find((row) => row.id === "extra")?.memberSince).toBe("2026-12");
    expect(rows.find((row) => row.id === "primary")?.memberSince).toBe("2026-10");
  });

  it("sends no month when no date is stored", async () => {
    fixture.tables["users"] = [];
    const rows = await loadSellerFavourites("seller");
    expect(rows.every((row) => row.memberSince === null)).toBe(true);
  });
});
