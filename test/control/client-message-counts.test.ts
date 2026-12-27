import { describe, it, expect, vi, beforeEach } from "vitest";
import type { ClientProfile } from "@/lib/control-client-groups";
const state = vi.hoisted(() => ({ allowed: true }));
vi.mock("@/lib/message-threads.server", () => ({
  daMember: async () => (state.allowed ? {} : null),
}));
vi.mock("@/lib/advisor-enquiries.server", () => ({
  enquiryMember: async () => (state.allowed ? {} : null),
}));
import { extraClientUnread } from "@/lib/control-client-message-counts.server";
const p = (kind: ClientProfile["kind"], id: string): ClientProfile => ({
  id,
  kind,
  name: id,
  ref: id,
  rootKind: "buyer",
  rootId: "fund",
  since: null,
  live: true,
  updatedAt: "2026-12-26",
  workspaceId: null,
  registration: null,
  email: null,
  contact: null,
  sector: null,
  hq: null,
});
const tables: Record<string, any[]> = {
  deal_pipelines: [{ id: "deal", startup_id: "business", investor_id: "fund" }],
  deal_advisors: [{ id: "advisor-deal", deal_id: "deal", firm_profile_id: "firm" }],
  advisor_conversations: [
    { id: "enquiry", firm_profile_id: "firm", client_side: "buyer", client_org_id: "fund" },
  ],
  marketplace_messages: [
    { id: 1, thread_key: "c:advisor-deal:seller", sender_id: "other", created_at: "2026-12-25" },
    { id: 2, thread_key: "c:advisor-deal:buyer", sender_id: "me", created_at: "2026-12-25" },
    { id: 3, thread_key: "e:enquiry", sender_id: "other", created_at: "2026-12-25" },
  ],
  marketplace_message_reads: [],
};
function sb(reads: any[] = []) {
  return {
    from: (table: string) => {
      let rows = table === "marketplace_message_reads" ? reads : (tables[table] ?? []);
      const q: any = {
        select: () => q,
        in: (key: string, ids: unknown[]) => {
          rows = rows.filter((r) => ids.includes(r[key]));
          return q;
        },
        eq: (key: string, value: unknown) => {
          rows = rows.filter((r) => r[key] === value);
          return q;
        },
        neq: (key: string, value: unknown) => {
          rows = rows.filter((r) => r[key] !== value);
          return q;
        },
        order: () => q,
        range: (from: number, to: number) =>
          Promise.resolve({ data: rows.slice(from, to + 1), error: null }),
      };
      return q;
    },
  };
}
beforeEach(() => {
  state.allowed = true;
});
describe("client unread totals for advisor and enquiry threads", () => {
  it("deduplicates one thread across roles in the same client and excludes the caller's messages", async () => {
    expect(
      await extraClientUnread(sb(), "me", [
        p("seller", "business"),
        p("buyer", "fund"),
        p("advisor", "firm"),
      ]),
    ).toEqual({ "buyer:fund": 2 });
  });
  it("only counts incoming messages after the caller's read time", async () => {
    expect(
      await extraClientUnread(
        sb([{ thread_key: "e:enquiry", user_id: "me", read_at: "2026-12-25" }]),
        "me",
        [p("seller", "business"), p("buyer", "fund"), p("advisor", "firm")],
      ),
    ).toEqual({ "buyer:fund": 1 });
  });
  it("does not count threads that Messages membership rejects", async () => {
    state.allowed = false;
    expect(await extraClientUnread(sb(), "me", [p("buyer", "fund")])).toEqual({});
  });
});
