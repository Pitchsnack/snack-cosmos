import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LanguageProvider } from "@/i18n/language";
import { KindsDialog } from "@/components/common/business-type-question";
import { LockedSectorChip } from "@/components/common/locked-sector-chip";
import { BIZ_TYPES, KINDS, pickSector, picksToSectors } from "@/lib/business-types";
import {
  answerHeadline, answerListingName, answerPhrase, answerSector, answerTagPatch, applyAnswerTags, enrichAfterAnswer, kindsTable,
  nextFreeName, normAnswer, offerParts, productExamples, whoExamples, withoutSectorTag,
} from "@/lib/sector-answer";
import { applyStoryFills, initialFounderStory } from "@/lib/founder-story";
import { descriptionStoryAnswers } from "@/lib/description-story";
import { suggestCodeNameFor, suggestHeadline } from "@/lib/public-listing";

const TABLE: Record<string, [string[], string | null]> = {
  restaurant: [["Restaurants & Dining", "Bars & Nightlife", "Cafés & Bakeries", "Juice, Tea & Beverage", "Fast Food & Takeaway", "Street Food & Food Kiosks", "Cloud Kitchens & Food Delivery"], "Others"],
  hotel: [["Hotels & Resorts", "Boutique Hotels", "Hostels & Guesthouses", "Camping & Glamping"], "Others"],
  manufacturing: [["Car parts and vehicles", "Machinery and industrial materials", "Plastics and chemicals", "Steel and metal products", "Packaging", "Paper and printing", "Clothing and textiles", "Furniture and home goods", "Cosmetics and medicines", "Electronics", "Food & beverage"], null],
  retail: [["Food & Beverage", "Fashion and accessories", "Electronics and computers", "Health, beauty and pharmacy", "Home & Improvement", "Gifts & Stationery", "Sport, Fitness & outdoor equipment", "Automotive Parts"], "Others"],
  wholesale: [["Food & Beverage", "Household and personal care goods", "Building materials and hardware", "Automotive Parts", "Industrial parts and machinery", "Chemicals and plastics", "Medical supplies", "Electronics and IT equipment", "Farm products", "Import and export trading"], "Others"],
  construction: [["Building and contracting", "Building materials"], "Others"],
  agriculture: [["Food Manufacturing & Processing", "Agricultural Machinery, Equipment & Services", "Agricultural Chemicals & Fertilizers", "Agricultural Trading & Distribution"], "Other Agricultural Businesses"],
  food_processing: [["Meat & Seafood Products", "Frozen & Ready Meals", "Snacks & Bakery Products", "Sauces & Seasonings", "Beverage & Dairy Products", "Canned & Dried Foods"], "Others"],
  logistics: [["Trucking & Road Freight", "Warehousing & Storage", "Freight Forwarding & Customs", "Courier & Last-Mile Delivery", "Cold Chain", "Passenger Transport"], "Others"],
  healthcare: [["Hospitals", "Medical Clinics", "Elderly & Home Care", "Dental Clinics", "Beauty & Aesthetic Clinics", "Pharmacies", "Pet Care & Veterinary Clinics"], "Others"],
  professional_services: [["Accounting, Audit & Tax", "Legal Services", "Business & Management Consulting", "Marketing, Advertising & Public Relations", "Engineering & Technical Services", "Recruitment & Talent Acquisition", "Education & Training", "Facility Management, Security & Cleaning", "Design & Creative Services"], "Other Business Services"],
  technology: [["Software and SaaS", "IT services and support", "E-commerce and online platforms", "Apps and digital media", "Telecom and internet", "Data, AI and cybersecurity", "Hardware and devices"], "Others"],
  real_estate: [["Housing Development", "Condominiums", "Offices & Commercial Buildings", "Industrial Estates & Warehouses", "Property Rental & Management", "Real Estate Agency"], "Others"],
  education: [["International & Private Schools", "Kindergartens & Nurseries", "Tutoring & Language Schools", "Professional Training", "Online Learning", "Study Abroad & Student Placement Services"], "Other Education Services"],
  automotive: [["Vehicle Manufacturing & Assembly", "Automotive Parts & Components", "Car Dealerships & Vehicle Sales", "Vehicle Repair & Maintenance", "Vehicle Rental & Leasing", "Electric Vehicles & EV Charging", "Tyres, Batteries & Lubricants"], "Other Automotive Businesses"],
};
const html = (el: React.ReactElement) => renderToStaticMarkup(<LanguageProvider>{el}</LanguageProvider>);
const kindKey = (type: string, label: string) => kindsTable(type)!.kinds.find((k) => k.label === label)!.key;

describe("Part A: the kinds pop-up", () => {
  it("each of the 15 types has the table's kinds in order and the right last tile", () => {
    expect(Object.keys(TABLE)).toHaveLength(15);
    for (const [type, [kinds, last]] of Object.entries(TABLE)) {
      const t = kindsTable(type)!;
      expect(t.kinds.map((k) => k.label)).toEqual(kinds);
      expect(t.own?.label[0] ?? null).toBe(last);
      expect(t.kinds.every((k) => k.art.startsWith("<svg"))).toBe(true);
    }
    expect(kindsTable("other")).toBeNull();
  });
  it("the pop-up module renders kind tiles and the last tile", () => {
    // Radix renders dialogs in a portal on the client; check the module wires every kind and the last tile.
    const src = readFileSync("src/components/common/business-type-question.tsx", "utf8");
    expect(src).toContain("table.kinds.map");
    expect(src).toContain('data-kind="own"');
    expect(typeof KindsDialog).toBe("function");
  });
});

describe("Part A: saving the answer and its tags", () => {
  const wholesale = { type: "wholesale", kind: kindKey("wholesale", "Chemicals and plastics") };
  it("picking a kind puts it first in Product & Service tags and the type first in Market Tags (EN and TH)", () => {
    const r = applyAnswerTags({ p: ["Resins"], pTh: ["เรซิน"], m: ["Bangkok"], mTh: [] }, null, wholesale);
    expect(r.p).toEqual(["Chemicals and plastics", "Resins"]);
    expect(r.pTh[0]).toBe(kindsTable("wholesale")!.kinds.find((k) => k.label === "Chemicals and plastics")!.th);
    expect(r.m).toEqual(["Wholesale / Distribution", "Bangkok"]);
    expect(r.mTh).toEqual(["ค้าส่ง / จัดจำหน่าย"]);
    expect(answerSector(wholesale)).toBe("Commerce");
  });
  it("changing the answer swaps both tags and never leaves two", () => {
    const first = applyAnswerTags({ p: [], pTh: [], m: [], mTh: [] }, null, wholesale);
    const cafe = { type: "restaurant", kind: kindKey("restaurant", "Cafés & Bakeries") };
    const r = applyAnswerTags(first, wholesale, cafe);
    expect(r.p).toEqual(["Cafés & Bakeries"]);
    expect(r.m).toEqual(["Restaurant / Food Service"]);
  });
  it("an existing same-text tag moves first instead of being added twice", () => {
    const r = applyAnswerTags({ p: ["Resins", " chemicals AND plastics "], pTh: [], m: [], mTh: [] }, null, wholesale);
    expect(r.p).toEqual(["Chemicals and plastics", "Resins"]);
  });
  it("Other removes the previous answer's two tags", () => {
    const r = applyAnswerTags({ p: ["Chemicals and plastics", "Resins"], pTh: [], m: ["Wholesale / Distribution"], mTh: [] }, wholesale, { type: "other" });
    expect(r.p).toEqual(["Resins"]);
    expect(r.m).toEqual([]);
  });
  it("the last tile saves trimmed words (max 40) and its sector; Construction's is Construction Services", () => {
    const a = normAnswer({ type: "construction", kind: "own", own: "  Swimming pool installation  " })!;
    expect(a.own).toBe("Swimming pool installation");
    expect(answerSector(a)).toBe("Construction Services");
    expect(pickSector({ type: "construction", kind: "own" })).toBe("Construction Services");
    expect(normAnswer({ type: "retail", kind: "own", own: "x".repeat(60) })!.own).toHaveLength(40);
    expect(applyAnswerTags({ p: [], pTh: [], m: [], mTh: [] }, null, a).p).toEqual(["Swimming pool installation"]);
  });
  it("a sixth tag is kept", () => {
    const r = applyAnswerTags({ p: ["a", "b", "c", "d", "e"], pTh: [], m: [], mTh: [] }, null, wholesale);
    expect(r.p).toHaveLength(6);
  });
  it("Auto Enrich adds after the answer's tag and doesn't remove it", () => {
    expect(enrichAfterAnswer(["Chemicals and plastics"], ["Resins", "Solvents", "Dyes", "Paints", "Glue", "Ink"], wholesale, "product"))
      .toEqual(["Chemicals and plastics", "Resins", "Solvents", "Dyes", "Paints"]);
  });
  it("server saves put the answer's tags in all four lists", () => {
    const patch = answerTagPatch({ sector_pick: null, product_tags: [], product_tags_th: [], market_tags: [], market_tags_th: [] }, wholesale);
    expect(patch.product_tags).toEqual(["Chemicals and plastics"]);
    expect(patch.market_tags_th).toEqual(["ค้าส่ง / จัดจำหน่าย"]);
  });
});

describe("Part A: locked chip and examples", () => {
  it("the locked chip has no ×, its tooltip and its label", () => {
    const out = html(<LockedSectorChip tag="Cafés &amp; Bakeries" type="restaurant" th={false} />);
    expect(out).toContain('title="From your answer at Sector. Change it there."');
    expect(out).toContain("from your answer at Sector");
    expect(out).toContain('tabindex="0"');
    expect(out).not.toContain("Remove");
  });
  it("the Website step and Edit information both show the locked chip", () => {
    expect(readFileSync("src/components/startups/seller-website-fields.tsx", "utf8")).toContain("LockedSectorChip");
    expect(readFileSync("src/components/startups/startup-form.tsx", "utf8")).toContain("LockedSectorChip");
  });
  it("examples follow the kind (6), the last tile's mix (6) and the type's Who (4)", () => {
    const cafe = { type: "restaurant", kind: kindKey("restaurant", "Cafés & Bakeries") };
    expect(productExamples(cafe)!.items.map((x) => x[0])).toEqual(["Specialty coffee", "Bakery", "Cakes & pastries", "Brunch", "Coffee roasting", "Desserts"]);
    const own = productExamples({ type: "restaurant", kind: "own", own: "Juice bar" })!;
    expect(own.items).toHaveLength(6);
    expect(own.items[0]![0]).toBe("Thai cuisine");
    expect(own.items[1]![0]).toBe("Cocktail bar");
    expect(whoExamples(cafe)!.map((x) => x[0])).toEqual(["Office workers", "Families", "Tourists", "Students"]);
    expect(productExamples({ type: "other" })).toBeNull();
  });
  it("buyers' and advisors' questions don't change", () => {
    expect(BIZ_TYPES).toHaveLength(16);
    expect(KINDS.manufacturing.find((k) => k.key === "food")!.label).toBe("Food and drinks");
    expect(picksToSectors({ types: ["restaurant", "manufacturing"], kinds: { manufacturing: ["vehicles"] }, other: [] })).toEqual(["Food & Beverage", "Automotive"]);
  });
});

describe("Part B: wording from the answer", () => {
  const chem = { type: "wholesale", kind: kindKey("wholesale", "Chemicals and plastics") };
  const ev = { type: "automotive", kind: kindKey("automotive", "Electric Vehicles & EV Charging") };
  const saas = { type: "technology", kind: kindKey("technology", "Software and SaaS") };
  it("the answer's phrase: small letters, acronyms kept, a/an, typed words as typed", () => {
    expect(answerPhrase(chem)).toBe("a wholesale / distribution business in chemicals and plastics");
    expect(answerPhrase(ev)).toBe("an automotive business in electric vehicles & EV charging");
    expect(answerPhrase(saas)).toBe("a technology / software business in software and SaaS");
    expect(answerPhrase({ type: "retail", kind: "own", own: "Pet Food for DOGS" })).toBe("a retail business in Pet Food for DOGS");
    expect(answerPhrase({ type: "other" })).toBe("");
  });
  it("'developed it into' is written while empty or unchanged; typed words stay", () => {
    const base = initialFounderStory(null, null, "en", "2006", "");
    const written = applyStoryFills(base, { grew: answerPhrase(chem) });
    expect(written.parts.grew).toBe("a wholesale / distribution business in chemicals and plastics");
    const changed = applyStoryFills(written, { grew: answerPhrase(ev) });
    expect(changed.parts.grew).toBe(answerPhrase(ev));
    const typed = { ...written, parts: { ...written.parts, grew: "my words" }, auto: { ...written.auto, grew: undefined } };
    expect(applyStoryFills(typed, { grew: answerPhrase(ev) }).parts.grew).toBe("my words");
  });
  it("Sector tags never reach 'driven mainly by', 'Serves … across …' or 'Offers … to … in …'", () => {
    expect(withoutSectorTag(["Chemicals and plastics", "Resins"], chem, "product")).toEqual(["Resins"]);
    expect(withoutSectorTag(["Wholesale / Distribution", "Retailers"], chem, "market")).toEqual(["Retailers"]);
    const a = descriptionStoryAnswers({ startup_name: "X", city: "Bangkok", year_founded: 2006, sector_pick: chem, product_tags: ["Chemicals and plastics", "Industrial chemicals", "Plastic resins"], market_tags: ["Wholesale / Distribution", "Retailers", "Restaurants & hotels", "Bangkok", "Thailand"] }, "en", {});
    expect(a.what).toBe("A wholesale / distribution business in chemicals and plastics");
    expect(a.offer).toBe("Industrial chemicals and Plastic resins");
    expect(a.who).toBe("Retailers and Restaurants & hotels in Thailand");
  });
  it("the based-in city isn't repeated; with no other place ' in …' is left out", () => {
    expect(offerParts([], ["Retailers", "bangkok "], chem, "Bangkok").places).toEqual([]);
    const a = descriptionStoryAnswers({ startup_name: "X", city: "Bangkok", sector_pick: chem, product_tags: ["Resins"], market_tags: ["Retailers", "Bangkok"] }, "en", {});
    expect(a.who).toBe("Retailers");
  });
  it("listing name: kind in title case, ≤7 words, next free number, typed name stays", () => {
    expect(answerListingName(chem)).toBe("Chemicals and Plastics");
    expect(answerListingName({ type: "automotive", kind: kindKey("automotive", "Tyres, Batteries & Lubricants") })).toBe("Tyres, Batteries & Lubricants");
    expect(answerListingName({ type: "retail", kind: "own", own: "one two three four five six seven eight" }).split(" ")).toHaveLength(7);
    const taken = new Set(["chemicals and plastics", "chemicals and plastics 2"]);
    expect(nextFreeName("Chemicals and Plastics", (n) => taken.has(n.toLowerCase()))).toBe("Chemicals and Plastics 3");
    expect(suggestCodeNameFor({ startup_name: "X", sector_pick: chem })).toBe("Chemicals and Plastics");
    const ident = readFileSync("src/components/startups/seller-listing-identity.tsx", "utf8");
    expect(ident).toContain("From your answer at Sector.");
  });
  it("headline: the pattern, ISO-Certified only with an ISO standard, ≤15 words, Suggest uses it", () => {
    expect(answerHeadline(chem, ["ISO 9001"])).toBe("ISO-Certified Thai Wholesale / Distribution Business in Chemicals and Plastics");
    expect(answerHeadline({ type: "restaurant", kind: kindKey("restaurant", "Cafés & Bakeries") }, [])).toBe("Thai Restaurant / Food Service Business in Cafés & Bakeries");
    expect(answerHeadline(chem, ["GMP"])).not.toContain("ISO");
    const long = answerHeadline({ type: "retail", kind: "own", own: "a b c d e f g h i j k" }, ["ISO 9001"]);
    expect(long.split(/\s+/).length).toBeLessThanOrEqual(15);
    expect(suggestHeadline({ startup_name: "X", sector_pick: chem, iso_standards: ["ISO 14001"] })).toBe(answerHeadline(chem, ["ISO 14001"]));
  });
  it("Other: nothing written from the answer", () => {
    const o = { type: "other" };
    expect(answerListingName(o)).toBe("");
    expect(answerHeadline(o)).toBe("");
    expect(descriptionStoryAnswers({ startup_name: "X", sector: "Commerce", company_size: "11-50", sector_pick: o }, "en", {}).what).toBe("A commerce SME");
  });
});
