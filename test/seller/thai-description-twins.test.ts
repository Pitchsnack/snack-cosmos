import { describe, expect, it } from "vitest";
import { applyTagTwinTranslations, planTagTwins } from "@/lib/tag-twins";
import { composeDescription, descriptionStoryAnswers, thaiSales } from "@/lib/description-story";
import type { ListingSource } from "@/lib/public-listing";

const PS1048 = {
  sector_pick: { type: "manufacturing", kind: "machinery" }, city: "Bangkok", year_founded: 2026, company_size: "1-10",
  last_year_revenue: "฿100M – 250M",
  product_tags: ["Industrial chemicals", "Factory automation", "Industrial machinery"],
  market_tags: ["Industrial distributors", "Manufacturers", "Bangkok", "Thailand"],
};
const TWINS: Record<string, string> = {
  "Industrial chemicals": "เคมีภัณฑ์อุตสาหกรรม", "Factory automation": "ระบบอัตโนมัติในโรงงาน", "Industrial machinery": "เครื่องจักรอุตสาหกรรม",
  "Industrial distributors": "ผู้จัดจำหน่ายสินค้าอุตสาหกรรม", Manufacturers: "ผู้ผลิต",
};
const withTwins = () => {
  const plan = planTagTwins({ ...PS1048, product_tags_th: [], market_tags_th: [] });
  return { ...PS1048, ...applyTagTwinTranslations(plan, plan.jobs.map((j) => TWINS[j.text] ?? "")) } as unknown as ListingSource;
};
const story = (src: ListingSource, lang: "en" | "th") => ({ mode: "lines" as const, lang, handover: null, parts: descriptionStoryAnswers(src, lang, {}) });

describe("Thai tag twins", () => {
  it("adding an English tag asks for its Thai twin", () => {
    const plan = planTagTwins({ product_tags: ["Factory automation"], product_tags_th: [] });
    expect(plan.jobs).toEqual([{ field: "product", index: 0, text: "Factory automation" }]);
  });
  it("places take their Thai name from the list", () => {
    const plan = planTagTwins({ market_tags: ["Bangkok", "Thailand", "Vietnam"], market_tags_th: [] });
    expect(plan.market_tags_th).toEqual(["กรุงเทพมหานคร", "ประเทศไทย", "เวียดนาม"]);
    expect(plan.jobs).toEqual([]);
  });
  it("a typed Thai twin stays", () => {
    const plan = planTagTwins({ product_tags: ["Factory automation"], product_tags_th: ["ออโตเมชัน"] }, { product_tags: [], product_tags_th: [] });
    expect(plan.product_tags_th).toEqual(["ออโตเมชัน"]);
    expect(plan.jobs).toEqual([]);
  });
  it("removing an English tag removes its twin", () => {
    const prev = { product_tags: ["A tag", "B tag"], product_tags_th: ["แท็กเอ", "แท็กบี"] };
    expect(planTagTwins({ product_tags: ["B tag"], product_tags_th: ["แท็กเอ", "แท็กบี"] }, prev).product_tags_th).toEqual(["แท็กบี"]);
  });
});

describe("Thai description", () => {
  it("PS-1048 line 2 reads from the Thai twins", () => {
    expect(composeDescription(story(withTwins(), "th"))).toContain(
      "นำเสนอเคมีภัณฑ์อุตสาหกรรม ระบบอัตโนมัติในโรงงาน และเครื่องจักรอุตสาหกรรม ให้แก่ผู้จัดจำหน่ายสินค้าอุตสาหกรรมและผู้ผลิตในประเทศไทย",
    );
  });
  it("line 1 for 2026", () => {
    expect(composeDescription(story(withTwins(), "th"))).toContain("ตั้งอยู่ที่กรุงเทพมหานคร ดำเนินกิจการมาตั้งแต่ปี 2026");
  });
  it("line 3 revenue", () => {
    expect(thaiSales("฿100M – 250M")).toBe("100–250 ล้านบาท");
    expect(composeDescription(story(withTwins(), "th"))).toContain("ยอดขายต่อปี 100–250 ล้านบาท มีพนักงาน 1–10 คน");
  });
  it("English is unchanged", () => {
    expect(composeDescription(story(withTwins(), "en"))).toContain(
      "Offers Industrial chemicals, Factory automation and Industrial machinery to Industrial distributors and Manufacturers in Thailand.",
    );
    expect(composeDescription(story(withTwins(), "en"))).toContain("based in Bangkok, operating since 2026.");
  });
});
