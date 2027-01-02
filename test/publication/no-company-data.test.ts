/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic RPC and query-builder test doubles. */
import { beforeEach, describe, expect, it, vi } from "vitest";
const fx = vi.hoisted(() => ({
  stored: [] as string[],
  control: true,
  tables: {} as Record<string, any[]>,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => {
    const b: any = { middleware: () => b, inputValidator: () => b, handler: (fn: any) => fn };
    return b;
  },
}));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let rows =
        table === "dbd_company_records"
          ? fx.stored.map((registration_number) => ({ registration_number }))
          : [...(fx.tables[table] ?? [])];
      const b: any = {
        select: () => b,
        order: () => {
          rows.sort((a, c) => a.id.localeCompare(c.id));
          return b;
        },
        limit: (n: number) => {
          rows = rows.slice(0, n);
          return b;
        },
        gt: (_key: string, id: string) => {
          rows = rows.filter((row) => row.id > id);
          return b;
        },
        in: (key: string, values: string[]) => {
          rows = rows.filter((row) => values.includes(row[key]));
          return b;
        },
        then: (resolve: any) => Promise.resolve({ data: rows, error: null }).then(resolve),
      };
      return b;
    },
  },
}));
import { listNoCompanyData } from "@/lib/no-company-data.functions";
const context = {
  userId: "admin",
  supabase: {
    rpc: async (name: string) => ({ data: name === "is_control" ? fx.control : "admin" }),
  },
};
const load = () => (listNoCompanyData as any)({ context, data: {} });
beforeEach(() => {
  fx.control = true;
  fx.stored = [];
  fx.tables = {
    hidden_profiles: [
      {
        id: "s1",
        startup_id: "s1",
        ref_no: "PS-1043",
        approval_status: "live",
        decided_at: "2027-01-02",
        startups: { startup_name: "Company A", registered_number: "0105569101127" },
      },
      {
        id: "s2",
        startup_id: "s2",
        ref_no: "PS-1049",
        approval_status: "live",
        decided_at: "2027-01-01",
        startups: { startup_name: "Company A", registered_number: "0105569101127" },
      },
    ],
    buyer_profiles: [
      {
        id: "b1",
        investor_id: "b1",
        approval_status: "approved",
        buyer_relation: "corporate",
        ref_no: "INV-1001",
        decided_at: "2026-10-01",
        investors: { investor_name: "Lakeshore", registration_no: "0105552000951" },
      },
      {
        id: "b2",
        investor_id: "b2",
        approval_status: "approved",
        buyer_relation: "individual",
        investors: { investor_name: "Individual", registration_no: "0105557045103" },
      },
    ],
    advisor_firms: [
      {
        id: "a1",
        advisor_verification: "verified",
        name: "Advisor",
        ref_no: "ADV-1008",
        registration_no: "0105561234567",
        verified_at: "2026-11-01",
      },
      { id: "a2", advisor_verification: "verified", name: "Overseas", registration_no: null },
    ],
  };
});
describe("Confirmed companies without data", () => {
  it("lists all three company types, newest first, but excludes individuals and no-number firms", async () => {
    const result = await load();
    expect(result.total).toBe(4);
    expect(result.rows.map((r: any) => r.ref)).toEqual([
      "PS-1043",
      "PS-1049",
      "ADV-1008",
      "INV-1001",
    ]);
  });
  it("one stored shared number clears both company entries", async () => {
    fx.stored = ["0105569101127"];
    const result = await load();
    expect(result.total).toBe(2);
    expect(result.rows.some((r: any) => r.kind === "startup")).toBe(false);
  });
  it("marks failed check digits for correction instead of extraction", async () => {
    const result = await load();
    expect(result.rows.find((r: any) => r.ref === "ADV-1008").valid).toBe(false);
  });
  it("excludes companies that are not confirmed", async () => {
    fx.tables["buyer_profiles"]![0].approval_status = "in_review";
    expect((await load()).total).toBe(3);
  });
  it("refuses readers who are not Control Admin", async () => {
    fx.control = false;
    await expect(load()).rejects.toThrow("Control Admin only");
  });
});
