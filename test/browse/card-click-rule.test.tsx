// The card click rule, on every page with Grid | Split | List:
//   Grid and List: a click opens the pop-up; the view and the saved view stay as they were.
//   Split: a click shows the item in the panel; no pop-up opens.
//   Show more, the star and a card's buttons never open the item.
// Each page runs its own code and the shared opener (use-browse-card-opener). The cards, panels,
// data and router around it are stand-ins from card-click.setup.tsx, so a click here is the
// handler the page gave the card. Run: bunx vitest run --config test/browse/vitest.card-click.config.ts
import React from "react";
import { act, create, type ReactTestInstance, type ReactTestRenderer } from "react-test-renderer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardOpenTarget } from "../../src/hooks/use-browse-card-opener";
import { Route as SellerMyCompany } from "../../src/routes/_authenticated/my-startups.index";
import { BuyerMyCompany } from "../../src/components/my-business/buyer-my-company";
import { AdvisorMyCompany } from "../../src/components/advisor/advisor-my-company";
import { InvestorBrowse, StarBtn } from "../../src/components/marketplace/investor-browse";
import { Route as BrowseListings } from "../../src/routes/_authenticated/marketplace.browse";
import { BrowseAdvisorsPage } from "../../src/components/advisor-browse/browse-advisors";
import { SellerFavourites } from "../../src/components/marketplace/seller-favourites";
import { Route as BuyerWatchlist } from "../../src/routes/_authenticated/marketplace.favourites";
import {
  AdvisorBrowse,
  AdvisorFavourites,
} from "../../src/components/marketplace/advisor-marketplace";
import { BusinessesWantedPage } from "../../src/components/businesses-wanted/bw-page";
import { Route as StartupsDirectory } from "../../src/routes/_authenticated/startups.index";
import { Route as InvestorsDirectory } from "../../src/routes/_authenticated/investors.index";
import { Route as AdvisorsDirectory } from "../../src/routes/_authenticated/advisors.index";

type View = "grid" | "split" | "list";
type State = {
  search: Record<string, unknown>;
  listeners: Set<() => void>;
  storage: Map<string, string>;
  wide: boolean;
  persona: string;
  session: unknown;
  queries: Record<string, unknown>;
  hooks: Record<string, (...a: never[]) => unknown>;
  fns: Record<string, (...a: never[]) => unknown>;
};
const state = (globalThis as unknown as { __cardClick: State }).__cardClick;
let tree: ReactTestRenderer | undefined;
const root = () => {
  if (!tree) throw new Error("Nothing rendered");
  return tree.root;
};
const routePage = (route: { options: { component?: unknown } }) => {
  const Page = route.options.component as React.ComponentType;
  return <Page />;
};

/* ------------------------------- test data -------------------------------- */

function item(i: number) {
  const id = `item-${i}`;
  return {
    id,
    key: id,
    name: `Company ${i}`,
    startup_name: `Company ${i}`,
    investor_name: `Company ${i}`,
    codeName: id,
    refNo: id,
    ref: id,
    ref_no: id,
    description: "d",
    descriptionTh: null,
    type: "Buyer",
    country: "Thailand",
    city: "Bangkok",
    sector: "Food",
    sectors: ["Food"],
    stages: [],
    dealTypes: [],
    services: [] as string[],
    languages: [] as string[],
    reviews: [],
    team: [],
    media: [],
    firmType: "Advisory",
    status: "live",
    views: i,
    postedAt: "1",
    priv: null,
    liveSince: "2026-12-01",
    verifiedAt: null,
    updatedAt: "2026-12-01",
    createdAt: "2026-12-01",
    updated_at: "2026-12-01",
    sectorAgnostic: false,
    v: { state: "unverified", verifiedAt: null, requestedAt: null },
    owning_agent: { id: "me" },
    credentials: [],
    documents: [],
    feeDetails: {},
    wizard: {},
    setupAnswered: [],
    setupDoneAt: "2026-12-01",
    teamSize: 3,
    dealBand: null,
    logoUrl: null,
    logoPath: null,
    website: null,
    email: null,
    phone: null,
    legalName: null,
    thaiName: null,
    registrationNo: null,
    address: null,
    yearFounded: null,
    addrStreet: null,
    addrUnit: null,
    addrDistrict: null,
    addrProvince: null,
    addrPostal: null,
    ownerId: null,
    ownerName: null,
    ownerEmail: null,
    listing: {
      id,
      codeName: id,
      refNo: id,
      headline: id,
      description: "d",
      productTags: [],
      marketTags: [],
      sector: "Food",
      location: "Bangkok",
      publishedAt: "2026-12-01",
    },
  };
}
const rows = [0, 1, 2].map(item);
const firms = rows.map((r) => ({ ...r, fees: {} }));
const adminFirms = rows.map((r) => ({ ...r, fees: [] }));
const SECOND = "item-1";
const EXTRA = "extra-profile-1";
const buyerInvestor = {
  investor: {
    id: "primary-investor",
    investor_name: "Primary Fund",
    investor_type: "Private equity",
    country: "Thailand",
    setup_done_at: "2026-12-01",
    website_url: null,
    preferred_industries: [],
    preferred_stages: [],
    investment_focus_raw: [],
    investment_focus: [],
    portfolio_extra: [],
    media: [],
    logo_path: null,
    logo_signed_url: null,
    aum_band: null,
    ticket_band: null,
    revenue_min_band: null,
  },
  buyer: { relation: "firm", deal_types: [], description: "d", status: "live", ref_no: "INV-1" },
  people: [],
  account: { name: "Dan", title: null },
  verification: { status: "none" },
};
const buyerProfile = {
  profile: {
    user_id: "me",
    ref_no: "INV-1",
    code_name: "",
    headline: null,
    description: "d",
    show_name: true,
    status: "live",
    live_since: "2026-12-01",
    legal_name: null,
    address: null,
    city: "Bangkok",
    country: "Thailand",
    logo_url: null,
    private_description: null,
    sectors: [],
    stages: [],
    deal_types: [],
    geography: null,
    people: [],
    portfolio: [],
    updated_at: "2026-12-01",
    approval_status: "approved",
    suggested_headline: "Buying food companies",
    suggested_headline_th: null,
  },
  org: {
    name: "Primary Fund",
    type: "Private equity",
    website: null,
    registrationNo: null,
    verified: false,
    ndas: 0,
    lois: 0,
  },
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.search = {};
  state.storage.clear();
  state.listeners.clear();
  state.wide = true;
  state.persona = "seller";
  state.session = { user: { id: "me", accountRole: "admin" }, roles: ["CONTROL"], permissions: [] };
  const storage = {
    getItem: (k: string) => state.storage.get(k) ?? null,
    setItem: (k: string, v: string) => state.storage.set(k, v),
    removeItem: (k: string) => state.storage.delete(k),
  };
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", {
    localStorage: storage,
    location: { search: "" },
    innerHeight: 900,
    matchMedia: () => ({
      matches: state.wide,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    getSelection: () => null,
  });
  state.queries = {
    "browse-advisors": { firms, states: {}, introSeen: true, isAdmin: true },
    "buy-orders": { cards: rows },
    "advisor-marketplace": { listings: [], investors: rows },
    "advisor-favourites": [],
    "saved-investors": [],
    "browse-investors": rows,
    "seller-favourites": rows,
    "marketplace-teasers": rows,
    favourites: rows,
    "advisors-admin": { firms: adminFirms, favourites: [] },
    "advisor-firms": firms,
    "advisor-firm-views": {},
    "buyer-profile": buyerProfile,
  };
  state.fns = { runByMatches: () => true };
  const list = { isLoading: false, isFetching: false, refetch() {} };
  state.hooks = {
    useOwnershipMap: () => new Map(),
    useStartups: () => ({ data: { items: rows, total: 3 }, ...list }),
    useInvestors: () => ({ data: rows, ...list }),
    useListMedia: (x: unknown) => x,
    useIsMobile: () => false,
    useManagedIds: () => new Set(),
    useBrowseCardStats: () => () => undefined,
    useMyCardOpens: () => ({ tracked: false, opens: {} }),
    useRecordCardView: () => undefined,
    useBw: () => ({ c: (en: string) => en, th: false }),
    useSectorName: () => (s: string) => s,
    useBuyerInvestor: () => ({ data: buyerInvestor }),
    useMyInvestorProfileIds: () => ({ data: { ids: ["primary-investor", EXTRA] } }),
    useOpenProfileEdit: () => () => undefined,
    useAddFirm: () => ({ add() {}, busy: false, dialog: null }),
  };
});
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = undefined;
  vi.unstubAllGlobals();
});

/* -------------------------------- helpers --------------------------------- */

const isMarker = (n: ReactTestInstance, name?: string) =>
  typeof n.type === "string" && (name ? n.props["data-name"] === name : !!n.props["data-name"]);
const markers = (name: string, from: ReactTestInstance = root()) =>
  from.findAll((n) => isMarker(n, name));
const within = (n: ReactTestInstance, name: string) => {
  for (let p = n.parent; p; p = p.parent) if (isMarker(p, name)) return true;
  return false;
};
/** Pop-ups on screen: the shared Dialog (shown only while open). */
const dialogs = () => markers("Dialog");
/** True when something in this part of the page was given the item. */
function shows(from: ReactTestInstance, id: string) {
  const hit = (v: unknown): boolean => {
    if (v === id) return true;
    if (!v || typeof v !== "object" || React.isValidElement(v) || Array.isArray(v)) return false;
    const o = v as Record<string, unknown>;
    return o["id"] === id || o["key"] === id || hit(o["listing"]) || hit(o["investor"]);
  };
  return from
    .findAll((n) => typeof n.type === "string")
    .some((n) => Object.entries(n.props).some(([k, v]) => k !== "children" && hit(v)));
}
/** The handler a page gave a card or row, whatever the card calls it. */
function press(n: ReactTestInstance, ...args: unknown[]) {
  const f = (n.props["onOpen"] ?? n.props["onSelect"] ?? n.props["onClick"]) as (
    ...a: unknown[]
  ) => void;
  if (typeof f !== "function")
    throw new Error(`No click handler on ${String(n.props["data-name"] ?? n.type)}`);
  return act(async () => f(...args));
}
const toggle = () => {
  const t = markers("ViewToggle")[0] ?? markers("BrowseLayoutSwitch")[0];
  if (!t) throw new Error("View buttons missing");
  return t;
};
const viewNow = () => (toggle().props["value"] ?? toggle().props["layout"]) as string;
/** Cards outside any pop-up, in page order. */
const cards = (name: string) =>
  markers(name).filter((n) => !within(n, "Dialog") && !within(n, name));
/** Plain rows a page draws itself (a clickable row with no shared card behind it). */
const plainRows = () =>
  root().findAll(
    (n) =>
      (n.type === "tr" || (n.type === "div" && n.props["role"] === "button")) &&
      typeof n.props["onClick"] === "function" &&
      !n.props["data-name"] &&
      !within(n, "Dialog"),
  );
function second(list: ReactTestInstance[]) {
  const n = list[1];
  if (!n) throw new Error(`Expected at least two cards, found ${list.length}`);
  return n;
}

type Page = {
  name: string;
  render: () => React.ReactElement;
  /** Put the page in a view before it renders (saved view or URL). */
  before?: (view: View) => void;
  /** Pages whose view is not saved: press the view button after rendering. */
  pressView?: boolean;
  /** Click the second item in this view. */
  click: (view: View) => Promise<void>;
  /** The view the page would reopen in: its saved key or the URL's view. */
  saved: () => unknown;
  /** Pop-ups on screen, when the page uses its own pop-up instead of the shared Dialog marker. */
  popups?: () => ReactTestInstance[];
  /** Where Split shows the item, when it is not a panel stand-in that was given the item. */
  panelShows?: () => boolean;
  /** Pages that have no narrow-screen pop-up in Split keep the panel there. */
  narrowSplit: "popup" | "panel";
};
const key = (k: string) => () => state.storage.get(k);
const urlView = () => state.search["view"];
const byName =
  (grid: string, split: string, list: string, ...args: unknown[]) =>
  (view: View) =>
    press(second(cards(view === "grid" ? grid : view === "split" ? split : list)), ...args);

const pages: Page[] = [
  {
    name: "Seller › My Company",
    render: () => routePage(SellerMyCompany),
    before: (v) => void (state.search = { view: v }),
    click: byName("SellerOwnerCardData", "SellerOwnerCardData", "SellerOwnerCardData"),
    saved: urlView,
    narrowSplit: "panel",
  },
  {
    name: "Buyer › My Company (Control's extra managed profile)",
    render: () => <BuyerMyCompany />,
    pressView: true,
    click: async (view) => {
      // The extra profile's card: in Split it sits in the list, in Grid and List in the directory.
      const part = view === "split" ? "list" : "directory";
      const n = cards("AdminInvestorProfiles").find((x) => x.props["part"] === part);
      if (!n) throw new Error("Extra profile card missing");
      await press(n, EXTRA);
    },
    saved: () => undefined,
    popups: () =>
      dialogs().filter((d) =>
        markers("AdminInvestorProfiles", d).some(
          (x) => x.props["part"] === "panel" && x.props["openId"] === EXTRA,
        ),
      ),
    panelShows: () =>
      cards("AdminInvestorProfiles").some(
        (x) => x.props["part"] === "panel" && x.props["openId"] === EXTRA,
      ),
    narrowSplit: "popup",
  },
  {
    name: "Advisor › My Company",
    render: () => <AdvisorMyCompany />,
    pressView: true,
    click: (view) =>
      view === "list" ? press(cards("FirmListView")[0]!, SECOND) : press(second(cards("FirmCard"))),
    saved: () => undefined,
    panelShows: () => cards("FirmCard")[1]?.props["selected"] === true,
    narrowSplit: "popup",
  },
  {
    name: "Seller › Browse investors",
    render: () => <InvestorBrowse />,
    before: (v) => void state.storage.set("ps-investor-browse-view", v),
    click: byName("StandardInvestorCard", "StandardInvestorCard", "InvestorListRow"),
    saved: key("ps-investor-browse-view"),
    narrowSplit: "popup",
  },
  {
    name: "Buyer › Browse listings",
    render: () => routePage(BrowseListings),
    before: (v) => {
      state.persona = "buyer";
      state.storage.set("ps-browse-view", v);
    },
    click: byName("StandardListingCard", "StandardListingCard", "ListingListRow"),
    saved: key("ps-browse-view"),
    narrowSplit: "popup",
  },
  ...(["seller", "buyer"] as const).map(
    (side): Page => ({
      name: `${side === "seller" ? "Seller" : "Buyer"} › Browse advisors`,
      render: () => <BrowseAdvisorsPage side={side} />,
      before: (v) => {
        state.persona = side;
        state.storage.set("sp2.advisors.view", v);
      },
      click: (view) =>
        view === "list"
          ? press(cards("FirmListView")[0]!, SECOND)
          : press(second(cards("FirmCard"))),
      saved: key("sp2.advisors.view"),
      narrowSplit: "panel",
    }),
  ),
  {
    name: "Seller › My watchlist",
    render: () => <SellerFavourites />,
    before: (v) => void state.storage.set("ps-seller-favourites-view", v),
    click: (view) =>
      view === "list" ? press(second(plainRows())) : press(second(cards("StandardInvestorCard"))),
    saved: key("ps-seller-favourites-view"),
    narrowSplit: "popup",
  },
  {
    name: "Buyer › My watchlist",
    render: () => routePage(BuyerWatchlist),
    before: (v) => {
      state.persona = "buyer";
      state.storage.set("ps-favourites-view", v);
    },
    click: (view) =>
      view === "list" ? press(second(plainRows())) : press(second(cards("StandardListingCard"))),
    saved: key("ps-favourites-view"),
    narrowSplit: "popup",
  },
  {
    name: "Advisor › Browse marketplace",
    render: () => <AdvisorBrowse />,
    before: (v) => {
      state.persona = "advisor";
      state.storage.set("ps-advisor-browse-view", v);
    },
    click: (view) =>
      view === "list" ? press(second(plainRows())) : press(second(cards("StandardInvestorCard"))),
    saved: key("ps-advisor-browse-view"),
    narrowSplit: "popup",
  },
  {
    name: "Businesses Wanted",
    render: () => <BusinessesWantedPage />,
    before: (v) => void state.storage.set("ps-businesses-wanted-layout", v),
    click: (view) =>
      act(async () =>
        view === "list"
          ? (cards("BuyOrderList")[0]!.props["onDetails"] as (id: string) => void)(SECOND)
          : (second(cards("BuyOrderCard")).props["onDetails"] as () => void)(),
      ),
    saved: key("ps-businesses-wanted-layout"),
    // Its pop-up is the buy order's details, drawn outside the Split panel.
    popups: () =>
      markers("BuyOrderDetails").filter(
        (d) => !d.props["embedded"] && (d.props["card"] as { id: string }).id === SECOND,
      ),
    panelShows: () =>
      markers("BuyOrderDetails").some(
        (d) => d.props["embedded"] === true && (d.props["card"] as { id: string }).id === SECOND,
      ),
    narrowSplit: "panel",
  },
  {
    name: "Admin › Startups Directory",
    render: () => routePage(StartupsDirectory),
    before: (v) => void (state.search = { view: v }),
    click: byName("SellerOwnerCardData", "StartupListItem", "StartupRow"),
    saved: urlView,
    narrowSplit: "panel",
  },
  {
    name: "Admin › Investors Directory",
    render: () => routePage(InvestorsDirectory),
    before: (v) => void (state.search = { view: v }),
    click: byName("DirectoryInvestorCard", "InvestorListItem", "InvestorRow"),
    saved: urlView,
    narrowSplit: "panel",
  },
  {
    name: "Admin › Advisors Directory",
    render: () => routePage(AdvisorsDirectory),
    before: (v) => void (state.search = { view: v }),
    click: (view) => press(second(view === "grid" ? cards("FirmCard") : plainRows())),
    saved: urlView,
    narrowSplit: "popup",
  },
];

async function open(page: Page, view: View) {
  page.before?.(view);
  await act(async () => {
    tree = create(page.render());
  });
  if (page.pressView)
    await act(async () => (toggle().props["onChange"] as (v: View) => void)(view));
  expect(viewNow()).toBe(view);
}
const popups = (page: Page) =>
  page.popups ? page.popups() : dialogs().filter((d) => shows(d, SECOND));

/* --------------------------------- the rule -------------------------------- */

describe("the shared opener", () => {
  it("Grid and List open the pop-up; Split and Profiles show the panel", () => {
    expect(cardOpenTarget("grid")).toBe("popup");
    expect(cardOpenTarget("list")).toBe("popup");
    expect(cardOpenTarget("split")).toBe("panel");
    expect(cardOpenTarget("profiles")).toBe("panel");
  });
  it("Split below 1100px follows the page: the pop-up, or the page's own panel", () => {
    expect(cardOpenTarget("split", false, "popup")).toBe("popup");
    expect(cardOpenTarget("split", false, "panel")).toBe("panel");
    expect(cardOpenTarget("profiles", false, "popup")).toBe("panel");
    expect(cardOpenTarget("grid", false, "panel")).toBe("popup");
  });
});

for (const page of pages) {
  describe(page.name, () => {
    for (const view of ["grid", "list"] as const) {
      it(`${view}: a click opens the pop-up with that item, and the view and saved view stay`, async () => {
        await open(page, view);
        const saved = page.saved();
        expect(popups(page)).toHaveLength(0);
        await page.click(view);
        expect(popups(page)).toHaveLength(1);
        expect(viewNow()).toBe(view);
        expect(page.saved()).toBe(saved);
        expect(state.search["view"] ?? view).toBe(view);
      });
    }
    it("split: a click shows that item in the panel, and no pop-up opens", async () => {
      await open(page, "split");
      const saved = page.saved();
      await page.click("split");
      expect(popups(page)).toHaveLength(0);
      expect(dialogs()).toHaveLength(0);
      expect(
        page.panelShows
          ? page.panelShows()
          : shows(root(), SECOND) || state.search["selected"] === SECOND,
      ).toBe(true);
      expect(viewNow()).toBe("split");
      expect(page.saved()).toBe(saved);
    });
    it(`split below 1100px: ${page.narrowSplit === "popup" ? "the pop-up opens" : "the page keeps its own panel"}, and the view stays`, async () => {
      state.wide = false;
      await open(page, "split");
      await page.click("split");
      expect(popups(page)).toHaveLength(page.narrowSplit === "popup" ? 1 : 0);
      expect(viewNow()).toBe("split");
    });
  });
}

/* ------------------------- the cases named in the brief ------------------------- */

describe("Buyer › My Company", () => {
  for (const view of ["grid", "list"] as const) {
    it(`${view}: a click on the account's own profile opens it in the pop-up, and the view stays`, async () => {
      await act(async () => {
        tree = create(<BuyerMyCompany />);
      });
      await act(async () => (toggle().props["onChange"] as (v: View) => void)(view));
      const own = cards("BuyerOwnerCardData").filter((n) => !within(n, "AdminInvestorProfiles"));
      expect(own).toHaveLength(1);
      await press(own[0]!);
      expect(dialogs()).toHaveLength(1);
      // The pop-up holds the own profile's panel, not an extra profile's.
      expect(markers("AdminInvestorProfiles", dialogs()[0]!)).toHaveLength(0);
      expect(viewNow()).toBe(view);
    });
  }
  it("grid, Control account: a click on an extra managed profile opens that profile in the pop-up", async () => {
    await act(async () => {
      tree = create(<BuyerMyCompany />);
    });
    await act(async () => (toggle().props["onChange"] as (v: View) => void)("grid"));
    const extra = cards("AdminInvestorProfiles").find((x) => x.props["part"] === "directory");
    expect(extra?.props["ids"]).toEqual([EXTRA]);
    await press(extra!, EXTRA);
    const inPopup = markers("AdminInvestorProfiles", dialogs()[0]!);
    expect(inPopup).toHaveLength(1);
    expect(inPopup[0]!.props["part"]).toBe("panel");
    expect(inPopup[0]!.props["openId"]).toBe(EXTRA);
    expect(viewNow()).toBe("grid");
  });
});

describe("Advisor › Browse marketplace and watchlist", () => {
  for (const [name, el, storageKey] of [
    ["Browse marketplace", () => <AdvisorBrowse />, "ps-advisor-browse-view"],
    ["My watchlist", () => <AdvisorFavourites />, "ps-advisor-fav-view"],
  ] as const) {
    it(`${name}: after a click in Grid, the saved view is still Grid`, async () => {
      state.persona = "advisor";
      state.storage.set(storageKey, "grid");
      state.queries["advisor-favourites"] = rows.map((r) => ({
        kind: "investor",
        id: r.id,
        at: "2026-12-01",
      }));
      await act(async () => {
        tree = create(el());
      });
      await press(second(cards("StandardInvestorCard")));
      expect(state.storage.get(storageKey)).toBe("grid");
      expect(viewNow()).toBe("grid");
      expect(dialogs().filter((d) => shows(d, SECOND))).toHaveLength(1);
    });
    it(`${name}: someone whose saved view is Split keeps Split`, async () => {
      state.persona = "advisor";
      state.storage.set(storageKey, "split");
      state.queries["advisor-favourites"] = rows.map((r) => ({
        kind: "investor",
        id: r.id,
        at: "2026-12-01",
      }));
      await act(async () => {
        tree = create(el());
      });
      expect(viewNow()).toBe("split");
      expect(state.storage.get(storageKey)).toBe("split");
    });
  }
});

describe("Admin › Advisors Directory", () => {
  it("grid: the pop-up is in the URL as ?panel=, and ?view= is untouched", async () => {
    state.search = { view: "grid" };
    await act(async () => {
      tree = create(routePage(AdvisorsDirectory));
    });
    await press(second(cards("FirmCard")));
    expect(state.search).toEqual({ view: "grid", panel: SECOND });
  });
  it("a ?panel= link opens the pop-up for that firm", async () => {
    state.search = { view: "list", panel: SECOND };
    await act(async () => {
      tree = create(routePage(AdvisorsDirectory));
    });
    expect(dialogs().filter((d) => shows(d, SECOND))).toHaveLength(1);
  });
});

/* ---------------- Show more, the star and a card's buttons ---------------- */
// Checked on the shared parts every page's cards and rows are built from.

describe("Show more, the star and a card's buttons never open the item", () => {
  const eventOn = (hit: string | null) => ({
    target: { closest: (selector: string) => (hit && selector.includes(hit) ? {} : null) },
    currentTarget: { querySelector: () => null },
    stopPropagation: vi.fn(),
  });

  it("Grid and Split cards: a click on Show more, the star or a button is ignored; a click on the card opens it", async () => {
    const real = await vi.importActual<
      typeof import("../../src/components/marketplace/standard-browse-card")
    >("@/components/marketplace/standard-browse-card");
    const onOpen = vi.fn();
    await act(async () => {
      tree = create(
        <real.StandardBrowseCard
          title="Company 1"
          refNo="INV-1"
          cover={(c) => <div>{c}</div>}
          figures={[]}
          fit={{ label: "Fit" }}
          textRow={{ label: "Text" }}
          onOpen={onOpen}
        />,
      );
    });
    const card = root().findByType("article");
    const click = card.props["onClick"] as (e: unknown) => void;
    for (const part of [
      ".standard-card-toggle",
      ".standard-card-tools",
      "button",
      "a",
      '[role="button"]',
    ]) {
      click(eventOn(part));
      expect(onOpen, `a click on ${part}`).not.toHaveBeenCalled();
    }
    click(eventOn(null));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("List rows: the buttons column stops the click before it reaches the row", async () => {
    const real = await vi.importActual<
      typeof import("../../src/components/marketplace/browse-list-view")
    >("@/components/marketplace/browse-list-view");
    const onOpen = vi.fn();
    await act(async () => {
      tree = create(
        <real.InvestorListRow
          i={{ ...rows[1]!, managed: false } as never}
          star={<button type="button">star</button>}
          connect={<button type="button">connect</button>}
          onOpen={onOpen}
        />,
      );
    });
    const row = root().find((n) => n.props["role"] === "button" && n.props["onClick"] === onOpen);
    const acts = row.find((n) => n.type === "div" && n.props["className"] === "bl-acts");
    const e = eventOn(null);
    (acts.props["onClick"] as (e: unknown) => void)(e);
    expect(e.stopPropagation).toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
  });

  it("the stars stop their own click and only save", async () => {
    const real = await vi.importActual<
      typeof import("../../src/components/marketplace/listing-panel")
    >("@/components/marketplace/listing-panel");
    for (const star of [
      (save: () => void) => <StarBtn saved={false} onClick={save} />,
      (save: () => void) => <real.SaveButton saved={false} onClick={save} />,
      (save: () => void) => <real.SaveButton square saved={false} onClick={save} />,
    ]) {
      const save = vi.fn();
      await act(async () => {
        tree = create(star(save));
      });
      const e = eventOn(null);
      (root().findByType("button").props["onClick"] as (e: unknown) => void)(e);
      expect(e.stopPropagation).toHaveBeenCalled();
      expect(save).toHaveBeenCalledTimes(1);
      await act(async () => tree?.unmount());
      tree = undefined;
    }
  });

  it("Admin › Advisors Directory: the star on a card saves without opening the firm", async () => {
    state.search = { view: "split" };
    await act(async () => {
      tree = create(routePage(AdvisorsDirectory));
    });
    const star = root().findAll(
      (n) => n.type === "button" && n.props["aria-label"] === "Add to favourites",
    )[1]!;
    const e = eventOn(null);
    await act(async () => (star.props["onClick"] as (e: unknown) => void)(e));
    expect(e.stopPropagation).toHaveBeenCalled();
    expect(state.search).toEqual({ view: "split" });
    expect(dialogs()).toHaveLength(0);
  });
});
