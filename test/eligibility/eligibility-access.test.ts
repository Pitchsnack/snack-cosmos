/* eslint-disable @typescript-eslint/no-explicit-any -- rows from the untyped service client, as in the other server readers */
import { beforeEach, describe, expect, it, vi } from "vitest";

// A small in-memory stand-in for the server's data client that honours the filters the readers send.
const state = vi.hoisted(() => ({
  tables: {} as Record<string, any[]>,
  controlIds: [] as string[],
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: (name: string, args: any) =>
      Promise.resolve({
        data:
          name === "is_control"
            ? state.controlIds.includes(args._user_id)
            : name === "investor_is_verified"
              ? [{ verified: true }]
              : null,
        error: null,
      }),
    from: (table: string) => {
      const filters: ((r: any) => boolean)[] = [];
      let head = false;
      const rows = () => (state.tables[table] ?? []).filter((r) => filters.every((f) => f(r)));
      const q: any = {
        select: (_cols?: string, opts?: { head?: boolean }) => {
          head = !!opts?.head;
          return q;
        },
        eq: (k: string, v: unknown) => {
          filters.push((r) => r[k] === v);
          return q;
        },
        in: (k: string, v: unknown[]) => {
          filters.push((r) => v.includes(r[k]));
          return q;
        },
        is: (k: string, v: unknown) => {
          filters.push((r) => (r[k] ?? null) === v);
          return q;
        },
        order: () => q,
        limit: () => q,
        single: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
        maybeSingle: () => Promise.resolve({ data: rows()[0] ?? null, error: null }),
        then: (resolve: (v: any) => unknown) =>
          resolve(head ? { count: rows().length, data: null } : { data: rows(), error: null }),
      };
      return q;
    },
  },
}));
vi.mock("@/lib/control-clients.server", () => ({ sellerStartupIdsFor: async () => ["s1"] }));
vi.mock("@/lib/workspace-scope.server", () => ({
  scopeStartupIds: async (_u: string, ids: string[]) => ids,
}));

import { buyerSide, sellerSide, waitingForControl } from "@/lib/eligibility-review.server";
import { mergeEligibility, isReviewRow } from "@/lib/eligibility-rows";
import { ndaBucket } from "@/lib/nda-invitation-state";

const NOTE = "SECRET NOTE FOR THE CLIENT",
  REVIEWER = "Khun Reviewer",
  EXCLUDED = "TobaccoCorp",
  REAL = "Real Company Co., Ltd.",
  BUYER = "Apex Capital Partners";
const review = (id: string, status: string, extra: Record<string, unknown> = {}) => ({
  id,
  ref_no: `EOI-${id}`,
  hidden_profile_id: "h1",
  startup_id: "s1",
  client_kind: "seller",
  client_id: "s1",
  buyer_user_id: "buyer",
  investor_id: "i1",
  status,
  takeover: "100",
  funding: "own",
  alt_contact: null,
  auto_checks: [{ key: "exclude", ok: true }],
  client_note: NOTE,
  question_text: "Who funds it?",
  reviewer_member_id: "m1",
  answer_days: 5,
  due_at: "2027-01-08T00:00:00Z",
  paused_at: null,
  pipeline_id: null,
  submitted_at: "2027-01-01T00:00:00Z",
  decided_at: null,
  ...extra,
});
beforeEach(() => {
  state.controlIds = ["control"];
  state.tables = {
    eligibility_reviews: [
      review("1", "pending"),
      review("2", "more_info", { buyer_user_id: "b2" }),
      review("3", "declined", { buyer_user_id: "b3" }),
      review("4", "passed", { buyer_user_id: "b4", pipeline_id: "p4" }),
    ],
    hidden_profiles: [
      { id: "h1", ref_no: "PS-1042", code_name: "Project Cedar", startup_id: "s1" },
    ],
    startups: [{ id: "s1", startup_name: REAL }],
    team_members: [{ id: "m1", name: REVIEWER }],
    client_eligibility_criteria: [
      {
        client_kind: "seller",
        client_id: "s1",
        require_verified: true,
        exclude_enabled: true,
        exclude_terms: EXCLUDED,
        answer_days: 5,
      },
    ],
    buyer_profiles: [{ user_id: "buyer", investor_id: "i1", ref_no: "INV-1031", people: [] }],
    investors: [{ id: "i1", investor_name: BUYER, investor_type: "Private Equity" }],
    users: [{ id: "buyer", first_name: "Bo", last_name: "Buyer", email: "bo@example.com" }],
    user_verifications: [],
    team_client_leads: [],
  };
});

describe("a seller who isn't Control", () => {
  it("never receives pending, more-info or declined reviews, only the pill and note of a passed buyer", async () => {
    const r = await sellerSide("client-user");
    expect(r.control).toBe(false);
    expect(r.open).toEqual([]);
    expect(Object.keys(r.byPipeline)).toEqual(["p4"]);
    const passed = r.byPipeline["p4"]!;
    expect(passed.client).toEqual({ note: NOTE, reviewer: REVIEWER });
    expect(passed.control).toBeUndefined();
    const text = JSON.stringify(r);
    for (const hidden of [
      "EOI-1",
      "EOI-2",
      "EOI-3",
      "Who funds it?",
      BUYER,
      "bo@example.com",
      EXCLUDED,
    ])
      expect(text).not.toContain(hidden);
    expect(await waitingForControl("client-user")).toBe(0);
  });
  it("gets no review rows in NDA Invitations, and its passed buyer stays a normal waiting NDA", async () => {
    const data = await sellerSide("client-user");
    const base = [{ id: "inv", pipelineId: "p4", status: "waiting" }] as any[];
    const rows = mergeEligibility(base, { ...data, rows: data.open, listingIds: {} }, true);
    expect(rows).toHaveLength(1);
    expect(rows.some(isReviewRow)).toBe(false);
    expect(ndaBucket(rows[0]!, true)).toBe("you");
    // Even if open reviews were handed to the page, a seller without Control's view gets no row from them.
    const forged = mergeEligibility(
      base,
      {
        control: false,
        rows: [{ id: "x", ref: "EOI-x", status: "pending", sentAt: "2027-01-01", decidedAt: null }],
        byPipeline: {},
        listingIds: {},
      },
      true,
    );
    expect(forged).toHaveLength(1);
  });
});

describe("Control", () => {
  it("receives the open reviews with the real buyer name, and declined ones are in no seller-side list", async () => {
    const r = await sellerSide("control");
    expect(r.control).toBe(true);
    expect(r.open.map((x) => [x.ref, x.status])).toEqual([
      ["EOI-1", "pending"],
      ["EOI-2", "more_info"],
    ]);
    expect(r.open[0]!.control!.buyerName).toBe(BUYER);
    expect(r.open[0]!.control!.listingName).toBe(REAL);
    expect(JSON.stringify(r)).not.toContain("EOI-3");
    expect(await waitingForControl("control")).toBe(1);
  });
  it("sees pending in Waiting for you, and more-info and passed in Pending response", async () => {
    const data = await sellerSide("control");
    const rows = mergeEligibility(
      [{ id: "inv", pipelineId: "p4", status: "waiting" }] as any[],
      { ...data, rows: data.open, listingIds: {} },
      true,
    );
    expect(rows.map((x) => [x.eligibility?.status, ndaBucket(x, true)])).toEqual([
      ["passed", "response"],
      ["pending", "you"],
      ["more_info", "response"],
    ]);
  });
});

describe("the buyer", () => {
  it("never receives the client note, the reviewer, the excluded terms or the real listing name", async () => {
    state.tables["eligibility_reviews"] = [
      review("1", "pending"),
      review("5", "more_info"),
      review("6", "declined"),
      review("7", "passed", { pipeline_id: "p7" }),
    ];
    const r = await buyerSide("buyer");
    const text = JSON.stringify(r);
    for (const hidden of [NOTE, REVIEWER, EXCLUDED, REAL]) expect(text).not.toContain(hidden);
    expect(r.rows.map((x) => x.status)).toEqual(["pending", "more_info", "declined"]);
    for (const x of [...r.rows, ...Object.values(r.byPipeline)]) {
      expect(x.control).toBeUndefined();
      expect(x.client).toBeUndefined();
      expect(x.buyer!.listingName).toBe("Project Cedar");
    }
    // The question is shown only while it is the buyer's turn to reply.
    expect(r.rows.map((x) => x.buyer!.question)).toEqual([null, "Who funds it?", null]);
  });
  it("sees only their own expressions of interest", async () => {
    const r = await buyerSide("someone-else");
    expect(r.rows).toEqual([]);
    expect(r.byPipeline).toEqual({});
  });
  it("waits on PitchSnack while pending, is asked to reply on more info, and a decline is completed", async () => {
    state.tables["eligibility_reviews"] = [
      review("1", "pending"),
      review("5", "more_info"),
      review("6", "declined"),
    ];
    const data = await buyerSide("buyer");
    const rows = mergeEligibility([], { control: false, ...data }, false);
    expect(rows.map((x) => ndaBucket(x, false))).toEqual(["response", "you", "completed"]);
  });
});
