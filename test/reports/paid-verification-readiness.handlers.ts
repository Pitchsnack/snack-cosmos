import { beforeEach, describe, expect, it, vi } from "vitest";
import { adminViewStatus } from "../../src/lib/paid-reports";

const mocks = vi.hoisted(() => ({
  status: "needs_fix",
  checkedAt: "2026-12-06T12:23:20Z" as string | null,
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
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      const company = {
        id: "company",
        startup_name: "Cara Bakery",
        registered_number: "0745554005091",
        hidden_profiles: { ref_no: "PS-1052" },
      };
      const rows: Record<string, unknown[]> = {
        report_orders: [
          {
            id: "order",
            ref: "RO-1050",
            kind: "financials",
            status: "delivered",
            paid_at: "2026-12-04T13:15:29Z",
            startup_id: "company",
            startups: company,
          },
        ],
        startups: [company],
        dbd_company_records: [
          {
            registration_number: "0745554005091",
            source: "dbd",
            retrieved_at: "2026-12-06T12:23:20Z",
          },
        ],
        company_info_th: [{ startup_id: "company", registration_number: "0745554005091" }],
        company_verifications: [
          { company_id: "company", status: mocks.status, checked_at: mocks.checkedAt },
        ],
        company_report_records: [],
      };
      const query: Record<string, unknown> = {};
      for (const name of ["select", "in", "neq", "not", "order", "range", "eq", "is"])
        query[name] = () => query;
      query["then"] = (resolve: (value: unknown) => unknown) =>
        Promise.resolve({ data: rows[table] ?? [], error: null }).then(resolve);
      return query;
    },
  },
}));
import { getPaidCompany } from "../../src/lib/paid-reports.functions";

beforeEach(() => {
  mocks.status = "needs_fix";
  mocks.checkedAt = "2026-12-06T12:23:20Z";
});
const read = () =>
  (
    getPaidCompany as unknown as (
      input: unknown,
    ) => Promise<import("../../src/lib/paid-reports").PaidCompany>
  )({
    data: { startupId: "company" },
    context: { userId: "admin", supabase: { rpc: async () => ({ data: true }) } },
  });
describe("Paid reports canonical verification", () => {
  it.each(["needs_fix", "certified"])(
    "includes a completed %s report without a generated legacy record",
    async (status) => {
      mocks.status = status;
      const company = await read();
      expect(company.produced).toContain("verification");
      expect(adminViewStatus(company, "verification").tone).toBe("grey");
    },
  );
  it("does not treat unfinished checks as a made report", async () => {
    mocks.status = "checking";
    mocks.checkedAt = null;
    expect((await read()).produced).not.toContain("verification");
  });
});
