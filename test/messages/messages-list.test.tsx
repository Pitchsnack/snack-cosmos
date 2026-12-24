// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreadSummary } from "../../src/lib/messages.functions";
import {
  chatGroup,
  countText,
  groupChats,
  helpDismissKey,
  initialChat,
  showHelpBubble,
} from "../../src/lib/messages-list";
import { TH } from "../../src/i18n/th";

const HELP = "a:00000000-0000-4000-8000-000000000001";
const state = vi.hoisted(() => ({
  sums: [] as unknown[],
  rows: [] as unknown[],
  persona: "seller",
  read: vi.fn(),
  load: vi.fn(),
  phone: false,
  summaries: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/messages.functions", () => ({
  threadSummaries: () => state.summaries(),
  threadMessages: state.load,
  markThreadRead: state.read,
  sendMessage: vi.fn(),
  messageUploadUrl: vi.fn(),
  messageFileUrl: vi.fn(),
}));
vi.mock("@/lib/pipeline.functions", () => ({ listPipeline: async () => state.rows }));
vi.mock("@/lib/advisor-pipeline.functions", () => ({
  listAdvisorPipeline: async () => ({ deals: [] }),
}));
vi.mock("@/lib/admin-help.functions", () => ({
  adminHelpSummaries: vi.fn(),
  setHelpDone: vi.fn(),
}));
vi.mock("@/lib/pipeline-state", () => ({
  STEPS: ["NDA", "Financial & Valuation", "LOI", "Contact M&A", "Legal", "Offer & SPA"],
  currentStep: () => 0,
  isCommercialDiscussion: () => false,
  stepDates: () => [null, null, null, null, null, null],
  waitState: () => ({ onYou: false, what: "" }),
}));
vi.mock("@/components/pipeline/pipeline-dialogs", () => ({
  NdaDialog: () => null,
  LoiDialog: () => null,
  ReportViewer: () => null,
  InvestorProfile: () => null,
  SellerProfile: () => null,
}));
vi.mock("@/components/pipeline/advisor-bits", () => ({
  AdvisorNdaDialog: () => null,
  AdvisorProfileDialog: () => null,
}));
vi.mock("@/components/advisor-browse/enquiry-dialogs", () => ({ tf: (s: string) => s }));
vi.mock("@/components/advisor-browse/enquiry-chat", () => ({
  EnquiryCardView: () => null,
  ProposalCardView: () => null,
  EnquiryHeaderActions: () => null,
  enqStatusLabel: () => "New enquiry",
}));
vi.mock("@/hooks/use-marketplace", () => ({ usePersona: () => ({ persona: state.persona }) }));
vi.mock("@/hooks/use-bump", () => ({ useBump: () => 0 }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en" }),
  tr: (s: string) => s,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}));
import { MessagesPage } from "../../src/components/messages/messages-page";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const deal = (n: number, buyer: string, project: string, nda: string) => ({
  id: `0000000${n}-0000-4000-8000-000000000000`,
  ndaApprovedAt: nda,
  hiddenProfileId: "abcd1234",
  parties: {
    buyerOrg: buyer,
    buyerName: "Somchai K.",
    sellerCompany: `Seller ${n}`,
    sellerName: "Owner",
    codeName: project,
  },
  counterparty: { sub: "", logoUrl: null, verified: false },
});
const key = (n: number) => `p:0000000${n}-0000-4000-8000-000000000000`;
const sum = (k: string, unread: number, last: ThreadSummary["last"]): ThreadSummary => ({
  key: k,
  unread,
  last,
  meta: null,
  enq: null,
});
const msg = (body: string, at: string, mine = false) => ({ body, at, mine, from: null });

let root: Root | undefined;
let host: HTMLDivElement;
let qc: QueryClient;
const settle = async () => {
  for (let i = 0; i < 8; i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
};
const refresh = async () => {
  await act(async () => {
    await qc.invalidateQueries({ queryKey: ["messages"] });
  });
  await settle();
};
const mount = async () => {
  qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root?.render(
      <QueryClientProvider client={qc}>
        <MessagesPage />
      </QueryClientProvider>,
    ),
  );
  await settle();
};
const click = async (el: Element | null | undefined) => {
  expect(el).toBeTruthy();
  await act(async () => (el as HTMLElement).click());
  await settle();
};
const rowKeys = (scope: ParentNode = document) =>
  [...scope.querySelectorAll("[data-chat-row]")].map((r) => r.getAttribute("data-chat-row"));
const row = (k: string) => document.querySelector(`[data-chat-row="${k}"]`)!;
const part = (k: string, name: string) => row(k).querySelector(`[data-row-${name}]`)!;
const group = (g: string) => document.querySelector(`[data-chat-group="${g}"]`);
const fab = () => document.querySelector<HTMLButtonElement>("[data-help-button]")!;

beforeEach(() => {
  window.localStorage.clear();
  window.history.replaceState({}, "", "/marketplace/messages");
  state.phone = false;
  state.summaries.mockImplementation(async () => state.sums);
  vi.spyOn(window, "matchMedia").mockImplementation(
    () => ({ matches: state.phone }) as MediaQueryList,
  );
  state.persona = "seller";
  state.rows = [
    deal(1, "PML VENTURES", "Project Monsoon Foundry", "2026-09-01T00:00:00Z"),
    deal(2, "Zeta Holdings", "Project Monsoon Foundry", "2026-09-02T00:00:00Z"),
    deal(3, "Lakeshore Capital", "Project Monsoon Foundry", "2026-09-29T00:00:00Z"),
    deal(4, "บริษัท รวยเกินเรื่อง จำกัด", "Project Monsoon Foundry", "2026-11-27T00:00:00Z"),
    deal(5, "N-VEST VENTURE COMPANY LIMITED", "Project Monsoon Foundry", "2026-12-12T00:00:00Z"),
    deal(6, "Lakeshore Capital", "Project B2B Packaging", "2026-10-13T00:00:00Z"),
  ];
  state.sums = [
    sum(key(6), 0, null),
    sum(key(3), 0, msg("Pipeline chat check", "2026-10-26T10:04:00Z", true)),
    sum(key(2), 1, msg("Any update?", "2026-12-20T08:00:00Z")),
    sum(key(5), 0, null),
    sum(key(4), 0, msg("hi hi", "2026-12-08T15:31:00Z", true)),
    sum(key(1), 2, msg("Could you share the audited accounts?", "2026-12-21T10:42:00Z")),
    sum(HELP, 2, msg("Your verification is approved.", "2026-12-21T10:05:00Z")),
  ];
  state.read.mockImplementation(async ({ data }: { data: { key: string } }) => {
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === data.key ? { ...s, unread: 0 } : s,
    );
    return { ok: true };
  });
  state.load.mockImplementation(async ({ data }: { data: { key: string } }) => {
    const s = (state.sums as ThreadSummary[]).find((x) => x.key === data.key);
    const two = data.key === HELP;
    return {
      messages: s?.last
        ? [
            ...(two
              ? [
                  {
                    id: "m0",
                    senderId: "other",
                    mine: false,
                    body: "We’ve checked your certificate.",
                    files: [],
                    at: "2026-12-21T10:04:00Z",
                  },
                ]
              : []),
            {
              id: "m1",
              senderId: s.last.mine ? "me" : "other",
              mine: s.last.mine,
              body: s.last.body,
              files: [],
              at: s.last.at,
            },
          ]
        : [],
      members: [],
      myRole: "seller",
      meId: "me",
      events: [],
      closed: false,
    };
  });
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  document.body.innerHTML = "";
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("list rules", () => {
  const c = (k: string, unread: number, last: string | null, startAt: string | null = null) => ({
    key: k,
    unread,
    last: last ? { at: last } : null,
    startAt,
  });
  it("groups Unread, Read and No messages yet, latest first, and leaves out empty groups", () => {
    const chats = [
      c("r1", 0, "2026-01-01"),
      c("n1", 0, null, "2026-02-01"),
      c("u1", 1, "2026-03-01"),
      c("r2", 0, "2026-05-01"),
      c("n2", 0, null, "2026-04-01"),
      c("u2", 3, "2026-06-01"),
    ];
    expect(groupChats(chats).map((g) => [g.group, g.chats.map((x) => x.key)])).toEqual([
      ["unread", ["u2", "u1"]],
      ["read", ["r2", "r1"]],
      ["none", ["n2", "n1"]],
    ]);
    expect(groupChats([c("r1", 0, "2026-01-01")]).map((g) => g.group)).toEqual(["read"]);
    expect(groupChats([])).toEqual([]);
    expect(chatGroup(c("x", 0, null))).toBe("none");
  });
  it("keeps the open chat in Unread until another chat is opened", () => {
    const chats = [c("u1", 0, "2026-03-01"), c("r1", 0, "2026-04-01")];
    expect(
      groupChats(chats, { key: "u1", group: "unread" }).map((g) => [
        g.group,
        g.chats.map((x) => x.key),
      ]),
    ).toEqual([
      ["unread", ["u1"]],
      ["read", ["r1"]],
    ]);
    expect(groupChats(chats, { key: "r1", group: "read" })[0]?.chats.map((x) => x.key)).toEqual([
      "r1",
      "u1",
    ]);
    // A first message moves a chat out of No messages yet even while it is open.
    expect(groupChats([c("n1", 0, "2026-03-01")], { key: "n1", group: "none" })[0]?.group).toBe(
      "read",
    );
  });
  it("default selection prefers the most recent read, then no messages, never unread", () => {
    const unread = c("u", 2, "2026-12-24");
    const old = c("old", 0, "2026-01-01");
    const recent = c("recent", 0, "2026-12-01");
    const empty = c("empty", 0, null, "2026-12-23");
    expect(initialChat([unread, old, empty, recent])).toBe(recent);
    expect(initialChat([unread, empty])).toBe(empty);
    expect(initialChat([unread])).toBeNull();
    expect(initialChat([])).toBeNull();
  });
  it("counts as n or 9+ and shows the bubble only for an unread, undismissed reply", () => {
    expect([countText(1), countText(9), countText(10)]).toEqual(["1", "9", "9+"]);
    const last = { at: "2026-12-21T10:05:00Z", mine: false };
    const base = { unread: 2, open: false, last, dismissedAt: null };
    expect(showHelpBubble(base)).toBe(true);
    expect(showHelpBubble({ ...base, open: true })).toBe(false);
    expect(showHelpBubble({ ...base, unread: 0 })).toBe(false);
    expect(showHelpBubble({ ...base, last: null })).toBe(false);
    expect(showHelpBubble({ ...base, dismissedAt: last.at })).toBe(false);
    expect(showHelpBubble({ ...base, dismissedAt: "2026-12-21T09:00:00Z" })).toBe(true);
  });
  it("has the brief's Thai wording", () => {
    expect(TH).toMatchObject({
      "Unread · {n}": "ยังไม่ได้อ่าน · {n}",
      Read: "อ่านแล้ว",
      "No messages yet · {n}": "ยังไม่มีข้อความ · {n}",
      "No messages yet · NDA approved {date}": "ยังไม่มีข้อความ · อนุมัติ NDA เมื่อ {date}",
      "No messages yet": "ยังไม่มีข้อความ",
      "Say hello to {name} to start the conversation.": "ทักทาย {name} เพื่อเริ่มการสนทนา",
      Buyer: "ผู้ซื้อ",
      Seller: "ผู้ขาย",
      Advisor: "ที่ปรึกษา",
      "PitchSnack help": "ฝ่ายช่วยเหลือ PitchSnack",
      "{n} new replies": "ข้อความตอบกลับใหม่ {n} ข้อความ",
      "Open in Messages ›": "เปิดในหน้าข้อความ ›",
      Dismiss: "ปิด",
    });
  });
});

describe("Messages chat list", () => {
  it("waits for thread summaries before choosing a default chat", async () => {
    let resolve!: (s: unknown[]) => void;
    state.summaries.mockImplementation(
      () =>
        new Promise((r) => {
          resolve = r;
        }),
    );
    await mount();
    expect(document.querySelector(".chat-header")).toBeNull();
    expect(state.read).not.toHaveBeenCalled();
    await act(async () => resolve(state.sums));
    await settle();
    expect(row(key(4)).getAttribute("aria-current")).toBe("true");
    expect(state.read).not.toHaveBeenCalledWith({ data: { key: key(1) } });
  });

  it.each(["none", "unread", "empty"])("selects safely with only %s chats", async (kind) => {
    const ids = kind === "none" ? [5, 6] : kind === "unread" ? [1, 2] : [];
    state.rows = (state.rows as { id: string }[]).filter((r) =>
      ids.some((n) => key(n) === `p:${r.id}`),
    );
    state.sums = (state.sums as ThreadSummary[]).filter((s) => ids.some((n) => key(n) === s.key));
    await mount();
    if (kind === "none") {
      expect(row(key(5)).getAttribute("aria-current")).toBe("true");
      expect(state.read).toHaveBeenCalledWith({ data: { key: key(5) } });
    } else {
      expect(document.querySelector(".chat-header")).toBeNull();
      expect(document.querySelector('[data-chat-row][aria-current="true"]')).toBeNull();
      expect(state.read).not.toHaveBeenCalled();
    }
  });

  it("does not mount or mark any chat read on a phone until tapped", async () => {
    state.phone = true;
    await mount();
    expect(document.querySelector(".chat-header")).toBeNull();
    expect(state.read).not.toHaveBeenCalled();
    await click(row(key(1)));
    expect(row(key(1)).getAttribute("aria-current")).toBe("true");
    expect(state.read).toHaveBeenCalledWith({ data: { key: key(1) } });
  });

  it.each([false, true])("a named unread thread opens even on phone=%s", async (phone) => {
    state.phone = phone;
    window.history.replaceState({}, "", `/marketplace/messages?thread=${key(1)}`);
    await mount();
    expect(row(key(1)).getAttribute("aria-current")).toBe("true");
    expect(state.read).toHaveBeenCalledWith({ data: { key: key(1) } });
    expect(state.read).not.toHaveBeenCalledWith({ data: { key: key(4) } });
  });

  it.each(["seller", "buyer"])("header and row share the exact pill on %s", async (persona) => {
    state.persona = persona;
    await mount();
    const header = document.querySelector(".chat-header [data-role-pill]")!;
    const list = row(key(4)).querySelector("[data-role-pill]")!;
    expect(header.getAttribute("data-role-pill")).toBe(persona === "seller" ? "buyer" : "seller");
    expect(header.className).toBe(list.className);
    expect(header.textContent).toBe(list.textContent);
  });

  it("shows the three groups in order, without Help desk, and the open chat doesn't jump", async () => {
    await mount();
    expect(
      [...document.querySelectorAll("[data-chat-group]")].map(
        (g) => g.firstElementChild?.textContent,
      ),
    ).toEqual(["Unread · 2", "Read", "No messages yet · 2"]);
    expect(rowKeys()).toEqual([key(1), key(2), key(4), key(3), key(5), key(6)]);
    expect(document.querySelector(`[data-chat-row="${HELP}"]`)).toBeNull();
    expect(rowKeys().some((k) => k?.startsWith("a:"))).toBe(false);
    // The latest read chat opens; unread chats remain untouched until clicked.
    expect(row(key(4)).getAttribute("aria-current")).toBe("true");
    expect(state.read).not.toHaveBeenCalledWith({ data: { key: key(1) } });
    await click(row(key(1)));
    expect(state.read).toHaveBeenCalledWith({ data: { key: key(1) } });
    await refresh();
    expect(rowKeys(group("unread")!)).toEqual([key(1), key(2)]);
    await click(row(key(3)));
    expect(rowKeys(group("unread")!)).toEqual([key(2)]);
    expect(rowKeys(group("read")!)).toEqual([key(1), key(4), key(3)]);
    expect(group("unread")?.firstElementChild?.textContent).toBe("Unread · 1");
  });

  it("leaves out a group with no chats, and search filters inside the groups", async () => {
    state.sums = (state.sums as ThreadSummary[]).filter((s) => s.last && !s.unread);
    state.rows = (state.rows as { id: string }[]).filter((r) =>
      [key(3), key(4)].includes(`p:${r.id}`),
    );
    await mount();
    expect(
      [...document.querySelectorAll("[data-chat-group]")].map((g) =>
        g.getAttribute("data-chat-group"),
      ),
    ).toEqual(["read"]);
    const input = document.querySelector<HTMLInputElement>(
      'input[aria-label="Search conversations"]',
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
        input,
        "lakeshore",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(rowKeys()).toEqual([key(3)]);
  });

  it("marks an unread row with the orange edge, bold name and preview, orange time and the count", async () => {
    await mount();
    const un = row(key(2));
    expect(un.hasAttribute("data-unread")).toBe(true);
    expect(un.className).toContain("border-[#F2A93B]");
    expect(part(key(2), "name").className).toContain("font-extrabold");
    expect(part(key(2), "preview").className).toContain("font-semibold text-[#1F2937]");
    expect(part(key(2), "time").className).toContain("font-bold text-[#B45309]");
    expect(un.querySelector(".bg-\\[\\#F6A823\\]")?.textContent).toBe("1");
    const read = row(key(4));
    expect(read.hasAttribute("data-unread")).toBe(false);
    expect(read.className).toContain("border-transparent");
    expect(part(key(4), "name").className).toContain("font-medium");
    expect(part(key(4), "preview").className).toContain("text-[#6B7280]");
    expect(part(key(4), "time").className).toContain("text-[#6B7280]");
    expect(read.querySelector(".bg-\\[\\#F6A823\\]")).toBeNull();
  });

  it("shows 9+ on a row with more than nine unread", async () => {
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === key(2) ? { ...s, unread: 12 } : s,
    );
    await mount();
    expect(row(key(2)).querySelector(".bg-\\[\\#F6A823\\]")?.textContent).toBe("9+");
  });

  it.each([
    ["seller", "buyer", "Buyer", "bg-[#EEF2FF] text-[#3730A3]"],
    ["buyer", "seller", "Seller", "bg-[#FEF3DE] text-[#8A4B06]"],
  ])(
    "on the %s tab every row has a %s role pill, no dot and no client text",
    async (persona, role, word, colours) => {
      state.persona = persona;
      await mount();
      const rows = [...document.querySelectorAll("[data-chat-row]")];
      expect(rows).toHaveLength(6);
      for (const r of rows) {
        const pill = r.querySelector("[data-row-role]")!;
        expect(pill.getAttribute("data-row-role")).toBe(role);
        expect(pill.textContent).toBe(word);
        expect(pill.className).toContain(colours);
        expect(pill.className).toContain("uppercase");
        expect(pill.nextElementSibling?.textContent).toMatch(/^Project /);
        expect(r.querySelector(".h-1\\.5.w-1\\.5")).toBeNull();
      }
      expect(document.body.textContent).not.toContain("⇄");
    },
  );

  it("an advisor chat gets the ADVISOR pill", async () => {
    const k = `c:${key(3).slice(2)}:seller`;
    const firm = { id: "f", name: "Advisory firm", sub: "Bangkok" };
    state.sums = [
      ...(state.sums as ThreadSummary[]),
      {
        ...sum(k, 0, null),
        meta: {
          key: k,
          dealId: key(3).slice(2),
          daId: "da",
          clientSide: "seller",
          withSide: "seller",
          firm,
          other: firm.name,
          codeName: "Project Monsoon Foundry",
          ref: "PS-1",
          sellerOrg: "S",
          buyerOrg: "B",
          joinedAt: "2026-12-01T00:00:00Z",
          expiresAt: null,
          closed: false,
        },
      },
    ];
    await mount();
    const pill = row(k).querySelector("[data-row-role]")!;
    expect(pill.getAttribute("data-row-role")).toBe("advisor");
    expect(pill.textContent).toBe("Advisor");
    expect(pill.className).toContain("bg-[#E0F5F2] text-[#0F766E]");
    expect(pill.nextElementSibling?.textContent).toBe("Your advisor · Project Monsoon Foundry");
    await click(row(k));
    const header = document.querySelector('.chat-header [data-role-pill="advisor"]')!;
    expect(header.className).toBe(pill.className);
    expect(header.textContent).toBe(pill.textContent);
  });

  it("a chat with no messages shows its NDA date, and the empty state when opened", async () => {
    await mount();
    expect(row(key(5)).hasAttribute("data-no-messages")).toBe(true);
    expect(part(key(5), "preview").textContent).toBe("No messages yet · NDA approved 12 Dec");
    expect(part(key(5), "preview").className).toContain("italic text-[#9CA3AF]");
    expect(part(key(5), "time").textContent).toBe("12 Dec");
    expect(part(key(5), "time").className).toContain("text-[#9CA3AF]");
    expect(part(key(5), "name").className).toContain("text-[#4B5563]");
    expect(document.body.textContent).not.toContain("NDA approved. Say hello.");
    expect(document.querySelector("[data-chat-empty]")).toBeNull();
    await click(row(key(5)));
    const empty = document.querySelector("[data-chat-empty]")!;
    expect(empty.textContent).toBe(
      "No messages yetSay hello to N-VEST VENTURE COMPANY LIMITED to start the conversation.",
    );
    expect(document.body.textContent).toContain("You approved the NDA");
    expect(document.querySelector("textarea")).not.toBeNull();
    await click(row(key(4)));
    expect(document.querySelector("[data-chat-empty]")).toBeNull();
  });
});

describe("PitchSnack help button", () => {
  it.each(["seller", "buyer", "advisor"])(
    "shows on the %s tab with the unread count",
    async (persona) => {
      state.persona = persona;
      await mount();
      expect(fab().getAttribute("aria-label")).toBe("PitchSnack help, 2 unread");
      expect(fab().getAttribute("aria-expanded")).toBe("false");
      expect(fab().querySelector(".help-fab-count")?.textContent).toBe("2");
      expect(fab().querySelector(".help-fab-label")?.textContent).toBe("PitchSnack help");
      expect(fab().querySelector("svg")).not.toBeNull();
    },
  );

  it("shows 9+ and no count when everything is read", async () => {
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === HELP ? { ...s, unread: 14 } : s,
    );
    await mount();
    expect(fab().querySelector(".help-fab-count")?.textContent).toBe("9+");
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === HELP ? { ...s, unread: 0 } : s,
    );
    await refresh();
    expect(fab().querySelector(".help-fab-count")).toBeNull();
    expect(fab().getAttribute("aria-label")).toBe("PitchSnack help");
    expect(document.querySelector("[data-help-bubble]")).toBeNull();
  });

  it("the preview bubble shows the latest reply; × hides it until a newer reply arrives", async () => {
    await mount();
    const bubble = document.querySelector("[data-help-bubble]")!;
    expect(bubble.querySelector("b")?.textContent).toBe("PitchSnack help");
    expect(bubble.querySelector("span")?.textContent).toBe("Your verification is approved.");
    expect(bubble.querySelector("small")?.textContent).toMatch(/ · 2 new replies$/);
    await click(bubble.querySelector('button[aria-label="Dismiss"]'));
    expect(document.querySelector("[data-help-bubble]")).toBeNull();
    expect(document.querySelector("[data-help-popup]")).toBeNull();
    expect(fab().querySelector(".help-fab-count")?.textContent).toBe("2");
    expect(window.localStorage.getItem(helpDismissKey(HELP))).toBe("2026-12-21T10:05:00Z");
    await refresh();
    expect(document.querySelector("[data-help-bubble]")).toBeNull();
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === HELP
        ? { ...s, unread: 3, last: msg("One more thing.", "2026-12-21T11:00:00Z") }
        : s,
    );
    await refresh();
    expect(document.querySelector("[data-help-bubble] span")?.textContent).toBe("One more thing.");
    expect(document.querySelector("[data-help-bubble] small")?.textContent).toMatch(
      / · 3 new replies$/,
    );
  });

  it("one unread reply has no count text in the bubble, and a click on it opens the pop-up", async () => {
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === HELP ? { ...s, unread: 1 } : s,
    );
    await mount();
    expect(document.querySelector("[data-help-bubble] small")?.textContent).not.toContain(
      "new replies",
    );
    await click(document.querySelector("[data-help-bubble] .help-tip-open"));
    expect(document.querySelector("[data-help-popup]")).not.toBeNull();
    expect(document.querySelector("[data-help-bubble]")).toBeNull();
  });

  it("opens the shared chat with the New divider, marks the replies read, and closes three ways", async () => {
    await mount();
    await click(fab());
    const pop = document.querySelector("[data-help-popup]")!;
    expect(pop.getAttribute("role")).toBe("dialog");
    expect(pop.querySelector(".help-pop-head b")?.textContent).toBe("PitchSnack help");
    expect(pop.querySelector(".help-pop-head")?.textContent).not.toContain("reply within");
    expect(pop.querySelector(".chat-header")).toBeNull();
    expect(state.load).toHaveBeenCalledWith({ data: { key: HELP } });
    expect(state.read).toHaveBeenCalledWith({ data: { key: HELP } });
    const scroll = pop.querySelector(".chat-scroll")!;
    const divider = scroll.querySelector("[data-chat-new]")!;
    expect(divider.textContent).toBe("New");
    // Two unread replies: the divider sits above the first of them.
    expect(
      divider.compareDocumentPosition(
        [...scroll.querySelectorAll("div")].find(
          (d) => d.textContent === "We’ve checked your certificate.",
        )!,
      ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(pop.querySelector("textarea")).not.toBeNull();
    expect(pop.querySelector(".help-pop-foot")?.textContent).toBe("Open in Messages ›");
    expect(fab().getAttribute("aria-expanded")).toBe("true");
    expect(fab().querySelector(".help-fab-count")).toBeNull();
    expect(document.querySelector("[data-help-bubble]")).toBeNull();
    // The deal chat that was open stays as it was.
    expect(row(key(4)).getAttribute("aria-current")).toBe("true");
    expect(document.querySelector(".chat-header")?.textContent).toContain(
      "บริษัท รวยเกินเรื่อง จำกัด",
    );

    await click(pop.querySelector('button[aria-label="Close"]'));
    expect(document.querySelector("[data-help-popup]")).toBeNull();
    await refresh();
    expect(fab().querySelector(".help-fab-count")).toBeNull();
    expect(fab().getAttribute("aria-label")).toBe("PitchSnack help");
    expect(document.querySelector("[data-help-bubble]")).toBeNull();

    await click(fab());
    expect(document.querySelector("[data-help-popup]")).not.toBeNull();
    expect(document.querySelector("[data-help-popup] [data-chat-new]")).toBeNull();
    await click(fab());
    expect(document.querySelector("[data-help-popup]")).toBeNull();

    await click(fab());
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    });
    expect(document.querySelector("[data-help-popup]")).toBeNull();
    expect(row(key(4)).getAttribute("aria-current")).toBe("true");
  });

  it("Open in Messages › shows Help desk in the main chat area and closes the pop-up", async () => {
    await mount();
    await click(fab());
    await click(document.querySelector("[data-help-popup] .help-pop-foot button"));
    expect(document.querySelector("[data-help-popup]")).toBeNull();
    expect(document.querySelector(".chat-header")?.textContent).toContain("Help desk");
    expect(document.querySelector('[data-chat-row][aria-current="true"]')).toBeNull();
    expect(document.querySelector(`[data-chat-row="${HELP}"]`)).toBeNull();
  });
});
