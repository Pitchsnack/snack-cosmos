import { describe, expect, it } from "vitest";
import {
  LISTING_REVENUE_RANGES,
  inRevenueRange,
  listingRevenueRange,
} from "../../src/lib/revenue-range";

describe("Browse listings revenue filter", () => {
  it("offers the six ranges a listing's card shows, in the app's order", () => {
    expect(LISTING_REVENUE_RANGES.map((r) => r.label)).toEqual([
      "Under ฿50M",
      "฿50M – 100M",
      "฿100M – 250M",
      "฿250M – 500M",
      "฿500M – 1B",
      "฿1B +",
    ]);
  });

  it("Any revenue keeps every listing, including one with no revenue stated", () => {
    expect(inRevenueRange("฿50M – 100M", "all")).toBe(true);
    expect(inRevenueRange(null, "all")).toBe(true);
  });

  it("a picked range keeps only listings whose public range is that range", () => {
    const [under, second] = LISTING_REVENUE_RANGES.map((r) => r.value);
    expect(inRevenueRange("฿50M – 100M", second ?? "")).toBe(true);
    expect(inRevenueRange("฿50M – 100M", under ?? "")).toBe(false);
    expect(inRevenueRange("฿100M – 250M", second ?? "")).toBe(false);
  });

  it("a listing whose card says Not stated drops out while a range is picked", () => {
    for (const r of LISTING_REVENUE_RANGES) {
      expect(inRevenueRange(null, r.value)).toBe(false);
      expect(inRevenueRange("", r.value)).toBe(false);
    }
  });

  it("older wordings of the lowest range are the same range", () => {
    const lowest = LISTING_REVENUE_RANGES[0]?.value;
    expect(listingRevenueRange("Below ฿50M")).toBe(lowest);
    expect(listingRevenueRange("Under ฿50M")).toBe(lowest);
    expect(listingRevenueRange("ต่ำกว่า ฿50M")).toBe(lowest);
    expect(listingRevenueRange("฿50M-100M")).toBe(LISTING_REVENUE_RANGES[1]?.value);
  });
});
