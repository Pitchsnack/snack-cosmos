import { describe, it, expect } from "vitest";
import {
  buildClientGroups,
  selectedProfiles,
  companySections,
  EMPTY_CHOICE,
  controlClientQueryAffected,
  isClientRoot,
  kindCounts,
  unassignedProfiles,
  type ClientProfile,
} from "@/lib/control-client-groups";
const profile = (
  id: string,
  kind: ClientProfile["kind"],
  rootId: string | null = null,
  rootKind: ClientProfile["kind"] | null = null,
): ClientProfile => ({
  id,
  kind,
  name: id,
  ref: id,
  rootId,
  rootKind,
  since: null,
  live: false,
  updatedAt: "2026-12-26",
  workspaceId: null,
  registration: null,
  email: null,
  contact: null,
  sector: null,
  hq: null,
});
const rows = [
  profile("fund", "buyer", "fund", "buyer"),
  profile("food", "seller", "fund", "buyer"),
  profile("legal", "advisor", "fund", "buyer"),
  profile("alone", "seller", "alone", "seller"),
  profile("empty", "seller"),
];
describe("Control first-profile clients", () => {
  it("uses self-linked profiles as roots and permits cross-role members", () => {
    const g = buildClientGroups(rows, []);
    expect(g).toHaveLength(2);
    expect(
      g
        .find((x) => x.root.id === "fund")
        ?.profiles.map((p) => p.kind)
        .sort(),
    ).toEqual(["advisor", "buyer", "seller"]);
    expect(isClientRoot(rows[1]!)).toBe(false);
  });
  it("leaves every unlinked record without a client rather than making groups", () => {
    expect(buildClientGroups([profile("a", "seller"), profile("b", "buyer")], [])).toEqual([]);
  });
  it("a selected client filters all roles by its root kind and id", () => {
    const g = buildClientGroups(rows, []);
    expect(
      selectedProfiles(rows, g, {
        ...EMPTY_CHOICE,
        controlClientQueryAffected,
        clientMode: "client",
        clientId: "fund",
        clientKind: "buyer",
      }).map((p) => p.id),
    ).toEqual(["fund", "food", "legal"]);
  });
  it("No client yet returns only unlinked profiles", () => {
    expect(
      selectedProfiles(rows, buildClientGroups(rows, []), {
        ...EMPTY_CHOICE,
        controlClientQueryAffected,
        clientMode: "none",
      }).map((p) => p.id),
    ).toEqual(["empty"]);
  });
  it("No client yet counts businesses, investors and advisors that have no client", () => {
    const none = [
      profile("a", "seller"),
      profile("b", "seller"),
      profile("c", "buyer"),
      profile("d", "advisor"),
      profile("e", "seller", "c2", "buyer"),
    ];
    expect(kindCounts(unassignedProfiles(none))).toEqual({ seller: 2, buyer: 1, advisor: 1 });
    expect(kindCounts([])).toEqual({ seller: 0, buyer: 0, advisor: 0 });
  });
  it("member filter applies to the whole group and never includes unassigned records", () => {
    const g = buildClientGroups(rows, [{ kind: "buyer", id: "fund", memberId: "lead" }]);
    expect(
      selectedProfiles(rows, g, {
        ...EMPTY_CHOICE,
        controlClientQueryAffected,
        memberMode: "member",
        memberId: "lead",
      }).map((p) => p.id),
    ).toEqual(["fund", "food", "legal"]);
  });
  it("an unmatched member defaults to no clients, not Everyone", () => {
    expect(
      selectedProfiles(rows, buildClientGroups(rows, []), {
        ...EMPTY_CHOICE,
        controlClientQueryAffected,
        memberMode: "member",
        memberId: null,
      }),
    ).toEqual([]);
  });
  it("counts multiple profiles on the current tab only; single-profile clients go under Other", () => {
    const s = companySections(rows, buildClientGroups(rows, []), "seller");
    expect(s.missing.map((p) => p.id)).toEqual(["empty"]);
    expect(s.many).toEqual([]);
    expect(s.other.map((p) => p.id)).toEqual(["food", "alone"]);
  });
  it("creates a multi-profile section when a second member is on the same tab", () => {
    const more = [...rows, profile("factory", "seller", "fund", "buyer")];
    const s = companySections(more, buildClientGroups(more, []), "seller");
    expect(s.many[0]?.profiles.map((p) => p.id)).toEqual(["food", "factory"]);
    expect(s.other.map((p) => p.id)).toEqual(["alone"]);
  });
  it("refreshes affected client screens without refetching sign-in or unrelated settings", () => {
    expect(
      [
        "control-clients",
        "pipeline",
        "messages",
        "startups",
        "seller-favourites",
        "team-contact",
      ].every((k) => controlClientQueryAffected([k])),
    ).toBe(true);
    expect(
      ["session-context", "auth", "notification-settings", "plans"].some((k) =>
        controlClientQueryAffected([k]),
      ),
    ).toBe(false);
  });
});
