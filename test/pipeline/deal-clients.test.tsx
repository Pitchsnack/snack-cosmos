import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, create, type ReactTestRenderer } from "react-test-renderer";
import type { PipelineRow } from "../../src/lib/pipeline.functions";
import {
  dealClientCounts,
  dealClientPrefsKey,
  dealClients,
  groupDealsByClient,
  groupVisible,
  hasClientChoice,
  parseClientPrefs,
  resolveClient,
  resolveSort,
  toggleOpenClient,
  visitOpenGroups,
  groupToggle,
} from "../../src/lib/pipeline-clients";
import { initialPipelineOpen } from "../../src/lib/pipeline-performance";
import { pipelineDealSearch } from "../../src/lib/pipeline-pagination";

const state = vi.hoisted(() => ({
  rows: [] as PipelineRow[],
  seller: true,
  nav: vi.fn(),
}));
vi.mock("@/hooks/use-pipeline-workspace", () => ({
  usePipelineWorkspace: () => ({
    seller: state.seller,
    persona: state.seller ? "seller" : "buyer",
    userId: "user-1",
    deals: { data: state.rows, isPending: false },
    stars: { data: [], isPending: false },
    reports: { data: {} },
    approved: state.rows,
    refresh: vi.fn(async () => {}),
  }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => state.nav, Link: () => null }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/pipeline.functions", () => ({ setDealWatchlist: vi.fn() }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
  setupText: (s: string) => s,
}));
vi.mock("@/components/pipeline/search-toolbar", () => ({ DealSearchToolbar: () => null }));
vi.mock("@/components/pipeline/decline-notice", () => ({ DeclineNotice: () => null }));
vi.mock("@/components/pipeline/pipeline-dialogs", () => ({
  CompareReports: () => null,
  ReportViewer: () => null,
}));
vi.mock("@/components/pipeline/workspace-invitations", () => ({ PipelineInvitations: () => null }));
vi.mock("@/components/pipeline/grid-card", () => ({
  GridDealCard: () => null,
  PipelineGridDialog: () => null,
}));
vi.mock("@/components/pipeline/workspace-cards", () => ({ TrackingCard: () => null }));
vi.mock("@/components/shared/view-toggle", () => ({ ViewToggle: () => null }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { PipelineWorkspacePage } from "../../src/components/pipeline/workspace-page";
import { DealSearchToolbar } from "../../src/components/pipeline/search-toolbar";
import { DealClientGroups } from "../../src/components/pipeline/client-groups";
import { DealPagination } from "../../src/components/pipeline/deal-pagination";
import { TrackingCard } from "../../src/components/pipeline/workspace-cards";
import { ViewToggle } from "../../src/components/shared/view-toggle";

function deal(i: number, client: string, extra: Partial<PipelineRow> = {}): PipelineRow {
  return {
    id: `deal-${client}-${i}`,
    status: "active",
    ndaApprovedAt: "2026-12-01",
    ndaExpiresAt: null,
    loiSentAt: null,
    loiAcceptedAt: null,
    paymentAt: null,
    updatedAt: new Date(Date.UTC(2026, 11, 1, 0, i)).toISOString(),
    counterparty: { name: `Counterparty ${client} ${i}`, sub: "" },
    ownCompanyName: client,
    ownClient: { id: `id-${client}`, ref: `PS-${client}` },
    listingRef: `PS-${client}`,
    reports: {},
    ...extra,
  } as PipelineRow;
}
const many = (n: number, client: string) => Array.from({ length: n }, (_, i) => deal(i, client));
/** Seller side: the buyer's letter of intent waits on the seller. */
const waiting = { loiSentAt: "2026-12-02", loiFrom: "buyer" } as Partial<PipelineRow>;

describe("client list and counts", () => {
  const rows = [...many(2, "Zeta"), ...many(3, "alpha"), deal(9, "Mid")];
  const clients = dealClients(rows);
  it("lists each client once, A–Z by the name on the company chip", () => {
    expect(clients.map((c) => c.name)).toEqual(["alpha", "Mid", "Zeta"]);
    expect(clients[0]).toEqual({ id: "id-alpha", name: "alpha", ref: "PS-alpha" });
  });
  it("counts matching deals per client and keeps a client with none at 0", () => {
    const matching = rows.filter((p) => p.ownCompanyName !== "Mid");
    expect(dealClientCounts(matching, clients)).toEqual({
      "id-alpha": 3,
      "id-Mid": 0,
      "id-Zeta": 2,
    });
  });
  it("offers the choice only with two or more clients", () => {
    expect(hasClientChoice(dealClients(many(8, "Solo")))).toBe(false);
    expect(hasClientChoice(clients)).toBe(true);
  });
  it("falls back to All clients when the saved client has no deals left", () => {
    expect(resolveClient("id-Zeta", clients)).toBe("id-Zeta");
    expect(resolveClient("id-gone", clients)).toBe("all");
    expect(resolveClient("id-Solo", dealClients(many(8, "Solo")))).toBe("all");
  });
  it("defaults to Group by client and moves to Furthest step once a client is picked", () => {
    expect(resolveSort(undefined, clients, "all")).toBe("group");
    expect(resolveSort("group", clients, "id-Zeta")).toBe("step");
    expect(resolveSort("recent", clients, "id-Zeta")).toBe("recent");
    expect(resolveSort(undefined, dealClients(many(8, "Solo")), "all")).toBe("step");
    expect(pipelineDealSearch.parse({ sort: "group", client: "x" })).toMatchObject({
      sort: "group",
      client: "x",
    });
  });
});

describe("grouping", () => {
  const rows = [
    deal(1, "Beta"),
    deal(2, "Beta", { loiSentAt: "2026-12-02", loiFrom: "seller" }),
    deal(3, "Acme", waiting),
    deal(4, "Acme"),
  ];
  const clients = [...dealClients(rows), { id: "id-Empty", name: "Empty", ref: null }];
  const groups = groupDealsByClient(rows, clients, true);
  it("makes one section per client, A–Z, and leaves out clients with no deals", () => {
    expect(groups.map((g) => g.client.name)).toEqual(["Acme", "Beta"]);
  });
  it("puts the furthest step first inside a section and counts what waits on you", () => {
    expect(groups[1]?.rows.map((p) => p.id)).toEqual(["deal-Beta-2", "deal-Beta-1"]);
    expect(groups.map((g) => g.waiting)).toEqual([1, 0]);
  });
  it("shows five cards, then the rest after Show more", () => {
    expect(groupVisible(many(7, "A"), false)).toMatchObject({ hidden: 2 });
    expect(groupVisible(many(7, "A"), false).rows).toHaveLength(5);
    expect(groupVisible(many(7, "A"), true)).toMatchObject({ hidden: 0 });
    expect(groupVisible(many(3, "A"), false)).toMatchObject({ hidden: 0 });
  });
  it("starts every section folded and keeps the choice per user and per tab", () => {
    expect(parseClientPrefs(null)).toEqual({ client: null, open: [] });
    expect(parseClientPrefs("broken")).toEqual({ client: null, open: [] });
    expect(parseClientPrefs('{"client":"a","open":["a",1]}')).toEqual({ client: "a", open: ["a"] });
    expect(toggleOpenClient(toggleOpenClient([], "a"), "a")).toEqual([]);
    expect(dealClientPrefsKey("u1", "seller")).not.toBe(dealClientPrefsKey("u1", "buyer"));
    expect(dealClientPrefsKey("u1", "seller")).not.toBe(dealClientPrefsKey("u2", "seller"));
  });
});

let tree: ReactTestRenderer | undefined;
const storage = new Map<string, string>();
beforeEach(() => {
  vi.clearAllMocks();
  storage.clear();
  state.seller = true;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
    matchMedia: () => ({ matches: true }),
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
    scrollTo: vi.fn(),
    setTimeout,
    clearTimeout,
  });
});
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
  vi.unstubAllGlobals();
});
async function render(props: Partial<Parameters<typeof PipelineWorkspacePage>[0]> = {}) {
  await act(async () => {
    tree = create(<PipelineWorkspacePage page="all-deals" {...props} />);
  });
  if (!tree) throw new Error("Missing renderer");
  return tree;
}
const search = () => {
  const call = state.nav.mock.calls.at(-1)?.[0];
  if (!call) throw new Error("No navigation");
  return call.search;
};

describe("group header tile", () => {
  const withLogo = (i: number, name: string, logoUrl: string | null, type: string | null = null) =>
    deal(i, name, { ownClient: { id: `id-${name}`, ref: `PS-${name}`, logoUrl, type } });
  const draw = async (seller: boolean) => {
    const rows = [
      withLogo(1, "Acme Foods", "signed:acme.png", "Family office"),
      withLogo(2, "Acme Foods", "signed:acme.png", "Family office"),
      withLogo(3, "Beta Group", null, "Family office"),
    ];
    await act(async () => {
      tree = create(
        <DealClientGroups
          groups={groupDealsByClient(rows, dealClients(rows), seller)}
          open={[]}
          more={[]}
          th={false}
          grid={false}
          seller={seller}
          onToggle={() => {}}
          onMore={() => {}}
          renderCard={(p) => <i key={p.id} />}
        />,
      );
    });
    return tree!.root.findAll((n) => n.type === "section");
  };
  const tile = (section: ReturnType<ReactTestRenderer["root"]["findAll"]>[number]) =>
    section.findAll(
      (n) =>
        typeof n.type === "string" && String(n.props.className ?? "").includes("deal-group-tile"),
    );
  it.each([
    ["Seller", true, "BG"],
    ["Buyer", false, "B"],
  ] as const)(
    "%s tab: a client with a logo shows it at 36px, one without shows initials",
    async (_tab, seller, mark) => {
      const [acme, beta] = await draw(seller);
      const logo = tile(acme!);
      expect(logo).toHaveLength(1);
      expect(logo[0]!.type).toBe("img");
      expect(logo[0]!.props.src).toBe("signed:acme.png");
      expect(logo[0]!.props.style).toEqual({ width: 36, height: 36 });
      // A logo tile is the picture alone: the initials are never drawn first and swapped.
      expect(
        acme!.findAll(
          (n) => n.type === "span" && String(n.props.className ?? "").includes("rounded-[9px]"),
        ),
      ).toHaveLength(0);
      const none = tile(beta!);
      expect(none).toHaveLength(1);
      expect(none[0]!.type).toBe("span");
      expect(none[0]!.props.children).toBe(mark);
      expect(beta!.findAllByType("img")).toHaveLength(0);
    },
  );
  it("keeps the logo from any of the client's deals", () => {
    const rows = [withLogo(1, "Acme", null), withLogo(2, "Acme", "signed:acme.png")];
    expect(dealClients(rows)[0]?.logoUrl).toBe("signed:acme.png");
  });
});

describe("group header", () => {
  const groups = groupDealsByClient(
    [...many(7, "Acme"), deal(8, "Beta", waiting)],
    dealClients([...many(7, "Acme"), deal(8, "Beta")]),
    true,
  );
  const draw = async (open: string[], more: string[], spies = {}) => {
    await act(async () => {
      tree = create(
        <DealClientGroups
          groups={groups}
          open={open}
          more={more}
          th={false}
          grid={false}
          seller
          onToggle={() => {}}
          onMore={() => {}}
          renderCard={(p) => <i key={p.id} data-card={p.id} />}
          {...spies}
        />,
      );
    });
    return tree!.root;
  };
  const cards = (root: ReturnType<ReactTestRenderer["root"]["findAll"]>[number]) =>
    root.findAll((n) => n.type === "i" && !!n.props["data-card"]);
  it("shows every client folded, with its ref, deal count and waiting pill", async () => {
    const root = await draw([], []);
    expect(cards(root)).toHaveLength(0);
    const folds = root.findAll(
      (n) => n.type === "button" && n.props.className === "deal-group-fold",
    );
    expect(folds.map((b) => b.props["aria-expanded"])).toEqual([false, false]);
    const text = JSON.stringify(tree!.toJSON());
    expect(text).toContain("PS-Acme · 7 deals");
    expect(text).toContain("PS-Beta · 1 deal");
    expect(text).toContain("1 waiting on you");
    expect(text.match(/waiting on you/g)).toHaveLength(1);
  });
  it("an open section shows five cards and Show more reveals the rest", async () => {
    const onMore = vi.fn();
    const root = await draw(["id-Acme"], [], { onMore });
    expect(cards(root)).toHaveLength(5);
    const moreButton = root.findAll(
      (n) => n.type === "button" && String(n.props.className).includes("deal-group-more"),
    )[0];
    expect(JSON.stringify(tree!.toJSON())).toContain("Show 2 more");
    await act(async () => moreButton?.props.onClick());
    expect(onMore).toHaveBeenCalledWith("id-Acme");
    await act(async () => tree?.unmount());
    expect(cards(await draw(["id-Acme"], ["id-Acme"]))).toHaveLength(7);
  });
  it("folds from the header without offering a duplicate client filter", async () => {
    const onToggle = vi.fn();
    const root = await draw([], [], { onToggle });
    const fold = root.findAll(
      (n) => n.type === "button" && n.props.className === "deal-group-fold",
    );
    await act(async () => fold[1]?.props.onClick());
    expect(onToggle).toHaveBeenCalledWith("id-Beta");
    expect(
      root.findAll(
        (n) => n.type === "button" && String(n.props.className).includes("deal-group-only"),
      ),
    ).toHaveLength(0);
    const text = JSON.stringify(tree!.toJSON());
    expect(text).not.toContain("Only this client");
    expect(text).not.toContain("ดูเฉพาะลูกค้านี้");
  });
  it.each([
    ["Seller", "List", true, false],
    ["Seller", "Grid", true, true],
    ["Buyer", "List", false, false],
    ["Buyer", "Grid", false, true],
  ] as const)(
    "%s %s keeps the waiting pill last with no Only this client action",
    async (_tab, _view, seller, grid) => {
      await act(async () => {
        tree = create(
          <DealClientGroups
            groups={groups}
            open={[]}
            more={[]}
            th={false}
            grid={grid}
            seller={seller}
            onToggle={() => {}}
            onMore={() => {}}
            renderCard={(p) => <i key={p.id} data-card={p.id} />}
          />,
        );
      });
      const root = tree!.root;
      const folds = root.findAll(
        (n) => n.type === "button" && n.props.className === "deal-group-fold",
      );
      expect(folds).toHaveLength(2);
      expect(root.findAllByType("button")).toHaveLength(2);
      expect(folds[1]!.props.children.at(-1).props.className).toBe("deal-group-waiting");
      expect(JSON.stringify(tree!.toJSON())).not.toContain("Only this client");
    },
  );
});

describe("All deals with several clients", () => {
  beforeEach(() => {
    state.rows = [...many(12, "Acme"), ...many(3, "Beta")];
  });
  it("an account with one client sees the page as before", async () => {
    state.rows = many(14, "Solo");
    const root = (await render()).root;
    const toolbar = root.findByType(DealSearchToolbar).props;
    expect(toolbar.clients).toBeUndefined();
    expect(toolbar.viewInTitle).toBeUndefined();
    expect(toolbar.sort).toBe("step");
    expect(root.findAllByType(ViewToggle)).toHaveLength(0);
    expect(root.findAllByType(DealClientGroups)).toHaveLength(0);
    expect(root.findAllByType(TrackingCard)).toHaveLength(10);
    expect(root.findAllByType(DealPagination)).toHaveLength(1);
  });
  it("the watchlist never gets the client controls", async () => {
    const root = (await render({ page: "watchlist" })).root;
    expect(root.findByType(DealSearchToolbar).props.clients).toBeUndefined();
  });
  it("groups by client by default, folded, with counts and no paging", async () => {
    const root = (await render()).root;
    const toolbar = root.findByType(DealSearchToolbar).props;
    expect(toolbar.clients).toEqual([
      { id: "id-Acme", name: "Acme", ref: "PS-Acme", count: 12 },
      { id: "id-Beta", name: "Beta", ref: "PS-Beta", count: 3 },
    ]);
    expect([toolbar.clientsTotal, toolbar.client, toolbar.sort]).toEqual([15, "all", "group"]);
    expect(toolbar.viewInTitle).toBe(true);
    expect(root.findAllByType(ViewToggle)).toHaveLength(1);
    expect(root.findAllByType(TrackingCard)).toHaveLength(0);
    expect(root.findAllByType(DealPagination)).toHaveLength(0);
    expect(JSON.stringify(tree!.toJSON())).toContain("deals across");
  });
  it("picking a client narrows cards and Stage counts, moves Sort and saves the choice", async () => {
    const root = (await render()).root;
    await act(async () => root.findByType(DealSearchToolbar).props.onClient("id-Beta"));
    expect(search()).toMatchObject({ client: "id-Beta", sort: "step", page: 1 });
    expect(storage.get(dealClientPrefsKey("user-1", "seller"))).toContain("id-Beta");
    await act(async () =>
      tree?.update(
        <PipelineWorkspacePage page="all-deals" clientChoice="id-Beta" sortChoice="step" />,
      ),
    );
    const toolbar = root.findByType(DealSearchToolbar).props;
    expect([toolbar.client, toolbar.sort, toolbar.total]).toEqual(["id-Beta", "step", 3]);
    expect(toolbar.counts.nda + toolbar.counts.neg).toBe(3);
    expect(root.findAllByType(TrackingCard)).toHaveLength(3);
    expect(JSON.stringify(tree!.toJSON())).toContain("Beta");
  });
  it("opens the saved client the next time", async () => {
    storage.set(dealClientPrefsKey("user-1", "seller"), '{"client":"id-Beta","open":[]}');
    const root = (await render()).root;
    expect(root.findByType(DealSearchToolbar).props.client).toBe("id-Beta");
    expect(root.findAllByType(TrackingCard)).toHaveLength(3);
  });
  it("keeps open sections when the view changes", async () => {
    const root = (await render()).root;
    await act(async () => root.findByType(DealClientGroups).props.onToggle("id-Beta"));
    expect(storage.get(dealClientPrefsKey("user-1", "seller"))).toContain('"open":["id-Beta"]');
    await act(async () =>
      tree?.update(<PipelineWorkspacePage page="all-deals" viewChoice="grid" />),
    );
    expect(root.findByType(DealClientGroups).props.open).toEqual(["id-Beta"]);
    expect(root.findByType(DealClientGroups).props.grid).toBe(true);
  });
  it("Clear search and filters returns to All clients and Group by client", async () => {
    const root = (await render({ clientChoice: "id-Beta", sortChoice: "step", stage: "nda" })).root;
    const clear = root.findAll(
      (n) =>
        n.type === "button" &&
        JSON.stringify(n.props.children).includes("Clear search and filters"),
    )[0];
    if (!clear) throw new Error("Missing clear button");
    await act(async () => clear.props.onClick());
    const next = search();
    expect([next.client, next.sort, next.stage, next.q]).toEqual([
      undefined,
      undefined,
      "all",
      undefined,
    ]);
    expect(storage.get(dealClientPrefsKey("user-1", "seller"))).toContain('"client":null');
  });
  describe("deal links and grouped cards (17 Dec)", () => {
    const key = () => storage.get(dealClientPrefsKey("user-1", "seller"));
    const openCards = (root: ReactTestRenderer["root"]) =>
      root
        .findAllByType(TrackingCard)
        .filter((c) => c.props.open)
        .map((c) => c.props.p.id);
    beforeEach(() => {
      vi.stubGlobal("requestAnimationFrame", () => 0);
    });
    it("a deal link opens its client and that card for the visit, and saves nothing", async () => {
      const root = (await render({ deal: "deal-Beta-1" })).root;
      const groups = root.findByType(DealClientGroups).props;
      expect(groups.open).toEqual(["id-Beta"]);
      expect(groups.more).toEqual(["id-Beta"]);
      expect(openCards(root)).toEqual(["deal-Beta-1"]);
      expect(key()).toBeUndefined();
      // Reloading without the link shows the groups as they were saved: all folded.
      await act(async () => tree?.unmount());
      const again = (await render()).root;
      expect(again.findByType(DealClientGroups).props.open).toEqual([]);
      expect(again.findAllByType(TrackingCard)).toHaveLength(0);
    });
    it("a deal link leaves the saved open groups exactly as they were", async () => {
      storage.set(dealClientPrefsKey("user-1", "seller"), '{"client":null,"open":["id-Acme"]}');
      const root = (await render({ deal: "deal-Beta-1" })).root;
      expect(root.findByType(DealClientGroups).props.open).toEqual(["id-Acme", "id-Beta"]);
      expect(openCards(root)).toEqual(["deal-Beta-1"]);
      expect(key()).toBe('{"client":null,"open":["id-Acme"]}');
    });
    it("folding a link-opened group saves nothing; the user's own click on another group saves", async () => {
      const root = (await render({ deal: "deal-Beta-1" })).root;
      await act(async () => root.findByType(DealClientGroups).props.onToggle("id-Beta"));
      expect(root.findByType(DealClientGroups).props.open).toEqual([]);
      expect(key()).toBeUndefined();
      await act(async () => root.findByType(DealClientGroups).props.onToggle("id-Acme"));
      expect(key()).toContain('"open":["id-Acme"]');
      expect(visitOpenGroups(["a"], "b")).toEqual(["a", "b"]);
      expect(visitOpenGroups(["a"], null)).toEqual(["a"]);
      expect(groupToggle([], "b", "b")).toEqual({ closeVisit: true, save: false });
      expect(groupToggle(["b"], "b", "b")).toEqual({ closeVisit: true, save: true });
      expect(groupToggle([], "b", "a")).toEqual({ closeVisit: false, save: true });
    });
    it("grouped, an opened client shows every deal card closed", async () => {
      storage.set(
        dealClientPrefsKey("user-1", "seller"),
        '{"client":null,"open":["id-Acme","id-Beta"]}',
      );
      const root = (await render()).root;
      expect(root.findAllByType(TrackingCard)).toHaveLength(8);
      expect(openCards(root)).toEqual([]);
      expect(initialPipelineOpen("all-deals", state.rows, undefined, true)).toEqual([]);
      expect(initialPipelineOpen("all-deals", state.rows, "deal-Beta-1", true)).toEqual([
        "deal-Beta-1",
      ]);
    });
    it("ungrouped, the first card still opens", async () => {
      const root = (await render({ sortChoice: "step" })).root;
      const cards = root.findAllByType(TrackingCard);
      expect(cards).toHaveLength(10);
      expect(openCards(root)).toEqual([cards[0]!.props.p.id]);
      await act(async () => tree?.unmount());
      const one = (await render({ clientChoice: "id-Beta", sortChoice: "step" })).root;
      expect(openCards(one)).toHaveLength(1);
      expect(initialPipelineOpen("watchlist", state.rows)).toEqual([state.rows[0]!.id]);
      expect(initialPipelineOpen("history", state.rows, undefined, true)).toHaveLength(15);
    });
  });
});
