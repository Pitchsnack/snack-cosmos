import { describe, expect, it } from "vitest";
import { reportUnavailable } from "../../src/lib/reports-hub";
import type { HubRow } from "../../src/lib/reports-hub";
const row: Pick<HubRow, "key" | "status" | "generatedAt" | "buyerState"> = {
  key: "shareholders",
  status: "not_ordered",
  generatedAt: null,
  buyerState: "buy",
};
describe("Shareholders availability", () => {
  it("refuses new access for seller, buyer and Admin", () => {
    for (const mode of ["seller", "buyer", "admin"] as const)
      expect(reportUnavailable(row, mode)).toBe(true);
  });
  it("preserves existing ready reports for seller and Admin", () => {
    for (const mode of ["seller", "admin"] as const)
      expect(reportUnavailable({ ...row, status: "ready" }, mode)).toBe(false);
  });
  it("preserves the report for its buyer holder, not an unrelated buyer", () => {
    expect(reportUnavailable({ ...row, status: "ready", buyerState: "yours" }, "buyer")).toBe(
      false,
    );
    expect(reportUnavailable({ ...row, status: "ready" }, "buyer")).toBe(true);
  });
  it("does not change the other six reports", () => {
    for (const key of [
      "verification",
      "pnl",
      "statements",
      "valuation",
      "risk",
      "credit",
    ] as const) {
      expect(reportUnavailable({ ...row, key }, "buyer")).toBe(false);
    }
  });
});
