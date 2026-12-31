import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DEFAULT_CRITERIA,
  addBusinessDays,
  allPass,
  buyerNotice,
  criteriaSummary,
  dueInfo,
  dueText,
  evaluateRules,
  excludedBy,
  publicRules,
  ruleLabel,
  type BuyerFacts,
  type Criteria,
} from "@/lib/eligibility-review";

const buyer: BuyerFacts = {
  verified: true,
  type: "Private Equity",
  actsFor: [],
  ticketBand: "tkt_10_25",
  country: "Thailand",
  names: ["Apex Capital Partners", "Apex Capital (Thailand) Co., Ltd."],
  sectors: ["Food & Beverage", "Healthcare"],
};
const rules = (patch: Partial<Criteria>): Criteria => ({
  ...DEFAULT_CRITERIA,
  requireVerified: false,
  ...patch,
});
const result = (c: Criteria, b: BuyerFacts = buyer) =>
  Object.fromEntries(evaluateRules(c, b).map((x) => [x.key, x.ok]));

describe("must-pass rules", () => {
  it("only rules that are switched on are checked", () => {
    expect(evaluateRules(rules({}), buyer)).toEqual([]);
    expect(result({ ...DEFAULT_CRITERIA })).toEqual({ verified: true });
    expect(allPass(evaluateRules({ ...DEFAULT_CRITERIA }, { ...buyer, verified: false }))).toBe(
      false,
    );
  });
  it("buyer type, minimum ticket size and geography", () => {
    expect(
      result(rules({ buyerTypesOn: true, buyerTypes: ["Corporate Enterprise", "Private Equity"] })),
    ).toEqual({ type: true });
    expect(result(rules({ buyerTypesOn: true, buyerTypes: ["Family Office"] }))).toEqual({
      type: false,
    });
    expect(result(rules({ minTicketOn: true, minTicketBand: "tkt_5_10" }))).toEqual({
      ticket: true,
    });
    expect(
      result(rules({ minTicketOn: true, minTicketBand: "tkt_5_10" }), {
        ...buyer,
        ticketBand: "tkt_below_5",
      }),
    ).toEqual({ ticket: false });
    expect(
      result(rules({ minTicketOn: true, minTicketBand: "tkt_5_10" }), {
        ...buyer,
        ticketBand: null,
      }),
    ).toEqual({ ticket: false });
    expect(
      result(rules({ geographyOn: true, geographies: ["Thailand", "ASEAN"] }), {
        ...buyer,
        country: "Vietnam",
      }),
    ).toEqual({ geography: true });
    expect(
      result(rules({ geographyOn: true, geographies: ["Thailand"] }), {
        ...buyer,
        country: "United States",
      }),
    ).toEqual({ geography: false });
  });
  it("Exclude matches case-insensitively, as a substring, against the company name, the registered name and the sectors", () => {
    const facts = { names: buyer.names, sectors: buyer.sectors };
    expect(excludedBy("apex capital", facts)).toBe(true); // company name
    expect(excludedBy("(THAILAND) CO.", facts)).toBe(true); // registered name
    expect(excludedBy("health", facts)).toBe(true); // sector
    expect(excludedBy("Tobacco\nGambling, weapons", facts)).toBe(false);
    expect(excludedBy("Tobacco\nfood & bev", facts)).toBe(true);
    expect(excludedBy("  ", facts)).toBe(false);
    expect(result(rules({ excludeOn: true, excludeTerms: "HEALTHCARE" }))).toEqual({
      exclude: false,
    });
    expect(result(rules({ excludeOn: false, excludeTerms: "HEALTHCARE" }))).toEqual({});
  });
});

describe("what a buyer may read", () => {
  const c = rules({
    requireVerified: true,
    buyerTypesOn: true,
    buyerTypes: ["Private Equity"],
    excludeOn: true,
    excludeTerms: "TobaccoCorp\nGambling",
  });
  it("Who can apply and each check never carry the excluded names or sectors", () => {
    const shown = [
      ...publicRules(c),
      ...publicRules(c, true),
      ruleLabel("exclude", c),
      ruleLabel("exclude", c, true),
    ].join(" ");
    expect(shown).not.toMatch(/tobaccocorp|gambling/i);
    expect(publicRules(c)).toEqual(["Verified buyer", "Buyer type: Private equity"]);
    // Control's own summary names that exclusions exist, without listing them either.
    expect(criteriaSummary(c)).toBe("Verified buyer · Buyer type: Private equity · Exclusions");
  });
  it("the three messages use the brief's wording and the confirmed Thai decline title", () => {
    const v = { listing: "Project Cedar", ref: "PS-1042", question: "Who funds it?" };
    expect(buyerNotice("decline", v).title).toBe(
      "Your expression of interest wasn't taken forward",
    );
    expect(buyerNotice("decline", v, true).title).toBe("การแสดงความสนใจของคุณไม่ได้ดำเนินการต่อ");
    expect(buyerNotice("decline", v).status).toBe("Not taken forward");
    expect(buyerNotice("pass", v).status).toBe("With the seller");
    expect(buyerNotice("pass", v).text).toContain("Project Cedar (PS-1042)");
    expect(buyerNotice("ask", v).status).toBe("Waiting for your reply");
    expect(buyerNotice("ask", v).text).toBe(
      "To finish the eligibility review for Project Cedar (PS-1042), we need more information: Who funds it? Please reply within 5 business days.",
    );
  });
});

describe("the reviewer's deadline", () => {
  it("counts business days and skips the weekend", () => {
    // Thursday 31 Dec 2026, Bangkok.
    expect(addBusinessDays("2026-12-31T04:00:00Z", 5).toISOString().slice(0, 10)).toBe(
      "2027-01-07",
    );
    expect(addBusinessDays("2026-12-31T04:00:00Z", 3).toISOString().slice(0, 10)).toBe(
      "2027-01-05",
    );
  });
  it("is green, amber for tomorrow, red when overdue, and paused while the buyer is asked", () => {
    const now = Date.parse("2027-01-04T03:00:00Z");
    expect(dueText(dueInfo("2027-01-07T03:00:00Z", null, now))).toBe("Due in 3 days");
    expect(dueInfo("2027-01-05T03:00:00Z", null, now)).toEqual({ tone: "amber", days: 1 });
    expect(dueText(dueInfo("2027-01-05T03:00:00Z", null, now))).toBe("Due tomorrow");
    expect(dueText(dueInfo("2027-01-02T03:00:00Z", null, now))).toBe("2 days overdue");
    expect(dueText(dueInfo("2027-01-02T03:00:00Z", "2027-01-01T00:00:00Z", now))).toBe(
      "Buyer to reply",
    );
  });
});

describe("the seller's existing readers", () => {
  // Invitations, pipeline, pipeline overview, notifications and messages are built from NDA requests, invitations,
  // notifications and messages. None of them reads the review tables, so a review that was not passed cannot appear.
  const files = [
    "invitations.functions.ts",
    "invitations.server.ts",
    "pipeline.functions.ts",
    "pipeline-overview.server.ts",
    "pipeline-overview.functions.ts",
    "notifications.functions.ts",
    "messages.functions.ts",
    "message-threads.server.ts",
    "message-archives.server.ts",
    "email-alerts.server.ts",
  ];
  it.each(files)("%s never reads the review tables", (file) => {
    const src = readFileSync(`src/lib/${file}`, "utf8");
    expect(src).not.toMatch(
      /eligibility_reviews|eligibility_review_messages|client_eligibility_criteria|eligibility-review\.server/,
    );
  });
});
