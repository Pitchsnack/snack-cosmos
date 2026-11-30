import { describe, expect, it } from "vitest";
import { savedOf } from "@/components/approvals/one-step-approvals";
import type { OneStepItem } from "@/lib/one-step.server";

// The panel only reads these fields when it works out what is already saved.
const item = (p: Partial<OneStepItem>) =>
  ({
    kind: "seller",
    id: "h1",
    ref: "PS-1050",
    name: "Viva Pet Store Co., Ltd.",
    translation: [],
    draft: null,
    suggestedName: null,
    publishedName: null,
    suggestedHeadline: null,
    publishedHeadline: null,
    suggestedHeadlineTh: null,
    publishedHeadlineTh: null,
    ...p,
  }) as unknown as OneStepItem;

describe("the Published as box starts from what is already stored", () => {
  it("a Control-added listing named straight into code_name opens filled in", () => {
    // Control setup writes code_name and leaves suggested_listing_name null.
    const s = savedOf(item({ publishedName: "Pet Care & Veterinary Clinics 2" }));
    expect(s.name).toBe("Pet Care & Veterinary Clinics 2");
  });

  it("the seller's own suggestion still wins over the published name", () => {
    const s = savedOf(item({ suggestedName: "Established Regional Logistics Network", publishedName: "Old Published Name" }));
    expect(s.name).toBe("Established Regional Logistics Network");
  });

  it("a saved-but-unverified draft wins over both", () => {
    const s = savedOf(item({ draft: { name: "Admin's typed name", headline: "", headlineTh: "" }, suggestedName: "Suggested", publishedName: "Published" }));
    expect(s.name).toBe("Admin's typed name");
  });

  it("an advisor firm keeps the firm's own name", () => {
    const s = savedOf(item({ kind: "advisor", name: "Baan Sathorn Advisory", publishedName: "Something else" }));
    expect(s.name).toBe("Baan Sathorn Advisory");
  });

  it("a listing with no name anywhere stays blank", () => {
    expect(savedOf(item({})).name).toBe("");
  });
});
