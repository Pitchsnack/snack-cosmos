import { describe, expect, it } from "vitest";
import { pipelineCounts, signedPipelineOpen } from "../../src/lib/pipeline-pages";
import { dealStageCounts } from "../../src/lib/pipeline-search";
import {
  unreadChats,
  AGE_DAYS,
  buyerTypeGroup,
  changePct,
  clientTable,
  clientViewRows,
  EMPTY_STAT,
  fixedRows,
  interestStat,
  mergeStats,
  pendingCounts,
  pendingItems,
  pendingShown,
  pendingView,
  stageCounts,
  stageDeals,
  staleRemovals,
  timeText,
  topRows,
  waitingTone,
  type InterestView,
} from "../../src/lib/pipeline-overview";
import { NOW, ago, deal, invitation } from "./overview-fixtures";

const items = (
  rows = [deal("a")],
  invitations = [] as ReturnType<typeof invitation>[],
  lastMessage = {},
  seller = true,
) =>
  pendingItems({
    open: rows.filter(signedPipelineOpen),
    rows,
    invitations,
    seller,
    lastMessage,
    now: NOW,
  });

describe("Pending your response: Age 14+ days", () => {
  it("starts at exactly 14 days without anything happening", () => {
    expect(AGE_DAYS).toBe(14);
    expect(items([deal("a", { updatedAt: ago(13) })])).toEqual([]);
    const [aged] = items([deal("a", { updatedAt: ago(14) })]);
    expect(aged).toMatchObject({
      key: "age:a",
      kind: "age",
      days: 14,
      dealId: "a",
      party: "Buyer a",
    });
  });
  it("a message from either side counts as something happening, so the item leaves", () => {
    const old = deal("a", { updatedAt: ago(20) });
    expect(items([old])).toHaveLength(1);
    expect(items([old], [], { a: ago(2) })).toEqual([]);
  });
  it("a step change, a closed deal or a withdrawn deal takes it off the list", () => {
    expect(items([deal("a", { updatedAt: ago(20), loiAcceptedAt: ago(1) })])).toEqual([]);
    expect(items([deal("a", { updatedAt: ago(20), status: "ended" })])).toEqual([]);
    expect(items([deal("a", { updatedAt: ago(20), status: "withdrawn" })])).toEqual([]);
  });
  it("leaves out deals before the NDA is approved and deals already paid", () => {
    expect(items([deal("a", { updatedAt: ago(20), ndaApprovedAt: null })])).toEqual([]);
    expect(
      items([deal("a", { updatedAt: ago(20), loiAcceptedAt: ago(25), paymentAt: ago(20) })]),
    ).toEqual([]);
  });
});

describe("Pending your response: NDA and LOI", () => {
  it("NDA to answer is NDA Invitations › Waiting for you, the same number as the Pipeline badge", () => {
    const invs = [
      invitation("1"),
      invitation("2", { status: "approved" }),
      invitation("3", { status: "declined" }),
    ];
    const list = items([], invs);
    expect(list.map((i) => i.key)).toEqual(["nda:1"]);
    expect(list[0]).toMatchObject({
      invitationId: "1",
      clientId: "alpha",
      client: "Alpha Foods",
      party: "Private Equity (INV-1051)",
    });
    // Answered: gone.
    expect(items([], [invitation("1", { status: "approved" })])).toEqual([]);
  });
  it("on the Buyer tab an NDA waits on you while the invitation is new or viewed", () => {
    const buyerInv = (status: string) =>
      ({
        id: "9",
        listingId: "l",
        name: "Snack maker",
        refNo: "PS-1004",
        status,
        sentAt: ago(4),
        buyerOrg: "My Fund",
        clientId: "fund",
        pipelineId: null,
      }) as never;
    expect(items([], [buyerInv("new")], {}, false).map((i) => i.party)).toEqual([
      "Snack maker (PS-1004)",
    ]);
    expect(items([], [buyerInv("viewed")], {}, false)).toHaveLength(1);
    expect(items([], [buyerInv("waiting")], {}, false)).toEqual([]);
  });
  it("LOI to review: the other side's letter waits on you, with its amount; your own letter does not", () => {
    const theirs = deal("a", {
      loiFrom: "buyer",
      loiSentAt: ago(3),
      loiAmount: 25_000_000,
      loiRevision: 1,
    });
    expect(items([theirs])[0]).toMatchObject({
      key: "loi:a:1",
      kind: "loi",
      amount: 25_000_000,
      days: 3,
    });
    expect(items([theirs], [], {}, false)).toEqual([]);
    // Answered (accepted): gone.
    expect(items([{ ...theirs, loiAcceptedAt: ago(1) }])).toEqual([]);
  });
  it("Buyer tab: the seller's counter-offer to your letter waits on you", () => {
    const counter = deal("a", {
      loiFrom: "buyer",
      loiSentAt: ago(9),
      loiChangesRequestedAt: ago(2),
      loiChanges: { amount: 30_000_000 } as never,
      loiAmount: 25_000_000,
      loiRevision: 2,
    });
    expect(items([counter], [], {}, false)[0]).toMatchObject({
      kind: "loi",
      amount: 30_000_000,
      revised: true,
      days: 2,
    });
  });
  it("orders Age, then NDA, then LOI, oldest first within each", () => {
    const list = items(
      [
        deal("young", { updatedAt: ago(15) }),
        deal("old", { updatedAt: ago(40) }),
        deal("loi", { loiFrom: "buyer", loiSentAt: ago(3) }),
      ],
      [invitation("n1", { ndaAt: ago(1) }), invitation("n2", { ndaAt: ago(6) })],
    );
    expect(list.map((i) => i.key)).toEqual([
      "age:old",
      "age:young",
      "nda:n2",
      "nda:n1",
      "loi:loi:0",
    ]);
  });
});

describe("Remove from Alert and Put back", () => {
  const list = items(
    [deal("a", { updatedAt: ago(20) }), deal("b", { loiFrom: "buyer", loiSentAt: ago(2) })],
    [invitation("1"), invitation("2")],
  );
  it("removing takes the item out of Alert only; it stays under its own chip and in the title count", () => {
    const removed = ["nda:1"];
    expect(pendingView(list, removed, "alert").map((i) => i.key)).toEqual([
      "age:a",
      "nda:2",
      "loi:b:0",
    ]);
    expect(pendingView(list, removed, "nda").map((i) => i.key)).toEqual(["nda:1", "nda:2"]);
    expect(pendingCounts(list, removed)).toEqual({
      total: 4,
      alert: 3,
      removed: 1,
      age: 1,
      nda: 2,
      loi: 1,
    });
  });
  it("Put back and Put all back return them to Alert", () => {
    expect(pendingCounts(list, []).alert).toBe(4);
    expect(pendingView(list, [], "alert")).toHaveLength(4);
  });
  it("once the item is dealt with, its saved removal is cleared and no longer counted", () => {
    const removed = ["nda:1", "nda:gone", "loi:b:0"];
    expect(staleRemovals(list, removed)).toEqual(["nda:gone"]);
    expect(pendingCounts(list, removed).removed).toBe(2);
  });
  it("shows five items, then the rest; each kind's tag keeps its full count", () => {
    const many = items(
      [],
      Array.from({ length: 7 }, (_, n) => invitation(`n${n}`, { ndaAt: ago(n + 1) })),
    );
    const first = pendingShown(many, false);
    expect(first.hidden).toBe(2);
    expect(first.groups).toHaveLength(1);
    expect(first.groups[0]).toMatchObject({ kind: "nda", total: 7 });
    expect(first.groups[0]?.rows).toHaveLength(5);
    const all = pendingShown(many, true);
    expect(all.hidden).toBe(0);
    expect(all.groups[0]?.rows).toHaveLength(7);
  });
});

describe("Pipeline stages match All deals", () => {
  const rows = [
    deal("neg1"),
    deal("neg2"),
    deal("loi", { loiSentAt: ago(2) }),
    deal("support", { loiSentAt: ago(9), loiAcceptedAt: ago(5) }),
    deal("paid", { loiSentAt: ago(9), loiAcceptedAt: ago(5), paymentAt: ago(1) }),
    deal("unsigned", { ndaApprovedAt: null }),
    deal("ended", { status: "ended" }),
  ];
  const open = rows.filter(signedPipelineOpen);
  it("counts the same open deals as the All deals tab", () => {
    const counts = stageCounts(open);
    expect(counts).toEqual({ nda: 0, neg: 2, loi: 1, support: 1, payment: 1 });
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(
      pipelineCounts(rows, [], true).all,
    );
  });
  it("each stage's count is All deals' count for that stage in the Stage drop-down", () => {
    const all = dealStageCounts(open);
    const counts = stageCounts(open);
    expect(counts.neg).toBe(all.neg);
    expect(counts.loi).toBe(all.loi);
    expect(counts.support).toBe(all.support + all.valuation + all.legal);
    expect(counts.payment).toBe(all.payment);
  });
  it("the pop-up lists exactly the stage's deals, pending first, then longest in the stage", () => {
    const stageRows = [
      deal("new", { ndaApprovedAt: ago(3) }),
      deal("long", { ndaApprovedAt: ago(60) }),
      deal("aged", { ndaApprovedAt: ago(20), updatedAt: ago(20) }),
    ];
    const list = stageDeals(stageRows, "neg", items(stageRows), NOW);
    expect(list).toHaveLength(stageCounts(stageRows).neg);
    expect(list.map((x) => x.p.id)).toEqual(["aged", "long", "new"]);
    expect(list[0]?.pending).toEqual({ count: 1, age: true, oldest: 20 });
    expect(list[1]?.days).toBe(60);
  });
});

describe("Deals by client", () => {
  const beta = { ownCompanyName: "Beta Packaging", ownClient: { id: "beta", ref: "PS-1002" } };
  const rows = [
    deal("a1"),
    deal("a2", { updatedAt: ago(5) }),
    deal("b1", { ...beta, updatedAt: ago(30) }),
    deal("b2", { ...beta, loiFrom: "buyer", loiSentAt: ago(8) }),
    deal("b3", { ...beta, updatedAt: ago(2) }),
  ];
  const list = items(rows, [invitation("n", { clientId: "alpha" })]);
  const table = clientTable({ open: rows, items: list });
  it("several clients: most pending first, with open deals, pending and oldest wait per client", () => {
    expect(table.map((l) => [l.id, l.open, l.pending, l.age, l.oldest])).toEqual([
      ["beta", 3, 2, true, 30],
      ["alpha", 2, 1, false, 2],
    ]);
  });
  it("deals with pending items come first; All clear deals last by latest activity", () => {
    expect(table[0]?.deals.map((d) => [d.p.id, d.pending])).toEqual([
      ["b1", 1],
      ["b2", 1],
      ["b3", 0],
    ]);
    expect(table[1]?.deals.map((d) => d.p.id)).toEqual(["a1", "a2"]);
  });
  it("one company: its single line is there even with nothing open", () => {
    expect(
      clientTable({ open: [], items: [], only: { id: "alpha", name: "Alpha Foods" } }),
    ).toMatchObject([
      { id: "alpha", name: "Alpha Foods", open: 0, pending: 0, oldest: null, deals: [] },
    ]);
  });
  it("colours the oldest wait amber from 7 days and red from 14", () => {
    expect([null, 6, 7, 13, 14].map(waitingTone)).toEqual([
      "none",
      "plain",
      "amber",
      "amber",
      "red",
    ]);
  });
});

describe("Interest", () => {
  const day = (n: number) =>
    new Date(NOW + 7 * 3_600_000 - n * 86_400_000).toISOString().slice(0, 10);
  const view = (user: string, n: number, extra: Partial<InterestView> = {}): InterestView => ({
    target: "l1",
    user,
    day: day(n),
    surface: "teaser",
    group: "pe",
    country: "TH",
    seconds: 0,
    ...extra,
  });
  const views = [
    view("u1", 0, { seconds: 120 }),
    view("u1", 3, { surface: "listing", seconds: 60 }),
    view("u1", 20),
    view("u2", 6, { group: "family", country: "SG" }),
    view("u3", 7),
    view("u4", 13, { country: null, group: null }),
    view("u5", 14),
  ];
  const s = interestStat(views, [day(1), day(9)], 7, NOW);
  it("counts the period's views and the same-length period before", () => {
    expect([s.views, s.prev]).toEqual([3, 2]);
    expect(changePct(s.views, s.prev)).toBe(50);
    expect(changePct(3, 0)).toBeNull();
  });
  it("every group adds up to the period's views", () => {
    expect(s.fresh + s.back).toBe(s.views);
    for (const map of [s.groups, s.surfaces, s.countries])
      expect(Object.values(map).reduce((a, b) => a + b, 0)).toBe(s.views);
    expect(
      fixedRows(s.groups, ["pe", "strategic", "family", "individual"]).reduce(
        (a, r) => a + r.count,
        0,
      ),
    ).toBe(s.views);
    expect(topRows(s.countries, 2).reduce((a, r) => a + r.count, 0)).toBe(s.views);
  });
  it("a viewer is new on their first day and came back after", () => {
    expect([s.fresh, s.back]).toEqual([1, 2]);
  });
  it("connected counts requests received in the period, and time is the average of timed views", () => {
    expect(s.connected).toBe(1);
    expect(timeText(s.seconds, s.timed)).toBe("1m 30s");
    // No time recorded: a dash, not a made-up zero.
    expect(timeText(0, 0)).toBe("—");
  });
  it("where from keeps the top two then Other; nothing shows 0 views as made-up numbers", () => {
    expect(topRows({ TH: 5, SG: 2, JP: 1, other: 1 }, 2)).toEqual([
      { key: "TH", count: 5 },
      { key: "SG", count: 2 },
      { key: "other", count: 2 },
    ]);
    expect(interestStat([], [], 7, NOW)).toMatchObject({
      views: 0,
      prev: 0,
      connected: 0,
      fresh: 0,
      back: 0,
    });
  });
  it("By client: most views first, clients at 0 hidden, the top five then how many more", () => {
    const clients = ["a", "b", "c", "d", "e", "f", "g", "h"].map((id) => ({ id, name: id }));
    const views = (n: number) => ({ ...EMPTY_STAT, views: n });
    const by = { a: views(1), b: views(9), c: views(0), d: views(3), e: views(2), f: views(5) };
    expect(clientViewRows(clients, by)).toMatchObject({
      rows: [
        { label: "b", count: 9 },
        { label: "f", count: 5 },
        { label: "d", count: 3 },
        { label: "e", count: 2 },
        { label: "a", count: 1 },
      ],
      more: 0,
    });
    const seven = { ...by, c: views(4), g: views(7) };
    const cut = clientViewRows(clients, seven);
    expect(cut.rows.map((r) => r.label)).toEqual(["b", "g", "f", "c", "d"]);
    expect(cut.more).toBe(2);
    expect(clientViewRows(clients, {})).toEqual({ rows: [], more: 0 });
  });
  it("All clients is the sum of the clients", () => {
    const all = mergeStats([s, s]);
    expect([all.views, all.connected, all.groups["pe"]]).toEqual([6, 2, 4]);
  });
  it("files stored investor types under the four buyer groups", () => {
    expect(
      [
        "Private Equity",
        "Corporate Enterprise",
        "Corporate Investor / Strategic Buyer",
        "Family Office",
        "Individual Investor",
        "Venture Capital",
        null,
      ].map(buyerTypeGroup),
    ).toEqual(["pe", "strategic", "strategic", "family", "individual", "other", "other"]);
  });
});

describe("unreadChats", () => {
  it("filters read chats, orders unread counts then names, and matches p: rows", () => {
    const p = deal("matched");
    const summary = (key: string, unread: number) => ({ key, unread, last: null, meta: null });
    const matched = summary("p:matched", 2);
    const lines = unreadChats(
      [
        summary("a:read", 0),
        summary("a:negative", -1),
        summary("p:missing", 9),
        summary("a:help", 4),
        matched,
      ],
      [p],
      true,
      "Help desk",
    );
    expect(lines.map((x) => [x.key, x.unread])).toEqual([
      ["a:help", 4],
      ["p:matched", 2],
    ]);
    expect(lines[1]).toMatchObject({
      p,
      name: p.parties.buyerOrg,
      client: p.ownCompanyName,
      summary: matched,
    });
    expect(unreadChats([matched], [p], false, "Help desk")[0]?.name).toBe(p.parties.sellerCompany);
    const tied = unreadChats(
      [summary("p:z", 2), summary("p:a", 2)],
      [deal("z"), deal("a")],
      true,
      "Help desk",
    );
    expect(tied.map((x) => x.key)).toEqual(["p:a", "p:z"]);
  });
});
