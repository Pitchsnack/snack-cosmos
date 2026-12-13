import { describe, it, expect } from "vitest";
import {
  companyContactKey,
  contactCompanyDedupKey,
  findLinkedContact,
  pitchSnackContactRow,
  contactSearch,
} from "../../src/lib/contact-links";
import { filterMarketplaceContacts } from "../../src/lib/marketplace-contacts";
const team = {
  team: "PitchSnack team",
  name: "Fess",
  position: "Admin",
  email: "support@pitchsnack.com",
  phone: "+66851677518",
  address: "Bangkok, Thailand",
};
const row = pitchSnackContactRow(team);
const seller = {
  ...row,
  id: "deal:seller:owner",
  contactRole: "seller" as const,
  how: "nda",
  organisationId: "seller-one",
  dealId: "deal",
};
const buyer = {
  ...seller,
  id: "buyer",
  contactRole: "buyer" as const,
  organisationId: "buyer-one",
};
const advisor = {
  ...seller,
  id: "advisor",
  contactRole: "advisor" as const,
  organisationId: "firm-one",
};
describe("Contacts deep links and shared team row", () => {
  for (const c of [seller, buyer, advisor])
    it(`opens the authorized ${c.contactRole} company`, () =>
      expect(
        findLinkedContact(
          [seller, buyer, advisor],
          companyContactKey(c.contactRole, c.organisationId),
        ),
      ).toEqual(c));
  it("never resolves a company outside the authorized DTOs", () =>
    expect(findLinkedContact([seller], "buyer:buyer-one")).toBeUndefined());
  it("handles managed row IDs without an account-ID fallback", () =>
    expect(
      findLinkedContact([{ ...seller, id: "managed:team", personId: null }], "seller:seller-one")
        ?.id,
    ).toBe("managed:team"));
  it("includes exactly one PitchSnack row in its tab", () =>
    expect(
      filterMarketplaceContacts([seller, buyer, advisor, row], "pitchsnack", "", "", "connected"),
    ).toEqual([row]));
  it("puts PitchSnack last in All even when sorting by name", () =>
    expect(filterMarketplaceContacts([row, seller, buyer], "all", "", "", "name").at(-1)?.id).toBe(
      "pitchsnack",
    ));
  it("does not count PitchSnack as an advisor", () =>
    expect(filterMarketplaceContacts([advisor, row], "advisor", "", "", "connected")).toEqual([
      advisor,
    ]));
  it("projects the latest stored team details", () =>
    expect(pitchSnackContactRow({ ...team, phone: "+66999999999" }).phone).toBe("+66999999999"));
  it("accepts the legacy redirect target and rejects non-string selectors", () => {
    expect(contactSearch({ tab: "pitchsnack", contact: "pitchsnack" })).toEqual({
      tab: "pitchsnack",
      contact: "pitchsnack",
    });
    expect(contactSearch({ contact: { id: "private" } }).contact).toBe("");
  });
});

it("keeps two companies with the same team contact as separate rows", () => {
  expect(contactCompanyDedupKey("seller", "thai-packaging", "control")).not.toBe(
    contactCompanyDedupKey("seller", "pitchsnack", "control"),
  );
});
