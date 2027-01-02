import { describe, expect, it, vi } from "vitest";
vi.mock("../../src/lib/reports-hub.server", () => ({ storedFinancialReport: vi.fn() }));
vi.mock("../../src/lib/reports-hub", () => ({ valuationCanGenerate: vi.fn() }));
import { produceSellerReports } from "../../src/lib/dbd-store.server";

function emptyFinancials(error: { message: string } | null = null) {
  const rpc = vi.fn(async () => ({ error }));
  const limit = vi.fn(async () => ({ data: [] }));
  const from = vi.fn(() => ({ select: () => ({ eq: () => ({ limit }) }) }));
  return { rpc, from };
}
describe("Register report producer", () => {
  it("makes verification on a register run even without financial statements", async () => {
    const sb = emptyFinancials();
    await produceSellerReports({}, sb, ["company"], "admin");
    expect(sb.rpc).toHaveBeenCalledExactlyOnceWith("make_register_verification", {
      _company: "company",
    });
    expect(sb.from).toHaveBeenCalledWith("financial_statements");
  });
  it("making reports from existing data always makes verification", async () => {
    const sb = emptyFinancials();
    await produceSellerReports({}, sb, ["company"], "admin");
    expect(sb.rpc).toHaveBeenCalledExactlyOnceWith("make_register_verification", {
      _company: "company",
    });
  });
  it("does not silently report success when verification fails", async () => {
    const sb = emptyFinancials({ message: "Failed" });
    await expect(produceSellerReports({}, sb, ["company"], "admin")).rejects.toThrow(
      "Company verification could not be made",
    );
    expect(sb.from).not.toHaveBeenCalled();
  });
});
