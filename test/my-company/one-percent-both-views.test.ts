import { describe, expect, it } from "vitest";
import { directoryCardData } from "@/components/my-business/admin-investor-profiles";
import type { Data } from "@/components/my-business/buyer-investor-edit";
import { buyerCompleteness } from "@/lib/buyer-profile";
import { buyerMandateMissing, buyerRegistrationMissing } from "@/lib/buyer-listing-identity";

function data(over: Record<string, unknown> = {}): Data {
  return {
    investor: {
      ticket_band: "tkt_5_10", investor_type: "Private Equity", min_ticket_size: null, max_ticket_size: null,
      preferred_industries: ["Logistics"], preferred_stages: ["Growth"], investment_focus_raw: [], portfolio_extra: [],
      investor_name: "Test buyer", business_address: "Test address", website_url: "https://example.com", setup_done_at: "2026-11-30",
      ...over,
    },
    buyer: { status: "draft", suggested_headline: "Logistics businesses", deal_types: ["Full acquisition"] },
    people: [{ name: "Test", role: "Director", email: "", phone: "" }],
    verification: { status: "none" },
  } as unknown as Data;
}

describe("one buyer % in Listing and Exclusive views", () => {
  it("a done profile with no portfolio is 100% (both views render this same pill)", () => {
    const { p, org } = directoryCardData(data(), "x");
    expect(buyerCompleteness(p, org).pct).toBe(100);
  });
  it("Mandate counts by a saved ticket band, not exact ticket amounts", () => {
    const { p, org } = directoryCardData(data(), "x");
    expect(p.ticket_min).toBeNull();
    expect(buyerCompleteness(p, org).items.find((i) => i.key === "mandate")?.done).toBe(true);
  });
  it("Mandate and Post your profile online agree when the ticket band is missing", () => {
    const d = data({ ticket_band: null });
    const { p, org } = directoryCardData(d, "x");
    expect(buyerCompleteness(p, org).pct).toBe(55);
    expect(buyerMandateMissing(d.investor as never, d.buyer as never)).toEqual(["average investment"]);
    expect(buyerRegistrationMissing(d.investor as never, d.buyer as never)).toContain("average investment");
  });
  it("stages only count for buyer types that show stages, as at posting", () => {
    const d = data({ preferred_stages: [], investor_type: "Corporate" });
    const { p, org } = directoryCardData(d, "x");
    const mandateDone = buyerCompleteness(p, org).items.find((i) => i.key === "mandate")?.done;
    expect(mandateDone).toBe(buyerRegistrationMissing(d.investor as never, d.buyer as never).length === 0);
  });
});
