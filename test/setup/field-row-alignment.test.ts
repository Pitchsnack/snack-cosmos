import { describe, expect, it } from "vitest";
import { alignedLabelAreaHeights } from "@/lib/field-row-alignment";
import { readFileSync } from "node:fs";

const buyer = readFileSync("src/components/my-business/buyer-investor-edit.tsx", "utf8");

describe("shared profile field-row alignment", () => {
  it("raises the shorter About Company label areas to Region's 30px control top", () => {
    expect(alignedLabelAreaHeights([
      { controlOffset: 24, labelAreaOffset: 0, labelAreaHeight: 24 },
      { controlOffset: 30, labelAreaOffset: 0, labelAreaHeight: 24 },
      { controlOffset: 30, labelAreaOffset: 0, labelAreaHeight: 24 },
    ])).toEqual([30, 24, 24]);
  });

  it("matches the 7.5px Thai Fund's AUM wrap without changing either 8px gap", () => {
    expect(alignedLabelAreaHeights([
      { controlOffset: 39.5, labelAreaOffset: 0, labelAreaHeight: 31.5 },
      { controlOffset: 32, labelAreaOffset: 0, labelAreaHeight: 24 },
    ])).toEqual([31.5, 31.5]);
  });

  it("leaves an already level row and a single stacked field at their natural heights", () => {
    expect(alignedLabelAreaHeights([
      { controlOffset: 32, labelAreaOffset: 0, labelAreaHeight: 24 },
      { controlOffset: 32, labelAreaOffset: 0, labelAreaHeight: 24 },
    ])).toEqual([24, 24]);
    expect(alignedLabelAreaHeights([
      { controlOffset: 32, labelAreaOffset: 0, labelAreaHeight: 24 },
    ])).toEqual([24]);
  });

  it("uses the same CompactFields grid for Investment Mandate", () => {
    expect(buyer).toContain('<CompactFields two className="buyer-mandate-money">');
  });
});

describe("December 15 alignment fixes", () => {
  const read = (p: string) => readFileSync(p, "utf8");
  it("gives Investor Classification its own label-to-box gap inside the section wrapper", () => {
    expect(buyer).toContain('id="classification"><div className="space-y-1.5">');
  });
  it("aligns to the visible URL link box, never the hidden website input", () => {
    expect(read("src/components/common/edit-info-popup.tsx")).toContain('"[data-row-control], input:not([type=hidden]):not(.sr-only)');
    expect(read("src/components/ui/editable-url-field.tsx")).toContain("data-row-control");
  });
  it("moves the seller LinkedIn (optional) out of the placeholder", () => {
    const s = read("src/components/startups/startup-form.tsx");
    expect(s).not.toContain("/company/… (optional)");
    expect(s).toContain('labelHint={tr("(optional)", "(ไม่บังคับ)")}');
  });
  it("stacks Admin company information and Invite user names below 640px", () => {
    expect(read("src/components/financials/company-info-editor.tsx")).toContain("grid-cols-1 items-start gap-1.5 border-b sm:grid-cols-[160px_1fr]");
    expect(read("src/routes/_authenticated/users.tsx")).toContain('grid grid-cols-1 gap-3 sm:grid-cols-2');
  });
  it("lets the no-registration link wrap", () => {
    expect(read("src/components/login/business-steps.tsx")).toContain("sr-link h-auto max-w-full whitespace-normal");
  });
});
