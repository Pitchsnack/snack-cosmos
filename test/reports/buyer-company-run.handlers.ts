import { describe, expect, it, vi } from "vitest";
import { withBuyerCompanies } from "../../src/lib/dbd-store.server";

describe("Buyer company reports come from the same register run", () => {
  it("adds the hidden buyer company for the stored number to the run's companies", async () => {
    const rpc = vi.fn(async () => ({
      data: { id: "buyer-co", created: true, stored: true },
      error: null,
    }));
    const ids = await withBuyerCompanies({ rpc }, "0105555000020", ["seller-co"]);
    expect(rpc).toHaveBeenCalledWith("buyer_company_ensure", { _reg: "0105555000020" });
    expect(ids).toEqual(["seller-co", "buyer-co"]);
  });

  it("leaves the run unchanged when no investor has that number", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null }));
    expect(await withBuyerCompanies({ rpc }, "0105555000020", ["seller-co"])).toEqual([
      "seller-co",
    ]);
  });

  it("never adds the same company twice", async () => {
    const rpc = vi.fn(async () => ({ data: { id: "seller-co" }, error: null }));
    expect(await withBuyerCompanies({ rpc }, "0105555000020", ["seller-co"])).toEqual([
      "seller-co",
    ]);
  });
});
