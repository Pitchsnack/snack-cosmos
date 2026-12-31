// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ThreadSummary } from "../../src/lib/messages.functions";
import {
  ARCHIVE_REASON_TEXT,
  OTHER_CLIENTS,
  autoArchiveReason,
  clientGroups,
  clientLine,
  messagesGroupKey,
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
  archive: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/messages.functions", () => ({
  threadSummaries: () => state.summaries(),
  threadMessages: state.load,
  markThreadRead: state.read,
  sendMessage: vi.fn(),
  setThreadArchived: (x: unknown) => state.archive(x),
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

type Own = { id: string; name: string; ref: string };
const deal = (n: number, buyer: string, project: string, nda: string, own?: Own) => ({
  ...(own ? { ownClient: { id: own.id, ref: own.ref }, ownCompanyName: own.name } : {}),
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
/** The chat list and the chat header: the two places the code name must not appear. */
const listAndHeader = () =>
  [...document.querySelectorAll("[data-chat-row], .chat-header")]
    .map((e) => e.textContent)
    .join(" | ");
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
  state.archive.mockImplementation(
    async ({ data }: { data: { key: string; archived: boolean } }) => {
      state.sums = (state.sums as ThreadSummary[]).map((s) =>
        s.key === data.key
          ? {
              ...s,
              unread: data.archived ? 0 : s.unread,
              archived: data.archived ? { reason: "user", at: "2026-12-24T00:00:00Z" } : null,
            }
          : s,
      );
      return { ok: true };
    },
  );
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
        // One company or profile: nothing follows the pill, and the code name is gone.
        expect(pill.nextElementSibling).toBeNull();
        expect(r.querySelector(".h-1\\.5.w-1\\.5")).toBeNull();
      }
      expect(document.body.textContent).not.toContain("⇄");
      expect(listAndHeader()).not.toContain("Project Monsoon Foundry");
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

/* ---- Real names, Group by client and Archive ---- */

const PTICH: Own = { id: "s1", name: "PtichSnack", ref: "PS-1004" };
const PACK: Own = { id: "s2", name: "Thai Packaging Manufacturer", ref: "PS-1005" };
const FOODS: Own = { id: "s3", name: "Siam Foods", ref: "PS-1006" };
const INV_A: Own = { id: "i1", name: "Investor A", ref: "INV-1048" };
const INV_B: Own = { id: "i2", name: "Investor B", ref: "INV-1052" };
/** Control: deals 1–4 for one client, 5 and 6 for two clients with one chat each. */
const severalClients = (a: Own, b: Own, c: Own) => {
  const own = [a, a, a, a, b, c];
  state.rows = (state.rows as Record<string, unknown>[]).map((r, i) => ({
    ...r,
    ownClient: { id: own[i]!.id, ref: own[i]!.ref },
    ownCompanyName: own[i]!.name,
  }));
};
const oneClient = (c: Own) => {
  state.rows = (state.rows as Record<string, unknown>[]).map((r) => ({
    ...r,
    ownClient: { id: c.id, ref: c.ref },
    ownCompanyName: c.name,
  }));
};
const text = (el: Element | null | undefined) =>
  (el?.textContent ?? "").replace(/\s+/g, " ").trim();
const rowClient = (k: string) => row(k).querySelector("[data-row-client]");
const headClient = () => document.querySelector(".chat-header [data-head-client]");
const groupBy = () => document.querySelector("[data-group-by]");
const pressed = () =>
  [...(groupBy()?.querySelectorAll("button") ?? [])]
    .filter((b) => b.getAttribute("aria-pressed") === "true")
    .map((b) => b.textContent);
const archivedButton = () => document.querySelector<HTMLButtonElement>("[data-archived-toggle]")!;
const section = (id: string) => document.querySelector(`[data-client-group="${id}"]`)!;
const sections = () =>
  [...document.querySelectorAll("[data-client-group]")].map((s) =>
    s.getAttribute("data-client-group"),
  );
const header = (id: string) =>
  section(id).querySelector<HTMLButtonElement>("button[aria-expanded]")!;
const openMenu = async (k: string) => {
  const b = document.querySelector<HTMLButtonElement>(`[data-chat-menu="${k}"]`);
  expect(b).toBeTruthy();
  await act(async () => {
    b!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, ctrlKey: false }));
  });
  await settle();
  return document.querySelector<HTMLElement>("[data-chat-archive]");
};
const archive = async (k: string, want: "archive" | "unarchive" = "archive") => {
  const item = await openMenu(k);
  expect(item?.getAttribute("data-chat-archive")).toBe(want);
  expect(item?.textContent).toBe(want === "archive" ? "Archive" : "Unarchive");
  await click(item);
  await refresh();
};

describe("real names, client grouping and archive rules", () => {
  it("picks what follows the role pill per account and tab", () => {
    const line = (several: boolean, side: "seller" | "buyer", underClientHeader = false) =>
      clientLine({ several, side, underClientHeader });
    expect(line(true, "seller")).toBe("for");
    expect(line(true, "buyer")).toBe("for");
    expect(line(true, "seller", true)).toBeNull();
    expect(line(true, "buyer", true)).toBeNull();
    expect(line(false, "seller")).toBeNull();
    expect(line(false, "buyer")).toBe("ref");
  });

  it("groups by client: unread clients first, then the latest message; one-chat clients under Other", () => {
    const c = (key: string, client: Own | null, unread: number, at: string | null) => ({
      key,
      unread,
      last: at ? { at } : null,
      startAt: "2026-01-01T00:00:00Z",
      client,
    });
    const out = clientGroups([
      c("a1", PTICH, 0, "2026-12-20T00:00:00Z"),
      c("a2", PTICH, 0, null),
      c("b1", PACK, 0, "2026-12-01T00:00:00Z"),
      c("b2", PACK, 3, "2026-12-02T00:00:00Z"),
      c("b3", PACK, 0, "2026-12-05T00:00:00Z"),
      c("c1", FOODS, 1, "2026-12-03T00:00:00Z"),
      c("d1", INV_A, 0, "2026-12-04T00:00:00Z"),
      c("e1", null, 0, "2026-12-06T00:00:00Z"),
    ]);
    // Packaging has unread, so it leads although PtichSnack's last message is newer.
    expect(out.groups.map((g) => [g.client.name, g.unread, g.chats.map((x) => x.key)])).toEqual([
      ["Thai Packaging Manufacturer", 3, ["b2", "b3", "b1"]],
      ["PtichSnack", 0, ["a1", "a2"]],
    ]);
    expect(out.other).toMatchObject({ clients: 2, unread: 1 });
    expect(out.other?.chats.map((x) => x.key)).toEqual(["c1", "d1"]);
    expect(out.loose.map((x) => x.key)).toEqual(["e1"]);
    expect(clientGroups([c("a1", PTICH, 0, null), c("a2", PTICH, 0, null)]).other).toBeNull();
  });

  it("decides the automatic archive reason", () => {
    const now = Date.parse("2026-12-24T00:00:00Z");
    const live = { ended: false, endedAt: null, withdrawn: false, paidAt: null };
    const r = (x: Partial<Parameters<typeof autoArchiveReason>[0]>) =>
      autoArchiveReason({
        unread: 0,
        lastAt: "2026-12-20T00:00:00Z",
        startAt: "2026-06-01T00:00:00Z",
        deal: live,
        now,
        ...x,
      });
    expect(r({})).toBeNull();
    expect(r({ deal: { ...live, ended: true, withdrawn: true } })).toBe("deal_withdrawn");
    expect(r({ deal: { ...live, ended: true } })).toBe("deal_ended");
    expect(r({ deal: { ...live, paidAt: "2026-12-21T00:00:00Z" } })).toBe("deal_paid");
    // A message after payment keeps the chat until it has been quiet for 90 days.
    expect(r({ deal: { ...live, paidAt: "2026-12-19T00:00:00Z" } })).toBeNull();
    expect(
      r({ deal: { ...live, paidAt: "2026-01-01T00:00:00Z" }, lastAt: "2026-09-24T00:00:00Z" }),
    ).toBe("inactive_90d");
    expect(r({ lastAt: "2026-09-25T00:00:01Z" })).toBeNull();
    expect(r({ lastAt: "2026-09-25T00:00:00Z" })).toBe("inactive_90d");
    // No messages: the 90 days count from the NDA date.
    expect(r({ lastAt: null, startAt: "2026-09-25T00:00:00Z" })).toBe("inactive_90d");
    expect(r({ lastAt: null, startAt: "2026-12-01T00:00:00Z" })).toBeNull();
    expect(r({ lastAt: null, startAt: null, deal: null })).toBeNull();
    expect(r({ unread: 1, deal: { ...live, ended: true, withdrawn: true } })).toBeNull();
    expect(
      r({ deal: { ...live, paidAt: "2026-12-21T00:00:00Z" }, skipped: ["deal_paid"] }),
    ).toBeNull();
  });

  it("has the brief's Thai wording", () => {
    expect(TH).toMatchObject({
      "Group by": "จัดกลุ่มตาม",
      Status: "สถานะ",
      Client: "ลูกค้า",
      "for {client}": "สำหรับ {client}",
      "{n} chats": "{n} แชท",
      "1 chat": "1 แชท",
      Other: "อื่น ๆ",
      "{n} clients · 1 chat each": "ลูกค้า {n} ราย · รายละ 1 แชท",
      "Archived · {n}": "เก็บถาวร · {n}",
      Archive: "เก็บถาวร",
      Unarchive: "นำกลับมา",
      "No archived chats.": "ไม่มีแชทที่เก็บถาวร",
      [ARCHIVE_REASON_TEXT.user]: "คุณเก็บถาวรไว้",
      [ARCHIVE_REASON_TEXT.deal_withdrawn]: "เก็บถาวรอัตโนมัติ · ดีลถูกถอน",
      [ARCHIVE_REASON_TEXT.deal_ended]: "เก็บถาวรอัตโนมัติ · ดีลสิ้นสุด",
      [ARCHIVE_REASON_TEXT.deal_paid]: "เก็บถาวรอัตโนมัติ · ชำระเงินแล้ว",
      [ARCHIVE_REASON_TEXT.inactive_90d]: "เก็บถาวรอัตโนมัติ · ไม่มีข้อความ 90 วัน",
    });
    expect(Object.values(ARCHIVE_REASON_TEXT)).toEqual([
      "Archived by you",
      "Auto-archived · deal withdrawn",
      "Auto-archived · deal ended",
      "Auto-archived · deal paid",
      "Auto-archived · no messages for 90 days",
    ]);
  });
});

describe("real names instead of code names", () => {
  it("one company on the Seller tab: just the pill on the row and the contact in the header, no switch", async () => {
    oneClient(PTICH);
    await mount();
    expect(groupBy()).toBeNull();
    for (const k of rowKeys()) expect(rowClient(k!)).toBeNull();
    expect(headClient()).toBeNull();
    expect(listAndHeader()).not.toContain("Project Monsoon Foundry");
    expect(listAndHeader()).not.toContain("PS-1004");
  });

  it("one profile on the Buyer tab: the INV reference as a tag on the row and in the header", async () => {
    state.persona = "buyer";
    oneClient(INV_A);
    await mount();
    expect(groupBy()).toBeNull();
    for (const k of rowKeys()) {
      expect(text(rowClient(k!))).toBe("INV-1048");
      expect(rowClient(k!)?.querySelector("[data-ref-tag]")?.className).toContain("bg-[#E9ECF2]");
    }
    expect(text(headClient())).toBe("INV-1048");
    expect(listAndHeader()).not.toContain("Investor A");
    expect(listAndHeader()).not.toContain("Project Monsoon Foundry");
  });

  it.each([
    [
      "seller",
      PTICH,
      PACK,
      FOODS,
      "for PtichSnack PS-1004",
      "for Thai Packaging Manufacturer PS-1005",
    ],
    ["buyer", INV_A, INV_B, FOODS, "for Investor A INV-1048", "for Investor B INV-1052"],
  ] as const)(
    "several clients on the %s tab, Group by Status: for {client} {ref} on the row and in the header",
    async (persona, a, b, c, first, second) => {
      state.persona = persona;
      severalClients(a, b, c);
      await mount();
      expect(pressed()).toEqual(["Status"]);
      expect(text(rowClient(key(1)))).toBe(first);
      expect(text(rowClient(key(5)))).toBe(second);
      expect(rowClient(key(1))?.querySelector("b")?.className).toContain("text-[#374151]");
      expect(rowClient(key(1))?.querySelector("[data-ref-tag]")?.textContent).toBe(a.ref);
      // The open chat is deal 4, the latest read one.
      expect(text(document.querySelector(".chat-header"))).toContain(`· ${first}`);
      expect(listAndHeader()).not.toContain("Project Monsoon Foundry");
    },
  );
});

describe("Group by client", () => {
  beforeEach(() => severalClients(PTICH, PACK, FOODS));

  it("is offered only with two or more clients, and Status is the default", async () => {
    await mount();
    expect(text(document.querySelector("[data-list-bar]"))).toContain("Group by");
    expect([...groupBy()!.querySelectorAll("button")].map((b) => b.textContent)).toEqual([
      "Status",
      "Client",
    ]);
    expect(pressed()).toEqual(["Status"]);
    expect(group("unread")).toBeTruthy();
    expect(sections()).toEqual([]);
  });

  it("shows a closed header per client with 2+ chats, then Other, with reference, count and unread", async () => {
    await mount();
    await click(groupBy()!.querySelectorAll("button")[1]);
    expect(pressed()).toEqual(["Client"]);
    expect(group("unread")).toBeNull();
    expect(sections()).toEqual(["s1", OTHER_CLIENTS]);
    expect(rowKeys()).toEqual([]);
    for (const id of sections()) expect(header(id!).getAttribute("aria-expanded")).toBe("false");
    // Deals 1 (2 unread) and 2 (1 unread) are PtichSnack's; the open chat (4) counts nothing.
    expect(text(header("s1"))).toBe("▸PtichSnackPS-10044 chats3");
    expect(header("s1").className).toContain("bg-[#F8FAFC]");
    expect(text(header(OTHER_CLIENTS))).toBe("▸Other2 clients · 1 chat each");
  });

  it("opens several headers; chats are indented, unread first, with just the pill; Other rows name the client", async () => {
    await mount();
    await click(groupBy()!.querySelectorAll("button")[1]);
    await click(header("s1"));
    await click(header(OTHER_CLIENTS));
    expect(header("s1").getAttribute("aria-expanded")).toBe("true");
    expect(text(header("s1"))).toContain("▾");
    const body = section("s1").querySelector("[data-client-chats]")!;
    expect(body.className).toContain("ml-[22px]");
    expect(body.className).toContain("border-l-2");
    // Unread (latest first), then read, then no messages yet.
    expect(rowKeys(body)).toEqual([key(1), key(2), key(4), key(3)]);
    for (const k of rowKeys(body)) {
      expect(rowClient(k!)).toBeNull();
      expect(row(k!).querySelector("[data-row-role]")).toBeTruthy();
    }
    expect(rowKeys(section(OTHER_CLIENTS))).toEqual([key(5), key(6)]);
    expect(text(rowClient(key(5)))).toBe("for Thai Packaging Manufacturer PS-1005");
    expect(text(rowClient(key(6)))).toBe("for Siam Foods PS-1006");
    await click(header("s1"));
    expect(section("s1").querySelector("[data-client-chats]")).toBeNull();
    expect(header(OTHER_CLIENTS).getAttribute("aria-expanded")).toBe("true");
  });

  it("puts a client with unread chats before one with a newer message", async () => {
    // Deals 5 and 6 share a client that only has unread; PtichSnack keeps read chats 3 and 4.
    const own = [PTICH, PTICH, PTICH, PTICH, PACK, PACK];
    state.rows = (state.rows as Record<string, unknown>[]).map((r, i) => ({
      ...r,
      ownClient: { id: own[i]!.id, ref: own[i]!.ref },
      ownCompanyName: own[i]!.name,
    }));
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === key(1) || s.key === key(2)
        ? { ...s, unread: 0 }
        : s.key === key(5)
          ? { ...s, unread: 1, last: msg("Hello", "2026-11-01T00:00:00Z") }
          : s,
    );
    await mount();
    await click(groupBy()!.querySelectorAll("button")[1]);
    expect(sections()).toEqual(["s2", "s1"]);
  });

  it("remembers the choice per user and tab", async () => {
    await mount();
    await click(groupBy()!.querySelectorAll("button")[1]);
    const mine = messagesGroupKey(HELP.slice(2), "seller");
    expect(window.localStorage.getItem(mine)).toBe("client");
    await act(async () => root?.unmount());
    host.remove();
    await mount();
    expect(pressed()).toEqual(["Client"]);
    // Every header starts closed again on a new visit.
    expect(rowKeys()).toEqual([]);
    expect(messagesGroupKey("someone-else", "seller")).not.toBe(mine);
    expect(messagesGroupKey(HELP.slice(2), "buyer")).not.toBe(mine);
  });
});

describe("Archive", () => {
  it("every chat row has a ⋮ menu with Archive; Help desk is not a row", async () => {
    await mount();
    const menus = [...document.querySelectorAll("[data-chat-menu]")];
    expect(menus.map((m) => m.getAttribute("data-chat-menu")).sort()).toEqual(
      [1, 2, 3, 4, 5, 6].map(key).sort(),
    );
    expect(document.querySelector(`[data-chat-menu="${HELP}"]`)).toBeNull();
    // Hidden until hover or focus where there is a mouse; always there on touch.
    expect(menus[0]!.className).toContain("[@media(hover:hover)]:opacity-0");
    expect(menus[0]!.className).toContain("group-hover/row:opacity-100");
    expect(menus[0]!.className).toContain("focus-visible:opacity-100");
  });

  it("archiving takes the chat out of the list at once and into Archived · 1", async () => {
    await mount();
    expect(archivedButton().textContent).toBe("Archived");
    await archive(key(3));
    expect(state.archive).toHaveBeenCalledWith({ data: { key: key(3), archived: true } });
    expect(rowKeys()).not.toContain(key(3));
    expect(archivedButton().textContent).toBe("Archived · 1");
    expect(archivedButton().getAttribute("aria-pressed")).toBe("false");
  });

  it("the Archived view shows only archived chats with the tag and reason, and Unarchive puts one back", async () => {
    severalClients(PTICH, PACK, FOODS);
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === key(6)
        ? { ...s, archived: { reason: "deal_withdrawn", at: "2026-12-01T00:00:00Z" } }
        : s.key === key(5)
          ? { ...s, archived: { reason: "inactive_90d", at: "2026-12-02T00:00:00Z" } }
          : s,
    );
    await mount();
    await archive(key(3));
    await click(archivedButton());
    expect(archivedButton().getAttribute("aria-pressed")).toBe("true");
    expect(archivedButton().className).toContain("bg-[#1E2A4A]");
    // Group by greys out with neither choice selected.
    expect(pressed()).toEqual([]);
    expect(groupBy()!.className).toContain("opacity-50");
    const view = document.querySelector("[data-archived-view]")!;
    expect(text(view.firstElementChild)).toBe("Archived · 3");
    expect(group("unread")).toBeNull();
    // Latest message first; chats with no messages go by their NDA date.
    expect(rowKeys(view)).toEqual([key(5), key(3), key(6)]);
    const why = (k: string) => text(row(k).querySelector("[data-archived-why]"));
    expect(why(key(3))).toBe("Archived by you");
    expect(why(key(6))).toBe("Auto-archived · deal withdrawn");
    expect(why(key(5))).toBe("Auto-archived · no messages for 90 days");
    const tag = row(key(3)).querySelector("[data-archived-tag]")!;
    expect(tag.textContent).toBe("Archived");
    expect(tag.className).toContain("bg-[#F1F2F5]");
    expect(part(key(3), "name").className).toContain("text-[#6B7280]");
    expect(text(rowClient(key(3)))).toBe("for PtichSnack PS-1004");

    await archive(key(3), "unarchive");
    expect(state.archive).toHaveBeenLastCalledWith({ data: { key: key(3), archived: false } });
    expect(rowKeys(view)).toEqual([key(5), key(6)]);
    // Back: Status returns to the groups, with the chat in Read again.
    await click(groupBy()!.querySelectorAll("button")[0]);
    expect(document.querySelector("[data-archived-view]")).toBeNull();
    expect(pressed()).toEqual(["Status"]);
    expect(rowKeys(group("read")!)).toContain(key(3));
    // Back the other way: a second click on Archived.
    await click(archivedButton());
    await click(archivedButton());
    expect(document.querySelector("[data-archived-view]")).toBeNull();
  });

  it("says No archived chats. when there are none", async () => {
    await mount();
    await click(archivedButton());
    expect(text(document.querySelector("[data-archived-view]"))).toBe(
      "Archived · 0No archived chats.",
    );
    expect(rowKeys()).toEqual([]);
  });

  it("archived chats aren't in Client view", async () => {
    severalClients(PTICH, PACK, FOODS);
    await mount();
    await archive(key(5));
    await click(groupBy()!.querySelectorAll("button")[1]);
    // Packaging's only chat is archived, so Other is down to one client.
    expect(text(header(OTHER_CLIENTS))).toBe("▸Other1 client · 1 chat each");
    await click(header(OTHER_CLIENTS));
    expect(rowKeys()).toEqual([key(6)]);
  });

  it("a new message from the other party brings an archived chat back to Unread", async () => {
    await mount();
    await archive(key(3));
    expect(rowKeys()).not.toContain(key(3));
    // The database removed the archive row when the message arrived.
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === key(3)
        ? {
            ...s,
            archived: null,
            unread: 1,
            last: msg("Are you still interested?", "2026-12-24T09:00:00Z"),
          }
        : s,
    );
    await refresh();
    expect(rowKeys(group("unread")!)[0]).toBe(key(3));
    expect(row(key(3)).getAttribute("data-unread")).toBe("true");
    expect(row(key(3)).querySelector("[data-archived-tag]")).toBeNull();
    expect(archivedButton().textContent).toBe("Archived");
  });

  it("search also finds archived chats, shown with the Archived tag", async () => {
    await mount();
    await archive(key(5));
    const input = document.querySelector<HTMLInputElement>(
      'input[aria-label="Search conversations"]',
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
        input,
        "n-vest",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await settle();
    expect(rowKeys()).toEqual([key(5)]);
    expect(row(key(5)).querySelector("[data-archived-tag]")?.textContent).toBe("Archived");
  });

  it("never opens an archived chat by itself on load", async () => {
    state.sums = (state.sums as ThreadSummary[]).map((s) =>
      s.key === key(4) ? { ...s, archived: { reason: "user", at: "2026-12-10T00:00:00Z" } } : s,
    );
    await mount();
    expect(row(key(3)).getAttribute("aria-current")).toBe("true");
  });
});
vi.mock("@/lib/eligibility-review.functions", async () => (await import("../eligibility/functions-mock")).default);
