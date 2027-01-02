import { describe, expect, it } from "vitest";
import {
  mayPublishWithoutStoredData,
  publishDataNotice,
  publishDataState,
  validCompanyNumber,
} from "@/lib/company-data-publishing";
import { orderedReportPending, reportCounts } from "@/lib/report-order-state";
import type { HubRow } from "@/lib/reports-hub";
const reg = "0105552000951";
describe("Publishing data states", () => {
  it.each([
    [{ reg, stored: false }, "missing"],
    [{ reg, stored: false, running: true }, "extracting"],
    [{ reg, stored: true, justExtracted: true }, "extracted"],
    [{ reg, stored: false, error: "Register unavailable" }, "failed"],
    [{ reg, stored: true }, "stored"],
    [{ reg: null, stored: false }, "non_thai"],
    [{ reg: null, stored: false, individual: true }, "individual"],
  ] as const)("maps %j to %s", (input, state) => expect(publishDataState(input)).toBe(state));
  it("requires the explicit bypass, with no change for individual or non-Thai companies", () => {
    expect(mayPublishWithoutStoredData(reg, false, false)).toBe(false);
    expect(mayPublishWithoutStoredData(reg, false, true)).toBe(true);
    expect(mayPublishWithoutStoredData(reg, true, false)).toBe(true);
    expect(mayPublishWithoutStoredData(null, false, false)).toBe(true);
    expect(mayPublishWithoutStoredData(reg, false, false, true)).toBe(true);
  });
  it("uses the advisor registration-only wording", () => {
    expect(publishDataNotice("missing", true)?.text).toBe(
      "Its registration details can't be checked until it is.",
    );
    expect(publishDataNotice("extracted", true)?.text).toBe(
      "The data is stored. You can publish now.",
    );
  });
  it("names the reports that cannot be made without listing Shareholders", () => {
    expect(publishDataNotice("extracted", false, "", ["P&L analysis"])?.text).toContain(
      "These reports can't be made: P&L analysis.",
    );
  });
  it.each(["0105567000000", "0105500010000", "0105500101010", "1234567890123", "0105561234567"])(
    "requires correction for %s",
    (number) => expect(validCompanyNumber(number)).toBe(false),
  );
  it("accepts the Lakeshore and shared company numbers", () => {
    expect(validCompanyNumber(reg)).toBe(true);
    expect(validCompanyNumber("0105569101127")).toBe(true);
  });
});
describe("Ordered report presentation", () => {
  const row = (patch: Partial<HubRow>) =>
    ({
      key: "pnl",
      status: "in_progress",
      orderId: "order",
      buyerState: "yours",
      ...patch,
    }) as HubRow;
  it("keeps unfinished orders out of the unlocked count", () => {
    expect(
      reportCounts(
        [
          row({}),
          row({ key: "risk", status: "ready" }),
          row({ key: "valuation", buyerState: "plan", status: "ready", orderId: null }),
        ],
        "buyer",
      ),
    ).toEqual({ unlocked: 1, preparing: 1 });
  });
  it("never treats someone else's company order as the buyer's order", () =>
    expect(orderedReportPending(row({ buyerState: "plan" }), "buyer")).toBe(false));
  it("stops waiting when delivery makes the report ready", () =>
    expect(orderedReportPending(row({ status: "ready" }), "buyer")).toBe(false));
  it.each(["verification", "credit", "shareholders"] as const)(
    "preserves %s opening rules",
    (key) => expect(orderedReportPending(row({ key }), "buyer")).toBe(false),
  );
});
