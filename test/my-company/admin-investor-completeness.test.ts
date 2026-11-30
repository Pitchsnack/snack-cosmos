import { describe, expect, it } from "vitest";
import { directoryCardData } from "@/components/my-business/admin-investor-profiles";
import type { Data } from "@/components/my-business/buyer-investor-edit";
import { buyerCompleteness } from "@/lib/buyer-profile";

const ticketValueGiven = (a: string | null, b: string | null) => [a, b].some((v) => !!v && /\d/.test(v));
function profile(min: string | null, max: string | null, portfolio: string[] = []): Data {
  return {
    investor: {
      min_ticket_size: min, max_ticket_size: max, ticket_band: ticketValueGiven(min, max) ? "tkt_5_10" : null, investor_type: "Private Equity",
      preferred_industries: ["Logistics"], preferred_stages: ["Growth"],
      investment_focus_raw: ["Thailand"], portfolio_extra: portfolio,
      investor_name: "Test buyer", business_address: "Test address", website_url: "https://example.com",
    },
    buyer: { status: "draft", suggested_headline: "Logistics businesses", deal_types: ["Full acquisition"] },
    people: [{ name: "Test decision maker", role: "Director", email: "", phone: "" }],
    verification: { status: "pending" },
  } as unknown as Data;
}

describe("Control buyer saved ticket-size completeness", () => {
  it("counts the saved $5M–$10M Mandate and reaches 100% without any portfolio", () => {
    const { p, org } = directoryCardData(profile("5000000", "10000000"), "test-investor");
    expect(p.ticket_min).toBe(5_000_000);
    expect(p.ticket_max).toBe(10_000_000);
    const result = buyerCompleteness(p, org);
    expect(result.pct).toBe(100);
    expect(result.missingRequired).toBe(0);
  });

  it("portfolio is not in the % list and adds nothing", () => {
    const { p, org } = directoryCardData(profile("5M", "10M", ["Test holding"]), "test-investor");
    const result = buyerCompleteness(p, org);
    expect(result.pct).toBe(100);
    expect(result.items.map((i) => i.key)).toEqual(["mandate", "headline", "people", "company"]);
    expect(result.items.map((i) => i.weight)).toEqual([45, 30, 15, 10]);
  });

  it("does not count an absent or invalid ticket size as a completed Mandate", () => {
    const { p, org } = directoryCardData(profile(null, "not given"), "test-investor");
    expect(p.ticket_min).toBeNull();
    expect(p.ticket_max).toBeNull();
    expect(buyerCompleteness(p, org).pct).toBe(55);
    expect(buyerCompleteness(p, org).missingRequired).toBe(1);
  });

  it("counts a saved single bound and parses comma-separated amounts", () => {
    const { p, org } = directoryCardData(profile("5,000,000", null), "test-investor");
    expect(p.ticket_min).toBe(5_000_000);
    expect(p.ticket_max).toBeNull();
    expect(buyerCompleteness(p, org).pct).toBe(100);
  });
});