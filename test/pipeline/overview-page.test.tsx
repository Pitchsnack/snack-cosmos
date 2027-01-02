// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PipelineRow } from "../../src/lib/pipeline.functions";
import type { ThreadSummary } from "../../src/lib/messages.functions";
import type { SellerInvitation } from "../../src/lib/invitations.functions";
import { NOW, ago, deal, invitation } from "./overview-fixtures";

const state = vi.hoisted(() => ({
  lang: "en" as "en" | "th",
  seller: true,
  deals: [] as unknown[],
  invites: [] as unknown[],
  threads: [] as unknown[],
  interest: { clients: [] as { id: string; name: string }[], by: {} as Record<string, unknown> },
  removed: [] as string[],
  saves: [] as { keys: string[]; removed: boolean }[],
  nav: [] as unknown[],
  workspace: "Control" as string | null,
  roles: [] as string[],
  loads: [] as string[],
}));

vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.lang }),
  tr: (s: string) => s,
}));
vi.mock("@/hooks/use-session-context", () => ({
  useSessionContext: () => ({
    data: { activeWorkspace: { tenantName: state.workspace }, roles: state.roles },
  }),
}));
vi.mock("@/hooks/use-pipeline-workspace", () => ({
  usePipelineWorkspace: () => ({
    seller: state.seller,
    persona: state.seller ? "seller" : "buyer",
    userId: "me",
    deals: { data: state.deals, isSuccess: true },
    invites: { data: state.invites, isSuccess: true },
  }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/messages.functions", () => ({
  threadSummaries: async () => {
    state.loads.push("threads");
    return state.threads;
  },
}));
vi.mock("@/lib/pipeline-overview.functions", () => ({
  getOverviewInterest: async () => {
    state.loads.push("interest");
    return state.interest;
  },
  listAlertRemovals: async () => {
    state.loads.push("removals");
    return [...state.removed];
  },
  setAlertRemovals: async ({ data }: { data: { keys: string[]; removed: boolean } }) => {
    state.saves.push({ keys: data.keys, removed: data.removed });
    state.removed = data.removed
      ? [...new Set([...state.removed, ...data.keys])]
      : state.removed.filter((k) => !data.keys.includes(k));
    return { ok: true };
  },
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    search,
    children,
    className,
    onClick,
  }: {
    to: string;
    search?: Record<string, unknown>;
    children: React.ReactNode;
    className?: string;
    onClick?: (e: unknown) => void;
  }) => (
    <a
      href={to}
      data-search={JSON.stringify(search ?? {})}
      className={className}
      onClick={(e) => {
        e.preventDefault();
        state.nav.push({ to, ...(search ? { search } : {}) });
        onClick?.(e);
      }}
    >
      {children}
    </a>
  ),
  useNavigate: () => async (o: unknown) => {
    state.nav.push(o);
  },
}));
vi.mock("@/components/messages/messages-page", () => ({
  LockedThreadChat: ({
    summary,
    unread,
    onClose,
  }: {
    summary: ThreadSummary;
    unread: number;
    onClose: () => void;
  }) => (
    <div data-locked-thread={summary.key} data-unread={unread}>
      <button onClick={onClose}>Close chat</button>
    </div>
  ),
  LockedDealChat: ({ p, unread }: { p: PipelineRow; unread?: number }) => (
    <div data-locked-chat={p.id} data-unread={unread} />
  ),
}));

import { PipelineOverviewPage } from "../../src/components/pipeline/overview-page";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const css = readFileSync("src/styles/pipeline-overview.css", "utf8");
const stat = {
  views: 0,
  prev: 0,
  connected: 0,
  fresh: 0,
  back: 0,
  seconds: 0,
  timed: 0,
  groups: {},
  surfaces: {},
  countries: {},
};
let root: Root | undefined;
let host: HTMLDivElement;
const settle = async () => {
  for (let i = 0; i < 6; i++)
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
};
async function mount() {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () =>
    root?.render(
      <QueryClientProvider client={qc}>
        <PipelineOverviewPage />
      </QueryClientProvider>,
    ),
  );
  await settle();
}
const click = async (el: Element | null | undefined) => {
  if (!el) throw new Error("Nothing to click");
  await act(async () => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  await settle();
};
const key = async (el: Element | null | undefined, k: string) => {
  if (!el) throw new Error("Nothing to press");
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  });
  await settle();
};
const panel = (name: string) => host.querySelector(`[data-ov-panel="${name}"]`)!;
const chip = (label: string) =>
  [...panel("pending").querySelectorAll(".ov-chip")].find((b) =>
    b.textContent?.startsWith(label),
  ) as HTMLButtonElement;
const rows = () =>
  [...panel("pending").querySelectorAll("[data-pending-row]")].map((r) =>
    r.getAttribute("data-pending-row"),
  );
const dialog = (name: string) => document.querySelector(`[data-ov-dialog="${name}"]`);

const beta = { ownCompanyName: "Beta Packaging", ownClient: { id: "beta", ref: "PS-1002" } };
function several() {
  state.deals = [
    deal("aged", { updatedAt: ago(20) }),
    deal("fresh"),
    deal("loi", { ...beta, loiFrom: "buyer", loiSentAt: ago(2), loiAmount: 25_000_000 }),
    ...Array.from({ length: 7 }, (_, n) => deal(`b${n}`, beta)),
  ];
  state.invites = [
    invitation("n1"),
    invitation("n2", { clientId: "beta", companyName: "Beta Packaging" }),
  ] as SellerInvitation[];
  state.threads = [
    {
      key: "p:fresh",
      unread: 2,
      last: { at: ago(0), body: "hi", mine: false, from: null },
      meta: null,
    },
    {
      key: "p:b0",
      unread: 5,
      last: { at: ago(0), body: "hi", mine: false, from: null },
      meta: null,
    },
    { key: "p:b1", unread: 0, last: null, meta: null },
  ];
  state.interest = {
    clients: [
      { id: "alpha", name: "Alpha Foods" },
      { id: "beta", name: "Beta Packaging" },
    ],
    by: {},
  };
}
function one() {
  state.deals = [deal("a1", { updatedAt: ago(15) }), deal("a2")];
  state.invites = [];
  state.threads = [
    {
      key: "p:a2",
      unread: 1,
      last: { at: ago(0), body: "hi", mine: false, from: null },
      meta: null,
    },
  ];
  state.interest = { clients: [{ id: "alpha", name: "Alpha Foods" }], by: {} };
}
beforeEach(() => {
  // The fixtures count days from a fixed day, so the page reads the same clock.
  vi.spyOn(Date, "now").mockReturnValue(NOW);
  Object.assign(state, {
    lang: "en",
    seller: true,
    removed: [],
    saves: [],
    nav: [],
    workspace: "Control",
    roles: [],
    loads: [],
  });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await act(async () => root?.unmount());
  host.remove();
  document.body.innerHTML = "";
});

describe("Overview with several clients", () => {
  beforeEach(several);
  it("opens without invalidating its own queries and loads each local request once", async () => {
    const invalidations = vi.spyOn(QueryClient.prototype, "invalidateQueries");
    await mount();
    expect(invalidations).not.toHaveBeenCalled();
    expect(state.loads.sort()).toEqual(["interest", "removals", "threads"]);
    await act(async () => {
      window.dispatchEvent(new Event("blur"));
      window.dispatchEvent(new Event("focus"));
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(invalidations).toHaveBeenCalledTimes(5);
  });
  it("names the workspace, its clients and the open deals, and has the five panels in order", async () => {
    await mount();
    expect(host.querySelector(".ov-head p")?.textContent).toBe(
      "Control · 2 clients · 10 open deals",
    );
    expect(
      [...host.querySelectorAll("[data-ov-panel]")].map((p) => p.getAttribute("data-ov-panel")),
    ).toEqual(["interest", "pending", "pipeline", "messages", "clients"]);
  });
  it("starts with Control when a Control account has no active workspace, as the switcher shows", async () => {
    state.workspace = null;
    state.roles = ["CONTROL"];
    await mount();
    expect(host.querySelector(".ov-head p")?.textContent).toBe(
      "Control · 2 clients · 10 open deals",
    );
  });
  it("the header counts the clients By client draws from, not the clients with deals", async () => {
    state.interest = { clients: [{ id: "alpha", name: "Alpha Foods" }], by: {} };
    await mount();
    expect(host.querySelector(".ov-head p")?.textContent).toBe(
      "Control · 1 clients · 10 open deals",
    );
  });
  it("By client hides clients at 0, sorts by views and ends with a plain +n more after five", async () => {
    const ids = ["a", "b", "c", "d", "e", "f", "g", "h"];
    state.interest = {
      clients: ids.map((id) => ({ id, name: `Client ${id}` })),
      by: Object.fromEntries(ids.map((id, n) => [id, { ...stat, views: n === 7 ? 0 : n + 1 }])),
    };
    await mount();
    const box = panel("interest").querySelector('[data-break="By client"]')!;
    expect([...box.querySelectorAll(".ov-bar")].map((r) => r.textContent)).toEqual([
      "Client g7",
      "Client f6",
      "Client e5",
      "Client d4",
      "Client c3",
    ]);
    const more = box.querySelector("[data-break-more]")!;
    expect([more.textContent, more.tagName]).toEqual(["+2 more", "P"]);
    expect(box.querySelector("button, a")).toBeNull();
    // The fixed lists keep their rows at 0.
    expect(panel("interest").querySelectorAll('[data-break="Type of buyer"] .ov-bar')).toHaveLength(
      4,
    );
  });
  it.each(["en", "th"] as const)(
    "By client keeps its heading and empty line in %s",
    async (lang) => {
      state.lang = lang;
      await mount();
      const box = panel("interest").querySelector(
        `[data-break="${lang === "en" ? "By client" : "ตามลูกค้า"}"]`,
      )!;
      expect(box.querySelector("h4")?.textContent).toBe(lang === "en" ? "By client" : "ตามลูกค้า");
      expect(box.querySelector("p.ov-foot")?.textContent).toBe(
        lang === "en" ? "No views yet." : "ยังไม่มีการเข้าชม",
      );
      expect(panel("interest").querySelectorAll("[data-break]")).toHaveLength(4);
      expect(box.querySelectorAll(".ov-bar")).toHaveLength(0);
    },
  );
  it("Open Messages is a normal button at the left, not full width", async () => {
    await mount();
    const open = [...panel("messages").querySelectorAll("a.ov-btn")].at(-1)!;
    expect(open.textContent).toBe("Open Messages");
    expect(open.className).toBe("ov-btn ov-open-messages");
    expect(css).toMatch(/\.ov-open-messages\{align-self:flex-start;margin-top:auto\}/);
    expect(css).not.toMatch(/\.ov-btn[^{]*\{[^}]*width:100%/);
  });
  it("both columns end level: Pending and the right column stretch to the taller one", () => {
    expect(css).toMatch(/\.ov-cols\{[^}]*align-items:stretch/);
    expect(css).not.toMatch(/\.ov-pending\{[^}]*align-self/);
    expect(css).toMatch(/\.ov-messages\{flex:1\}/);
  });
  it("lists aged deals, NDAs and LOIs grouped by kind, with the client on each row and the full count in the title", async () => {
    await mount();
    expect(panel("pending").querySelector("[data-pending-total]")?.textContent).toBe("4");
    expect(
      [...panel("pending").querySelectorAll(".ov-card")].map((c) => c.getAttribute("data-kind")),
    ).toEqual(["age", "nda", "loi"]);
    expect(rows()).toEqual(["age:aged", "nda:n1", "nda:n2", "loi:loi:0"]);
    expect(panel("pending").querySelector('[data-pending-row="age:aged"]')?.textContent).toContain(
      "Buyer aged no reply for 20 days",
    );
    expect(
      panel("pending").querySelector('[data-pending-row="age:aged"] small')?.textContent,
    ).toContain("Alpha Foods · 20 days ago");
    expect(panel("pending").querySelector('[data-pending-row="loi:loi:0"]')?.textContent).toContain(
      "sent a letter of intent · ฿25,000,000",
    );
    expect(panel("pending").querySelector('.ov-card[data-kind="nda"] h3')?.textContent).toBe(
      "NDA to answer · 2",
    );
  });
  it("each row's button opens the right place", async () => {
    await mount();
    const a = (k: string) => panel("pending").querySelector(`[data-pending-row="${k}"] a.ov-btn`);
    expect([
      a("age:aged")?.getAttribute("href"),
      a("age:aged")?.getAttribute("data-search"),
    ]).toEqual(["/marketplace/messages", '{"thread":"p:aged"}']);
    expect([a("nda:n1")?.getAttribute("href"), a("nda:n1")?.getAttribute("data-search")]).toEqual([
      "/marketplace/pipeline/invitations",
      '{"open":"n1"}',
    ]);
    await click(panel("pending").querySelector('[data-pending-row="loi:loi:0"] button.ov-btn'));
    expect(state.nav).toEqual([{ to: "/marketplace/pipeline/all-deals", search: { deal: "loi" } }]);
  });
  it("× removes from Alert only, saves it, and the item stays under its chip with Put back", async () => {
    await mount();
    expect(chip("Alert").textContent).toBe("Alert 4");
    await click(panel("pending").querySelector('[data-pending-row="nda:n1"] .ov-x'));
    expect(state.saves).toEqual([{ keys: ["nda:n1"], removed: true }]);
    expect(chip("Alert").textContent).toBe("Alert 3");
    expect(rows()).toEqual(["age:aged", "nda:n2", "loi:loi:0"]);
    expect(panel("pending").querySelector("[data-pending-total]")?.textContent).toBe("4");
    expect(panel("pending").querySelector(".ov-removed")?.textContent).toContain(
      "1 removed from Alert.",
    );
    await click(chip("NDA"));
    expect(chip("NDA").getAttribute("aria-pressed")).toBe("true");
    expect(rows()).toEqual(["nda:n1", "nda:n2"]);
    expect(panel("pending").querySelector(".ov-x")).toBeNull();
    const back = [...panel("pending").querySelectorAll(".ov-link")].find((b) =>
      b.textContent?.includes("Put back"),
    );
    await click(back);
    expect(state.saves.at(-1)).toEqual({ keys: ["nda:n1"], removed: false });
    await click(chip("Alert"));
    expect(rows()).toEqual(["age:aged", "nda:n1", "nda:n2", "loi:loi:0"]);
  });
  it("Put all back restores every removed item, and a saved removal holds on the next visit", async () => {
    state.removed = ["nda:n1", "age:aged"];
    await mount();
    expect(chip("Alert").textContent).toBe("Alert 2");
    expect(rows()).toEqual(["nda:n2", "loi:loi:0"]);
    await click(
      [...panel("pending").querySelectorAll(".ov-link")].find(
        (b) => b.textContent === "Put all back",
      ),
    );
    expect(state.saves.at(-1)?.removed).toBe(false);
    expect([...(state.saves.at(-1)?.keys ?? [])].sort()).toEqual(["age:aged", "nda:n1"]);
    expect(chip("Alert").textContent).toBe("Alert 4");
  });
  it("clears a saved removal once its item was dealt with", async () => {
    state.removed = ["nda:answered"];
    await mount();
    expect(state.saves).toEqual([{ keys: ["nda:answered"], removed: false }]);
  });
  it("a chip at 0 stays in place, greyed and not clickable", async () => {
    state.deals = [deal("fresh")];
    await mount();
    expect([chip("Age").textContent, chip("Age").disabled]).toEqual(["Age 0", true]);
    expect(chip("NDA").disabled).toBe(false);
  });
  it("shows five items, then +n more shows the rest in place", async () => {
    state.invites = Array.from({ length: 6 }, (_, n) => invitation(`n${n}`));
    await mount();
    expect(rows()).toHaveLength(5);
    const more = panel("pending").querySelector(":scope .ov-more");
    expect(more?.textContent).toBe("+3 more");
    await click(more);
    expect(rows()).toHaveLength(8);
    expect(panel("pending").querySelector(".ov-list")?.className).toContain("is-all");
  });
  it("Pipeline counts the All deals list; a stage opens its deals and 0 stages are not clickable", async () => {
    await mount();
    const stage = (k: string) => panel("pipeline").querySelector(`[data-stage="${k}"]`)!;
    expect(panel("pipeline").querySelector(".ov-ph small")?.textContent).toBe("10 open deals");
    expect([
      stage("neg").querySelector("b")?.textContent,
      stage("loi").querySelector("b")?.textContent,
    ]).toEqual(["9", "1"]);
    expect(stage("nda").getAttribute("role")).toBeNull();
    await key(stage("neg"), "Enter");
    const box = dialog("stage")!;
    expect(box.querySelector(".ov-dialog-title")?.textContent).toBe("Negotiate · 9 deals");
    expect(box.querySelectorAll("[data-stage-deal]")).toHaveLength(9);
    expect(box.querySelector("[data-stage-deal]")?.getAttribute("data-stage-deal")).toBe("aged");
    expect(box.querySelector("[data-stage-deal] small")?.textContent).toContain("1 pending");
    expect(box.querySelector(".ov-dialog-foot a")?.getAttribute("data-search")).toBe(
      '{"stage":"neg"}',
    );
    expect(box.querySelector("[data-stage-deal] a")?.getAttribute("data-search")).toBe(
      '{"deal":"aged"}',
    );
  });
  it("Messages lists unread chats, most unread first, with ⇄ client, and opens today's chat in a pop-up", async () => {
    await mount();
    expect(panel("messages").querySelector("[data-unread-total]")?.textContent).toBe("7 unread");
    const chats = [...panel("messages").querySelectorAll("[data-chat]")];
    expect(chats.map((c) => c.getAttribute("data-chat"))).toEqual(["p:b0", "p:fresh"]);
    expect(chats[0]?.textContent).toContain("Buyer b0 Ltd");
    expect(chats[0]?.querySelector("small")?.textContent).toBe("⇄ Beta Packaging");
    await key(chats[0], " ");
    const box = dialog("chat")!;
    expect(box.querySelector("[data-locked-chat]")?.getAttribute("data-locked-chat")).toBe("b0");
    expect(box.querySelector("[data-locked-chat]")?.getAttribute("data-unread")).toBe("5");
    expect(box.querySelector(".ov-dialog-foot a")?.getAttribute("data-search")).toBe(
      '{"thread":"p:b0"}',
    );
  });
  it("Deals by client: clients start closed, open on a click to five deals, then +n more", async () => {
    await mount();
    const client = (id: string) => panel("clients").querySelector(`[data-client="${id}"]`)!;
    expect(
      [...panel("clients").querySelectorAll("[data-client]")].map((c) =>
        c.getAttribute("data-client"),
      ),
    ).toEqual(["alpha", "beta"]);
    expect(panel("clients").querySelectorAll("[data-deal]")).toHaveLength(0);
    expect(client("beta").querySelector(".is-client")?.getAttribute("aria-expanded")).toBe("false");
    await click(client("beta").querySelector(".is-client"));
    expect(client("beta").querySelectorAll("[data-deal]")).toHaveLength(5);
    expect(client("beta").querySelector("[data-deal]")?.getAttribute("data-deal")).toBe("loi");
    expect(client("beta").querySelector(".ov-more")?.textContent).toBe("+3 more");
    await click(client("beta").querySelector(".ov-more"));
    expect(client("beta").querySelectorAll("[data-deal]")).toHaveLength(8);
    expect(client("alpha").querySelectorAll("[data-deal]")).toHaveLength(0);
    expect(client("beta").querySelector(".is-client a")?.getAttribute("data-search")).toBe(
      '{"client":"beta"}',
    );
    expect(panel("clients").querySelector(".is-head")?.textContent).toContain("Client / buyer");
  });
});

describe("Overview with one company", () => {
  beforeEach(one);
  it("leaves out the client count, the client drop-down, By client and the client on rows", async () => {
    await mount();
    expect(host.querySelector(".ov-head p")?.textContent).toBe("Control · 2 open deals");
    expect(panel("interest").querySelector("select")).toBeNull();
    expect(
      [...panel("interest").querySelectorAll("[data-break]")].map((b) =>
        b.getAttribute("data-break"),
      ),
    ).toEqual(["Type of buyer", "What they opened", "Where from"]);
    expect(panel("pending").querySelector("[data-pending-row] small")?.textContent).toBe(
      "15 days ago",
    );
    expect(panel("messages").querySelector("[data-chat] small")).toBeNull();
  });
  it("its one client row is always open, with no arrow", async () => {
    await mount();
    const row = panel("clients").querySelector(".is-client")!;
    expect(row.getAttribute("aria-expanded")).toBeNull();
    expect(row.querySelector("svg")).toBeNull();
    expect(
      [...panel("clients").querySelectorAll("[data-deal]")].map((d) => d.getAttribute("data-deal")),
    ).toEqual(["a1", "a2"]);
  });
  it("with nothing pending the panel is white space: no bar, no pill, no message", async () => {
    state.deals = [deal("a2")];
    await mount();
    expect(panel("pending").querySelector(".ov-filter")).toBeNull();
    expect(panel("pending").querySelector("[data-pending-total]")).toBeNull();
    expect(panel("pending").textContent).toBe("Pending your response");
    // Its height comes from the row, never from a measured inline size.
    expect(panel("pending").querySelector("[style]")).toBeNull();
    expect(panel("clients").querySelector(".ov-tone.is-clear")?.textContent).toBe("All clear");
  });
  it("shows 0 for Interest until there are views, and No unread messages when there are none", async () => {
    state.threads = [];
    await mount();
    expect([...panel("interest").querySelectorAll(".ov-kpis b")].map((b) => b.textContent)).toEqual(
      ["0", "0", "0", "0", "—"],
    );
    expect(panel("interest").querySelector('[data-kpi="time"] small')?.textContent).toBe(
      "avg time on listing",
    );
    expect(panel("messages").textContent).toContain("No unread messages.");
  });
});

describe("Buyer tab and Thai", () => {
  beforeEach(one);
  it("uses the Buyer tab's labels", async () => {
    state.seller = false;
    await mount();
    expect(
      [...panel("interest").querySelectorAll("[data-break]")].map((b) =>
        b.getAttribute("data-break"),
      ),
    ).toEqual(["Seller's sector", "What they opened", "Where from"]);
    expect(panel("interest").textContent).toContain("Investor profile");
    expect(panel("interest").querySelector('[data-kpi="time"] small')?.textContent).toBe(
      "avg time on profile",
    );
    expect(panel("interest").textContent).toContain("Company verification");
    expect(panel("clients").querySelector(".is-head")?.textContent).toContain("Client / seller");
  });
  it("is in Thai when Thai is on", async () => {
    state.lang = "th";
    await mount();
    expect(host.querySelector("h1")?.textContent).toBe("ภาพรวม");
    expect(panel("interest").querySelector('[data-kpi="time"] small')?.textContent).toBe(
      "เวลาเฉลี่ยบนประกาศ",
    );
    expect(host.querySelector(".ov-head p")?.textContent).toBe("Control · ดีลที่เปิดอยู่ 2 ดีล");
    expect(panel("pending").querySelector(".ov-ph b")?.textContent).toBe("รอการตอบกลับจากท่าน");
    expect(panel("pending").querySelector(".ov-card h3")?.textContent).toBe("ค้างนานเกิน 14 วัน");
    expect(panel("clients").querySelector(".ov-ph b")?.textContent).toBe("ดีลตามลูกค้า");
  });
});

describe("Overview chat clicks on both tabs", () => {
  beforeEach(several);
  it.each([true, false])("every non-deal row opens its pop-up, seller=%s", async (seller) => {
    state.seller = seller;
    state.threads = nonDealThreads();
    await mount();
    for (const summary of nonDealThreads()) {
      await click(panel("messages").querySelector(`[data-chat="${summary.key}"]`));
      const box = dialog("chat")!;
      expect(box).not.toBeNull();
      expect(box.querySelector("[data-locked-thread]")?.getAttribute("data-locked-thread")).toBe(
        summary.key,
      );
      expect(box.querySelector("[data-locked-thread]")?.getAttribute("data-unread")).toBe(
        String(summary.unread),
      );
      expect(state.nav).toEqual([]);
      const footer = box.querySelector(".ov-dialog-foot a")!;
      expect(footer.getAttribute("data-search")).toBe(JSON.stringify({ thread: summary.key }));
      await click(footer);
      expect(state.nav).toEqual([{ to: "/marketplace/messages", search: { thread: summary.key } }]);
      state.nav = [];
      await click(box.querySelector("button"));
      expect(dialog("chat")).toBeNull();
    }
  });
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])("Open Messages navigates, seller=%s unread=%s", async (seller, unread) => {
    state.seller = seller;
    state.threads = unread ? nonDealThreads() : [];
    await mount();
    await click(panel("messages").querySelector("a.ov-open-messages"));
    expect(state.nav).toEqual([{ to: "/marketplace/messages" }]);
    expect(dialog("chat")).toBeNull();
  });
});

function nonDealThreads(): ThreadSummary[] {
  const firm = { id: "firm", name: "Advisory firm", sub: "Bangkok" };
  return [
    { key: "a:help", unread: 3, last: null, meta: null },
    {
      key: "c:deal:seller",
      unread: 2,
      last: null,
      meta: {
        key: "c:deal:seller",
        dealId: "deal",
        daId: "da",
        clientSide: "seller",
        withSide: "seller",
        firm,
        other: firm.name,
        codeName: null,
        ref: "PS-1",
        sellerOrg: "Seller",
        buyerOrg: "Buyer",
        joinedAt: ago(1),
        expiresAt: null,
        closed: false,
      },
    },
    {
      key: "e:enquiry",
      unread: 1,
      last: null,
      meta: null,
      enq: {
        key: "e:enquiry",
        firm,
        clientCompany: "Seller",
        clientSide: "seller",
        status: "new",
        service: "Legal",
        isNew: true,
        isFirm: false,
      },
    },
  ];
}
