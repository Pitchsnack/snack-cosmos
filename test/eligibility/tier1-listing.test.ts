import { describe, expect, it } from "vitest";
import { operatingSince, publicExpressionPreview, takeoverPreview } from "@/lib/tier1-listing";
import { DEFAULT_CRITERIA, allPass, evaluateRules } from "@/lib/eligibility-review";
import { buildPublicListing } from "@/lib/public-listing";

describe("stored Founded & size", () => {
  it("shows the saved year and elapsed years, not the reference's sample", () => {
    expect(operatingSince(2013, 2026)).toBe("2013 · 13 years");
    expect(operatingSince(2013, 2026, true)).toBe("2013 · 13 ปี");
    expect(operatingSince(2025, 2026)).toBe("2025 · 1 year");
    expect(operatingSince(2025, 2026, true)).toBe("2025 · 1 ปี");
    expect(operatingSince(2026, 2026)).toBe("2026");
    expect(operatingSince(2026, 2026, true)).toBe("2026");
  });
  it("omits a missing, future or invalid founding year", () => {
    for (const year of [undefined, null, 0, 2027, NaN, 2013.5])
      expect(operatingSince(year, 2026)).toBeNull();
  });
  it("projects seller wizard founding and size without adding identity", () => {
    const listing = buildPublicListing(
      { startup_name: "Private company", year_founded: 2017, company_size: "11-50" },
      null,
      false,
    );
    expect(listing.yearFounded).toBe(2017);
    expect(listing.employees).toBe("11–50 employees");
    expect(JSON.stringify(listing)).not.toContain("Private company");
  });
});

describe("own public eligibility", () => {
  it("never includes the exclusion rule, terms or reviewer", () => {
    const c = {
      ...DEFAULT_CRITERIA,
      buyerTypesOn: true,
      buyerTypes: ["Private Equity"],
      excludeOn: true,
      excludeTerms: "SECRET SELLER EXCLUSION",
      reviewerId: "SECRET REVIEWER",
    };
    const preview = publicExpressionPreview(
      [
        { key: "type", ok: true },
        { key: "verified", ok: true },
        { key: "exclude", ok: false },
      ],
      c,
      true,
      ["Full acquisition"],
    );
    expect(preview.checks.map((x) => x.key)).toEqual(["type"]);
    expect(preview.verified).toBe(true);
    expect(preview.dealTypes).toEqual(["Full acquisition"]);
    expect(JSON.stringify(preview)).not.toMatch(/exclude|SECRET|reviewer/i);
  });
  it("does not change the underlying exclusion gate", () => {
    const c = { ...DEFAULT_CRITERIA, excludeOn: true, excludeTerms: "Blocked" };
    const b = {
      verified: true,
      type: null,
      actsFor: [],
      ticketBand: null,
      country: null,
      names: ["Blocked Capital"],
      sectors: [],
    };
    const checks = evaluateRules(c, b);
    expect(allPass(checks)).toBe(false);
    expect(publicExpressionPreview(checks, c, true, []).checks).toEqual([]);
    expect(allPass(checks)).toBe(false);
  });
  it("compares a preferred stake to the listing's deal type", () => {
    expect(takeoverPreview("Full acquisition", ["Full acquisition"])?.ok).toBe(true);
    expect(takeoverPreview("Full acquisition", ["Majority stake (above 51%)"])?.ok).toBe(false);
    expect(takeoverPreview("Full acquisition", ["full acquisition"])?.label).toContain(
      "matches your profile",
    );
  });
  it("does not claim an unconfirmed takeover preference passes", () => {
    const p = takeoverPreview("Full acquisition", []);
    expect(p?.ok).toBeNull();
    expect(p?.label).toContain("you confirm this when you express interest");
    expect(takeoverPreview(null, [])).toBeNull();
  });
  it("localises the takeover confirmation in Thai", () => {
    expect(takeoverPreview("Full acquisition", [], true)?.label).toContain(
      "คุณยืนยันเมื่อแสดงความสนใจ",
    );
    expect(takeoverPreview("Full acquisition", ["Full acquisition"], true)?.label).toContain(
      "ตรงกับโปรไฟล์ของคุณ",
    );
  });
});
