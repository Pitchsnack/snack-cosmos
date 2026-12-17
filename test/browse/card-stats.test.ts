import { describe, expect, it } from "vitest";
import { countFirmStats, statNumber, statsWords } from "@/lib/card-stats";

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
