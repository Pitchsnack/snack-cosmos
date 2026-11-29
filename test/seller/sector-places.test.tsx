import { describe, expect, it } from "vitest";
import { applyAnswerTags, isPlace, offerParts, sectorSaveRefused, splitMarkets } from "@/lib/sector-answer";
import { BIZ_TYPES } from "@/lib/business-types";
import { readFileSync } from "node:fs";

describe("one places list", () => {
  it.each(["Vietnam", "เวียดนาม", "Malaysia", "UK", "Hong Kong", "Chiang Mai", "ASEAN", " vietnam "])("%s is a place", (t) => expect(isPlace(t)).toBe(true));
  it.each(["Retailers", "Restaurants & hotels"])("%s is not a place", (t) => expect(isPlace(t)).toBe(false));
  it("description: retailers to Vietnam and Thailand from Bangkok", () => {
    const r = offerParts([], ["Retailers", "Vietnam", "Thailand"], null, "Bangkok");
    expect(r.customers).toEqual(["Retailers"]);
    expect(r.places).toEqual(["Vietnam", "Thailand"]);
  });
  it("founder line 4 uses the same split", () => {
    expect(splitMarkets(["Retailers", "Vietnam", "Thailand"])).toEqual({ who: ["Retailers"], where: ["Vietnam", "Thailand"] });
  });
});

describe("seller sector changes only through Change", () => {
  it("Change pop-up offers 16 tiles including Other", () => {
    expect(BIZ_TYPES.length).toBe(16);
    expect(BIZ_TYPES.some((t) => t.key === "other")).toBe(true);
  });
  it("Other removes the Sector tags", () => {
    const r = applyAnswerTags({ p: [], pTh: [], m: [], mTh: [] }, null, { type: "wholesale", kind: "chemicals_and_plastics" });
    expect(r.p.length).toBe(1);
    const o = applyAnswerTags(r, { type: "wholesale", kind: "chemicals_and_plastics" }, { type: "other" });
    expect(o).toEqual({ p: [], pTh: [], m: [], mTh: [] });
  });
  it("server refuses sector without sectorPick", () => {
    expect(sectorSaveRefused("Commerce", "Agribusiness", undefined)).toBe(true);
    expect(sectorSaveRefused("Commerce", "Agribusiness", { type: "other" })).toBe(false);
    expect(sectorSaveRefused("Commerce", "Commerce", undefined)).toBe(false);
    expect(sectorSaveRefused("Commerce", undefined, undefined)).toBe(false);
  });
  it("seller Edit information has no SET dropdown beside the answer", () => {
    const src = readFileSync("src/components/startups/sector-fields.tsx", "utf8");
    expect(src).toMatch(/\{answer \? \(\s*<p data-testid="seller-set-sector"/);
  });
});
