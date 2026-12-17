import { describe, expect, it } from "vitest";
import {
  countFirmStats,
  countInvestorStats,
  countListingStats,
  recordsView,
  statNumber,
  statsReserve,
  statsWords,
} from "@/lib/card-stats";

describe("Browse card cover pill (17 Dec)", () => {
  it("counts each person once as a view, however many days they opened the firm", () => {
    const s = countFirmStats(
      ["f1", "f2"],
      [
        { firm_profile_id: "f1", user_id: "u1" },
        { firm_profile_id: "f1", user_id: "u1" },
        { firm_profile_id: "f1", user_id: "u2" },
        { firm_profile_id: "f2", user_id: "u1" },
      ],
      [],
    );
    expect(s["f1"]).toEqual({ views: 2, connected: 0 });
    expect(s["f2"]).toEqual({ views: 1, connected: 0 });
  });
  it("counts each enquiring company once, whatever happened after, and keeps sellers and buyers apart", () => {
    const s = countFirmStats(
      ["f1"],
      [],
      [
        { firm_profile_id: "f1", client_side: "seller", client_org_id: "a" },
        { firm_profile_id: "f1", client_side: "seller", client_org_id: "a" }, // declined, then asked again
        { firm_profile_id: "f1", client_side: "buyer", client_org_id: "a" },
        { firm_profile_id: "f1", client_side: "buyer", client_org_id: "b" },
      ],
    );
    expect(s["f1"]?.connected).toBe(3);
  });
  it("shows zero for a firm with nothing recorded and sends only the two numbers", () => {
    const s = countFirmStats(["f9"], [], []);
    expect(s["f9"]).toEqual({ views: 0, connected: 0 });
    expect(Object.keys(s["f9"] ?? {})).toEqual(["views", "connected"]);
  });
  it("writes the hover words in English and Thai, with 1 view singular and 1,234 grouped", () => {
    expect(statsWords({ views: 128, connected: 6 }, "en")).toBe("128 views · 6 connected");
    expect(statsWords({ views: 1, connected: 0 }, "en")).toBe("1 view · 0 connected");
    expect(statsWords({ views: 128, connected: 6 }, "th")).toBe("เข้าชม 128 · เชื่อมต่อ 6");
    expect(statNumber(1234)).toBe("1,234");
  });
});

describe("Investor and listing card pills (17 Dec, second brief)", () => {
  it("records sellers on Browse investors and buyers on Browse listings, never Admin", () => {
    expect(recordsView("investor", "seller")).toBe(true);
    expect(recordsView("listing", "buyer")).toBe(true);
    expect(recordsView("investor", "admin")).toBe(false);
    expect(recordsView("listing", "admin")).toBe(false);
    expect(recordsView("listing", "advisor")).toBe(false);
    expect(recordsView("investor", null)).toBe(false);
  });
  it("investor card: each person once, and each seller business that pressed Connect buyer once", () => {
    const s = countInvestorStats(
      ["i1", "i2"],
      [
        { investor_id: "i1", user_id: "u1" },
        { investor_id: "i1", user_id: "u1" }, // another day
        { investor_id: "i1", user_id: "u2" },
      ],
      [
        { investor_id: "i1", startup_id: "s1" },
        { investor_id: "i1", startup_id: "s1" }, // closed, then invited again
        { investor_id: "i1", startup_id: "s2" },
        { investor_id: "i2", startup_id: "s1" },
      ],
    );
    expect(s["i1"]).toEqual({ views: 2, connected: 2 });
    expect(s["i2"]).toEqual({ views: 0, connected: 1 });
  });
  it("listing card: each person once, and each buyer profile that pressed Connect seller once", () => {
    const s = countListingStats(
      ["l1", "l2"],
      [
        { hidden_profile_id: "l1", user_id: "u1" },
        { hidden_profile_id: "l1", user_id: "u1" },
      ],
      [
        { hidden_profile_id: "l1", investor_id: "p1", buyer_user_id: "b1" },
        { hidden_profile_id: "l1", investor_id: "p1", buyer_user_id: "b1" }, // ended, then asked again
        { hidden_profile_id: "l1", investor_id: "p2", buyer_user_id: "b1" }, // same account, second profile
        { hidden_profile_id: "l1", investor_id: null, buyer_user_id: "b1" }, // older deal: the primary profile
      ],
      { b1: "p1" },
    );
    expect(s["l1"]).toEqual({ views: 1, connected: 2 });
    expect(s["l2"]).toEqual({ views: 0, connected: 0 });
    expect(Object.keys(s["l1"] ?? {})).toEqual(["views", "connected"]);
  });
  it("leaves room for Verified investor (about 140px) beside the pill at 342, 358 and 360px", () => {
    for (const width of [342, 358, 360])
      for (const stats of [
        { views: 0, connected: 0 },
        { views: 128, connected: 6 },
        { views: 1234, connected: 1234 },
      ])
        expect(width - 10 - statsReserve(stats)).toBeGreaterThanOrEqual(140);
  });
});
