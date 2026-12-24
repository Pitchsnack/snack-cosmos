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
describe("Deal Management row", () => {
  it.each(["seller", "buyer", "advisor"])(
    "%s: Deal Management with the handshake",
    async (persona) => {
      const { Handshake } = await import("lucide-react");
      const row = marketplaceMenu(persona as never, {}).workspace.find((i) =>
        i.to.endsWith("/pipeline"),
      );
      expect(row?.label).toBe("Deal Management");
      expect(row?.icon).toBe(Handshake);
    },
  );
  it("leaves the other workspace rows as they were", () => {
    expect(marketplaceMenu("buyer" as never, {}).workspace.map((i) => i.label)).toEqual([
      "Advertisement",
      "Deal Management",
      "Contacts",
      "Messages",
    ]);
  });
});
