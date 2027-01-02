/* eslint-disable @typescript-eslint/no-explicit-any -- Dynamic RPC and query-builder test doubles. */
import { beforeEach, describe, expect, it, vi } from "vitest";
const f = vi.hoisted(() => ({
  filings: true,
  income: true,
  position: true,
  valuation: false,
  saved: [] as any[],
  deliver: vi.fn(),
}));
vi.mock("@/lib/reports-hub.server", () => ({ storedFinancialReport: async () => ({}) }));
vi.mock("@/lib/reports-hub", async (original) => ({
  ...(await original<any>()),
  valuationCanGenerate: () => f.valuation,
}));
vi.mock("@/lib/credit-risk.server", () => ({
  makeCreditReport: async () => ({ missing: "Figures" }),
}));
vi.mock("@/lib/report-delivery.server", () => ({ deliverCompanyOrders: f.deliver }));
import { produceSellerReports } from "@/lib/dbd-store.server";
function client() {
  return {
    rpc: async () => ({ error: null }),
    from: (table: string) => {
      const data =
        table === "financial_statements"
          ? f.filings
            ? [{ id: "filing" }]
            : []
          : table === "income_statement_items"
            ? f.income
              ? [{ amount: 1 }]
              : []
            : table === "financial_position_items"
              ? f.position
                ? [{ amount: 1 }]
                : []
              : [];
      const q: any = {
        select: () => q,
        eq: () => q,
        not: () => q,
        in: () => q,
        limit: () => q,
        upsert: async (rows: any[]) => {
          f.saved.push(...rows);
          return { error: null };
        },
        then: (resolve: any) => Promise.resolve({ data, error: null }).then(resolve),
      };
      return q;
    },
  };
}
beforeEach(() => {
  f.filings = f.income = f.position = true;
  f.valuation = false;
  f.saved = [];
  f.deliver.mockClear();
});
describe("Reports are made only from usable stored lines", () => {
  it("no filed accounts makes only verification", async () => {
    f.filings = false;
    expect(await produceSellerReports({}, client(), ["company"], "admin")).toEqual({
      company: ["verification"],
    });
    expect(f.saved).toEqual([]);
  });
  it("a filing header alone cannot make statements, P&L or risk", async () => {
    f.income = f.position = false;
    expect(await produceSellerReports({}, client(), ["company"], "admin")).toEqual({
      company: ["verification"],
    });
  });
  it("balance-sheet-only data never marks P&L made", async () => {
    f.income = false;
    const result = await produceSellerReports({}, client(), ["company"], "admin");
    expect(result["company"]).toEqual(["verification", "statements", "risk"]);
    expect(f.saved.map((row) => row.report_key)).not.toContain("pnl");
  });
  it("complete accounts make the financial reports but valuation waits for peers", async () => {
    expect((await produceSellerReports({}, client(), ["company"], "admin"))["company"]).toEqual([
      "verification",
      "statements",
      "pnl",
      "risk",
    ]);
    expect(f.deliver).toHaveBeenCalledWith({}, expect.anything(), "company", false);
  });
  it("usable comparable companies allow valuation and delivery in the same run", async () => {
    f.valuation = true;
    expect((await produceSellerReports({}, client(), ["company"], "admin"))["company"]).toContain(
      "valuation",
    );
    expect(f.deliver).toHaveBeenCalledWith({}, expect.anything(), "company", true);
  });
});
