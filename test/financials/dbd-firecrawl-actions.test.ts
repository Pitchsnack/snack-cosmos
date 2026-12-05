import { describe, expect, it } from "vitest";
import { financialActions } from "../../src/lib/financials/dbd-firecrawl.server";

describe("DBD financial-statement navigation", () => {
  it("opens the latest submitted fiscal year instead of the retired menu dropdown", () => {
    expect(financialActions(1)).toEqual([
      { type: "wait", milliseconds: 6000 },
      { type: "click", selector: ".tab1fiscal" },
      { type: "wait", milliseconds: 9000 },
    ]);
  });

  it.each([
    [2, ".finMenu:nth-of-type(2)"],
    [3, ".finMenu:nth-of-type(3)"],
  ] as const)("opens financial section %i after the statement workspace loads", (section, selector) => {
    expect(financialActions(section)).toEqual([
      { type: "wait", milliseconds: 6000 },
      { type: "click", selector: ".tab1fiscal" },
      { type: "wait", milliseconds: 9000 },
      { type: "click", selector },
      { type: "wait", milliseconds: 12000 },
    ]);
  });

  it("never uses the dropdown actions that abort DBD scraping", () => {
    for (const section of [1, 2, 3] as const) {
      expect(financialActions(section)).not.toContainEqual({ type: "click", selector: "#menu2" });
      expect(financialActions(section)).not.toContainEqual({
        type: "click",
        selector: ".nav-tabs.main .dropdown-menu li:nth-child(2) a",
      });
    }
  });
});
