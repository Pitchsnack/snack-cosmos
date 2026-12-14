import { describe, it, expect } from "vitest";
import { marketplaceMenu } from "@/components/marketplace/marketplace-frame";
describe("Reports under My Company", () => {
  it("seller sees Reports under My Company and no Tools", () => {
    const m = marketplaceMenu("seller" as never, {});
    expect(m.tools).toEqual([]);
    expect(m.company.map((i) => i.to)).toContain("/my-reports");
  });
  it("buyer has no Reports row", () => {
    const m = marketplaceMenu("buyer" as never, {});
    expect(m.company.map((i) => i.to)).not.toContain("/my-reports");
  });
});
