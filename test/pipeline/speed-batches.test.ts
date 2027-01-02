/* eslint-disable @typescript-eslint/no-explicit-any -- small in-memory service-query fixtures */
import { describe, expect, it } from "vitest";
import { readListBatches } from "../../src/lib/list-batch.server";
import { ndaHistories, ndaHistory } from "../../src/lib/nda-history.server";
import { deliveredKindsByCompany } from "../../src/lib/report-shares.server";
import { countUnreadMessages } from "../../src/lib/messages-count.server";

function db(tables: Record<string, any[]>, cap = 1000) {
  const calls: string[] = [];
  const predicates: string[] = [];
  return {
    calls,
    predicates,
    from(table: string) {
      let rows = tables[table] ?? [];
      let countOnly = false;
      const q: any = {
        select: (_cols: string, options?: { head?: boolean }) => {
          countOnly = !!options?.head;
          return q;
        },
        in: (key: string, ids: string[]) => {
          rows = rows.filter((r) => ids.includes(r[key]));
          return q;
        },
        eq: (key: string, value: string) => {
          rows = rows.filter((r) => r[key] === value);
          return q;
        },
        neq: (key: string, value: string) => {
          rows = rows.filter((r) => r[key] !== value);
          return q;
        },
        order: (key: string) => {
          rows = [...rows].sort((a, b) => String(a[key]).localeCompare(String(b[key])));
          return q;
        },
        or: (predicate: string) => {
          predicates.push(predicate);
          const clauses = predicate.match(/and\([^)]*\)|thread_key\.eq\.[^,]+/g) ?? [];
          rows = rows.filter((r) =>
            clauses.some((c) => {
              const key = c.match(/thread_key\.eq\.([^,)]+)/)?.[1];
              const at = c.match(/created_at\.gt\.([^)]*)/)?.[1];
              return key === r.thread_key && (!at || r.created_at > at);
            }),
          );
          return q;
        },
        range: async (start: number, end: number) => {
          calls.push(table);
          return {
            data: rows.slice(start, Math.min(end + 1, start + cap)),
            count: rows.length,
            error: null,
          };
        },
        then: (resolve: any) => {
          calls.push(table);
          return Promise.resolve({
            data: countOnly ? null : rows,
            count: rows.length,
            error: null,
          }).then(resolve);
        },
      };
      return q;
    },
  };
}
describe("same-rule grouped speed reads", () => {
  it("continues through a lower row cap and deduplicates input keys", async () => {
    const sb = db(
      { rows: Array.from({ length: 5 }, (_, i) => ({ id: String(i), group: "a" })) },
      2,
    );
    expect(
      await readListBatches(
        ["a", "a"],
        (ids) => sb.from("rows").select("*").in("group", ids),
        "failed",
      ),
    ).toHaveLength(5);
    expect(sb.calls).toHaveLength(3);
  });
  it("groups NDA events without losing order, repeats or another page", async () => {
    const sb = db(
      {
        deal_pipeline_events: [
          { id: "1", pipeline_id: "a", event: "nda_approved", created_at: "2026-02-02" },
          { id: "2", pipeline_id: "b", event: "nda_requested", created_at: "2026-01-01" },
          { id: "3", pipeline_id: "a", event: "nda_requested", created_at: "2026-01-01" },
          { id: "4", pipeline_id: "a", event: "nda_requested", created_at: "2026-01-02" },
        ],
      },
      2,
    );
    const out = await ndaHistories(sb, [{ id: "a" }, { id: "b" }, null]);
    expect(out["a"]?.map((e) => e.at)).toEqual(["2026-01-01", "2026-01-02", "2026-02-02"]);
    expect(out["b"]).toHaveLength(1);
    expect(sb.calls).toHaveLength(2);
  });
  it("preserves bundle flags for every company without reinterpreting report dates", async () => {
    const sb = db(
      {
        report_orders: [
          {
            id: "1",
            startup_id: "a",
            kind: "bundle",
            status: "delivered",
            delivered_at: "2026-01-01",
          },
          {
            id: "2",
            startup_id: "a",
            kind: "financials",
            status: "delivered",
            delivered_at: "2026-02-01",
          },
          { id: "3", startup_id: "b", kind: "valuation", status: "paid", delivered_at: null },
        ],
      },
      1,
    );
    expect(await deliveredKindsByCompany(sb, ["a", "b"])).toEqual({
      a: {
        financials: true,
        valuation: true,
      },
      b: { financials: false, valuation: false },
    });
  });
  for (const role of ["seller", "buyer", "advisor", "Control"])
    it(`${role}: counts only authorised incoming messages strictly after each receipt`, async () => {
      const sb = db({
        marketplace_message_reads: [{ thread_key: "p:a", user_id: "me", read_at: "2026-01-02" }],
        marketplace_messages: [
          { thread_key: "p:a", sender_id: "other", created_at: "2026-01-01" },
          { thread_key: "p:a", sender_id: "other", created_at: "2026-01-02" },
          { thread_key: "p:a", sender_id: "other", created_at: "2026-01-03" },
          { thread_key: "p:a", sender_id: "me", created_at: "2026-01-04" },
          { thread_key: "a:me", sender_id: "other", created_at: "2026-01-01" },
          { thread_key: "p:private", sender_id: "other", created_at: "2026-01-04" },
        ],
      });
      expect(await countUnreadMessages(sb, "me", ["p:a", "a:me"])).toBe(2);
      expect(sb.calls).toEqual(["marketplace_message_reads", "marketplace_messages"]);
    });
  it("splits large count predicates instead of one count per conversation", async () => {
    const sb = db({});
    expect(
      await countUnreadMessages(
        sb,
        "me",
        Array.from({ length: 121 }, (_, i) => `p:${i}`),
      ),
    ).toBe(0);
    expect(sb.calls.filter((t) => t === "marketplace_messages")).toHaveLength(3);
  });
});

it("preserves saved NDA fallbacks, withdrawal side, expiry and independent histories", () => {
  const events = [{ event: "nda_withdrawn", at: "2026-03-01" }];
  const pipe = {
    status: "withdrawn",
    nda_requested_at: "2026-01-01",
    nda_approved_at: "2026-02-01",
    nda_expires_at: "2028-02-01",
    updated_at: "2026-03-02",
  };
  expect(ndaHistory({}, pipe, events)).toEqual({
    history: [
      { event: "nda_requested", at: "2026-01-01" },
      { event: "nda_approved", at: "2026-02-01" },
      { event: "nda_withdrawn", at: "2026-03-01" },
    ],
    withdrawnAt: "2026-03-01",
    withdrawnSide: "buyer",
    expiresAt: "2028-02-01",
  });
  expect(ndaHistory({ withdrawn_at: "2026-03-03" }, pipe, events).withdrawnSide).toBe("seller");
  expect(events).toHaveLength(1);
  expect(ndaHistory({}, null, [])).toEqual({
    history: [],
    withdrawnAt: null,
    withdrawnSide: null,
    expiresAt: null,
  });
});
