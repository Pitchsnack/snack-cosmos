import { describe, expect, it } from "vitest";
import { allowedRequestStatus, filterRequests, isOpenRequest, requestAccountKind, requestPhone, requestNote, requestSource, requestStatus, setupConfirmationKind, type ContactRequest } from "../../src/lib/contact-requests";

function row(id: string, overrides: Partial<ContactRequest> = {}): ContactRequest { return { id, reference: `ENQ-2612-${id}`, role: "seller", topic: "account", name: "Ada Buyer", company: "Firm A", email: "ada@example.test", phone: null, message: "Country: Thailand\nPhone: +66 81 234 5678\nNote: Please call\nSecond line", language: "en", created_at: `2026-12-0${id}T00:00:00Z`, status: "new", user_id: null, setup_reason: "no_number", reg_tried: [], admin_note: null, account: null, events: [], confirmationSent: false, ...overrides }; }
const all = { kind: "all", role: "all", status: "all", search: "" };
describe("Requests filters and ordering", () => {
  const rows = [row("1"), row("3", { setup_reason: null, role: "partner", topic: "partner", status: "done" }), row("2", { role: "buyer", status: "contacted" })];
  it("lists both kinds newest first", () => expect(filterRequests(rows, all).map(r => r.id)).toEqual(["3", "2", "1"]));
  it("defaults Open to New and Contacted only", () => expect(filterRequests(rows, { ...all, status: "open" }).map(r => r.id)).toEqual(["2", "1"]));
  it("filters set-up requests", () => expect(filterRequests(rows, { ...all, kind: "setup" }).map(r => r.id)).toEqual(["2", "1"]));
  it("filters Contact page messages", () => expect(filterRequests(rows, { ...all, kind: "contact" }).map(r => r.id)).toEqual(["3"]));
  it("filters advisors saved as partner", () => expect(filterRequests(rows, { ...all, role: "partner" }).map(r => r.id)).toEqual(["3"]));
  it.each(["new", "contacted", "done"])("filters %s status", status => expect(filterRequests(rows, { ...all, status }).map(r => r.status)).toEqual([status]));
  it.each(["Ada", "Firm A", "ada@example.test", "ENQ-2612-1"])("searches %s", search => expect(filterRequests([rows[0] ?? row("1")], { ...all, search }).map(r => r.id)).toEqual(["1"]));
});
describe("Request status and own notice", () => {
  it.each([["new", "contacted"], ["new", "done"], ["contacted", "done"], ["done", "new"]] as const)("allows %s → %s", (from, to) => expect(allowedRequestStatus(from, to)).toBe(true));
  it.each([["new", "new"], ["contacted", "new"], ["done", "contacted"], ["done", "done"]] as const)("rejects %s → %s", (from, to) => expect(allowedRequestStatus(from, to)).toBe(false));
  it.each(["new", "contacted"])("shows own request while %s", status => expect(isOpenRequest({ status })).toBe(true));
  it("hides own request after Done", () => expect(isOpenRequest({ status: "done" })).toBe(false));
  it("keeps old replied and closed records readable without rewriting", () => { expect(requestStatus("replied")).toBe("contacted"); expect(requestStatus("closed")).toBe("done"); expect(isOpenRequest({ status: "closed" })).toBe(false); });
});
describe("Request source and account explanations", () => {
  it("selects the + Add company confirmation", () => expect(setupConfirmationKind("add", "Firm A")).toBe("add-company"));
  it("selects the sign-up company confirmation", () => expect(setupConfirmationKind("signup", "Firm A")).toBe("signup-company"));
  it.each(["add", "signup"] as const)("selects the no-company profile fallback for %s", source => { expect(setupConfirmationKind(source, null)).toBe("profile"); expect(setupConfirmationKind(source, " ")).toBe("profile"); });
  it("identifies + Add by its signed-in user", () => { const r = row("1", { user_id: "user-a" }); expect(requestSource(r)).toBe("add"); expect(requestAccountKind(r)).toBe("existing"); });
  it.each(["check_failed", "too_many"])("identifies removed pending account for %s", setup_reason => expect(requestAccountKind(row("1", { setup_reason }))).toBe("removed"));
  it("identifies sign-up before an account", () => { expect(requestSource(row("1"))).toBe("signup"); expect(requestAccountKind(row("1"))).toBe("before"); });
  it("identifies public Contact page", () => { const r = row("1", { setup_reason: null }); expect(requestSource(r)).toBe("contact"); expect(requestAccountKind(r)).toBe("public"); });
  it("handles a signed-in Contact page sender without classifying it as + Add", () => { const r = row("1", { setup_reason: null, user_id: "user-a" }); expect(requestSource(r)).toBe("contact"); expect(requestAccountKind(r)).toBe("existing"); });
  it("shows stored phone before the older message fallback", () => { expect(requestPhone(row("1"))).toBe("+66 81 234 5678"); expect(requestPhone(row("1", { phone: "+84 12345678" }))).toBe("+84 12345678"); });
  it("extracts typed multiline setup note without the generated request metadata", () => expect(requestNote(row("1"))).toBe("Please call\nSecond line"));
  it("keeps the entire Contact page message", () => { const r = row("1", { setup_reason: null }); expect(requestNote(r)).toBe(r.message); });
});