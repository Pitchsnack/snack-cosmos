// The card click rule, on every page with Grid | Split | List:
//   Grid and List: a click opens the pop-up; the view and the saved view stay as they were.
//   Split: a click shows the item in the panel; no pop-up opens.
//   Show more, the star and a card's buttons never open the item.
// Each page runs its own code and the shared opener (use-browse-card-opener) with the real
// cards and List rows, drawn in a real document. A test clicks the card's own element (its
// title or its requirement box) or a row's own background: never a button, never a prop.
// Panels, data and the router are stand-ins from card-click.setup.tsx.
// Run: bunx vitest run --config test/browse/vitest.card-click.config.ts
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardOpenTarget } from "../../src/hooks/use-browse-card-opener";
import { Route as SellerMyCompany } from "../../src/routes/_authenticated/my-startups.index";
import { BuyerMyCompany } from "../../src/components/my-business/buyer-my-company";
import { AdvisorMyCompany, FirmPanel } from "../../src/components/advisor/advisor-my-company";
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
let root: Root | undefined;
let host: HTMLDivElement | undefined;
const page = () => {
  if (!host) throw new Error("Nothing rendered");
  return host;
};
async function render(el: React.ReactElement) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root?.render(el));
}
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
      certifications: [],
      highlights: [],
      revenueBand: null,
      employees: null,
      newDays: null,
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

const SECOND_LABEL = /(item-1|Company 1)(?!\d)/;
const EXTRA_LABEL = /Extra Fund/;
/** A buy order as the page receives it. */
function order(i: number, more: Record<string, unknown> = {}) {
  const id = `item-${i}`;
  return {
    id,
    ref: id,
    kind: "advertisement",
    status: "posted",
    sector: "Food",
    name: `Company ${i}`,
    description: "d",
    location: "Thailand",
    cities: "Bangkok",
    propertySize: "Any",
    factorySize: "Any",
    products: null,
    targetRevenue: "฿50M – ฿100M",
    priceRange: "฿100M – ฿250M",
    dealTypes: ["Full acquisition"],
    mustHave: ["Licence"],
    niceToHave: [],
    profit: null,
    timing: null,
    periodMonths: 3,
    nameTh: null,
    descriptionTh: null,
    productsTh: null,
    mustHaveTh: [],
    niceToHaveTh: [],
    timingTh: null,
    textLang: "en",
    postedAt: "2026-12-01",
    closesOn: "2027-03-01",
    closedAt: null,
    buyerType: "Private equity",
    country: "Thailand",
    aboutBuyer: null,
    views: i,
    applied: 0,
    yours: false,
    myApp: null,
    appsTotal: null,
    appsNew: null,
    sentToAdminAt: null,
    adminNote: null,
    extendedCount: 0,
    client: null,
    ...more,
  };
}
const orders = [0, 1, 2].map((i) => order(i));
const extraInvestor = {
  investor: {
    ...buyerInvestor.investor,
    id: EXTRA,
    investor_name: "Extra Fund",
    legal_name: null,
    business_address: null,
    city: "Bangkok",
    short_description: null,
    aum: null,
    min_ticket_size: null,
    max_ticket_size: null,
    registration_no: null,
    updated_at: "2026-12-01",
  },
  buyer: { ...buyerInvestor.buyer, ref_no: "INV-2", suggested_headline: "Extra Fund mandate" },
  people: [],
  account: { name: "Dan", title: null },
  verification: { status: "none" },
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  state.search = {};
  state.storage.clear();
  state.listeners.clear();
  state.wide = true;
  state.persona = "seller";
  state.session = { user: { id: "me", accountRole: "admin" }, roles: ["CONTROL"], permissions: [] };
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => state.storage.get(k) ?? null,
    setItem: (k: string, v: string) => state.storage.set(k, v),
    removeItem: (k: string) => state.storage.delete(k),
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: state.wide,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  state.queries = {
    "browse-advisors": { firms, states: {}, introSeen: true, isAdmin: true },
    "buy-orders": { cards: orders },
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
    "buyer-investor/ids": { ids: ["primary-investor", EXTRA] },
    [`buyer-investor/id/${EXTRA}`]: { ok: true, data: extraInvestor },
  };
  state.fns = {
    runByMatches: () => true,
    buyerInvestorKey: (id: string) => ["buyer-investor", "id", id],
  };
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
    useBuyerInvestor: () => ({ data: buyerInvestor }),
    useOpenProfileEdit: () => () => undefined,
    useAddFirm: () => ({ add() {}, busy: false, dialog: null }),
    useFavorites: () => ({
      isFavorite: () => false,
      isPending: () => false,
      toggle() {},
      ids: new Set(),
      size: 0,
    }),
  };
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = undefined;
  host = undefined;
  vi.unstubAllGlobals();
});

/* -------------------------------- helpers --------------------------------- */

type Marked = HTMLElement & { __props?: Record<string, unknown> };
/** The props a stand-in was given. */
const given = (el: Element) => (el as Marked).__props ?? {};
const all = (selector: string, from: Element = page()) =>
  Array.from(from.querySelectorAll<HTMLElement>(selector));
const markers = (name: string, from: Element = page()) => all(`[data-name="${name}"]`, from);
const inPopup = (el: Element) => !!el.closest('[data-name="Dialog"]');
/** Pop-ups on screen: the shared Dialog (shown only while open). */
const dialogs = () => markers("Dialog");
/** True when this stand-in itself was given the item. */
function gave(n: Element, id: string) {
  const hit = (v: unknown): boolean => {
    if (v === id) return true;
    if (!v || typeof v !== "object" || React.isValidElement(v) || Array.isArray(v)) return false;
    const o = v as Record<string, unknown>;
    return o["id"] === id || o["key"] === id || hit(o["listing"]) || hit(o["investor"]);
  };
  return Object.entries(given(n)).some(([k, v]) => k !== "children" && hit(v));
}
/** True when a stand-in in this part of the page was given the item. */
const shows = (from: Element, id: string) =>
  [from, ...all("[data-name]", from)].some((n) => gave(n, id));
const toggle = () => {
  const t = markers("ViewToggle")[0] ?? markers("BrowseLayoutSwitch")[0];
  if (!t) throw new Error("View buttons missing");
  return t;
};
const viewNow = () => (given(toggle())["value"] ?? given(toggle())["layout"]) as string;
const pressView = (view: View) =>
  act(async () => (given(toggle())["onChange"] as (v: View) => void)(view));

/** The real cards and rows the pages draw. */
const CARD = "article[data-standard-card]";
const ROW = ".bl-row";
const PLAIN_ROW = 'tr[tabindex], div[role="button"][tabindex]';
const BW_CARD = "article.bw-card";
const BW_ROW = ".discovery-list-row";
/** Any card or row: a stand-in inside one (its star, its Connect button) is not the panel. */
const ITEMS = `${CARD}, ${ROW}, ${PLAIN_ROW}, ${BW_CARD}, ${BW_ROW}, button.group, [data-name="FavViewCard"], [data-name="CreatedDirectoryRow"]`;
/** Cards or rows on the page, outside any pop-up, in page order. */
const onPage = (selector: string) => all(selector).filter((el) => !inPopup(el));
/** The second item's card or row. The pop-up or panel is then checked to hold that item. */
function second(selector: string) {
  const found = onPage(selector);
  if (found.length !== rows.length)
    throw new Error(
      `Expected ${rows.length} "${selector}", found ${found.length}: ${
        found.map((el) => (el.textContent ?? "").replace(/\s+/g, " ").slice(0, 120)).join(" | ") ||
        page()
          .innerHTML.replace(/<svg.*?<\/svg>/g, "")
          .slice(0, 1500)
      }`,
    );
  return found[1]!;
}
/** The one card or row showing this text. */
function showing(selector: string, label: RegExp) {
  const found = onPage(selector).filter((el) => label.test(el.textContent ?? ""));
  if (found.length !== 1)
    throw new Error(
      `Expected one "${selector}" showing ${label}, found ${found.length}: ${page()
        .innerHTML.replace(/<svg.*?<\/svg>/g, "")
        .slice(0, 2500)}`,
    );
  return found[0]!;
}
/**
 * A real click on the card's or row's own element: the title (or the part named), or the row's
 * own background. It is never one of the card's buttons or links, unless the whole card is one.
 */
async function clickOn(card: HTMLElement, part?: string) {
  const el = part
    ? card.querySelector<HTMLElement>(part)
    : card.matches(`${ROW}, ${BW_ROW}, tr, div[role="button"]`)
      ? card
      : (card.querySelector<HTMLElement>("[data-card-title]") ?? card.querySelector("h3"));
  if (!el) throw new Error(`Nothing to click in ${card.outerHTML.slice(0, 400)}`);
  const control = el.closest("button, a");
  if (control && control !== card) throw new Error("The click target is a button or a link");
  await act(async () => el.click());
}

type Page = {
  name: string;
  render: () => React.ReactElement;
  /** Put the page in a view before it renders (saved view or URL). */
  before?: (view: View) => void;
  /** Pages whose view is not saved: press the view button after rendering. */
  pressView?: boolean;
  /** The second item's card or row in this view. */
  card: (view: View) => HTMLElement;
  /** The part of the card to click, when it is not the title or the row itself. */
  part?: string;
  /** The view the page would reopen in: its saved key or the URL's view. */
  saved: () => unknown;
  /** Pop-ups on screen, when the page uses its own pop-up instead of the shared Dialog marker. */
  popups?: () => Element[];
  /** Where Split shows the item, when it is not a panel stand-in that was given the item. */
  panelShows?: () => boolean;
  /** Pages that have no narrow-screen pop-up in Split keep the panel there. */
  narrowSplit: "popup" | "panel";
};
const key = (k: string) => () => state.storage.get(k);
const urlView = () => state.search["view"];
const cardsAndRows = (view: View) => second(view === "list" ? ROW : CARD);
const cardsAndPlainRows = (view: View) => second(view === "list" ? PLAIN_ROW : CARD);
const extraPanel = (from: Element) =>
  all('[data-company-selected="true"]', from).filter(
    (x) =>
      // Listing view: the real panel, showing the extra profile's ref. Exclusive view: its stand-in.
      (x.querySelector("[data-company-panel-header]") && /INV-2/.test(x.textContent ?? "")) ||
      markers("BuyerPrivatePanel", x).some((m) => given(m)["investorId"] === EXTRA),
  );

const pages: Page[] = [
  {
    name: "Seller › My Company",
    render: () => routePage(SellerMyCompany),
    before: (v) => void (state.search = { view: v }),
    card: cardsAndRows,
    saved: urlView,
    narrowSplit: "panel",
  },
  {
    name: "Buyer › My Company (Control's extra managed profile)",
    render: () => <BuyerMyCompany />,
    pressView: true,
    card: (view) => showing(view === "list" ? ROW : CARD, EXTRA_LABEL),
    saved: () => undefined,
    popups: () => dialogs().filter((d) => extraPanel(d).length === 1),
    panelShows: () => extraPanel(page()).some((x) => !inPopup(x)),
    narrowSplit: "popup",
  },
  {
    name: "Advisor › My Company",
    render: () => <AdvisorMyCompany />,
    pressView: true,
    card: cardsAndRows,
    saved: () => undefined,
    panelShows: () => second(CARD).matches(".standard-card-selected"),
    narrowSplit: "popup",
  },
  {
    name: "Seller › Browse investors",
    render: () => <InvestorBrowse />,
    before: (v) => void state.storage.set("ps-investor-browse-view", v),
    card: cardsAndRows,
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
    card: cardsAndRows,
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
      card: cardsAndRows,
      saved: key("sp2.advisors.view"),
      narrowSplit: "panel",
    }),
  ),
  {
    name: "Seller › My watchlist",
    render: () => <SellerFavourites />,
    before: (v) => void state.storage.set("ps-seller-favourites-view", v),
    card: cardsAndPlainRows,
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
    card: cardsAndPlainRows,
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
    card: cardsAndPlainRows,
    saved: key("ps-advisor-browse-view"),
    narrowSplit: "popup",
  },
  {
    name: "Businesses Wanted",
    render: () => <BusinessesWantedPage />,
    before: (v) => void state.storage.set("ps-businesses-wanted-layout", v),
    card: (view) => second(view === "list" ? BW_ROW : BW_CARD),
    saved: key("ps-businesses-wanted-layout"),
    // Its pop-up is the buy order's details, drawn outside the Split panel.
    popups: () => bwPopups(SECOND),
    panelShows: () => bwPanel(SECOND),
    narrowSplit: "panel",
  },
  {
    name: "Admin › Startups Directory",
    render: () => routePage(StartupsDirectory),
    before: (v) => void (state.search = { view: v }),
    card: (view) => second(view === "grid" ? CARD : "button.group"),
    saved: urlView,
    narrowSplit: "panel",
  },
  {
    name: "Admin › Investors Directory",
    render: () => routePage(InvestorsDirectory),
    before: (v) => void (state.search = { view: v }),
    card: (view) => second(view === "grid" ? CARD : "button.group"),
    saved: urlView,
    narrowSplit: "panel",
  },
  {
    name: "Admin › Advisors Directory",
    render: () => routePage(AdvisorsDirectory),
    before: (v) => void (state.search = { view: v }),
    card: (view) => second(view === "grid" ? CARD : PLAIN_ROW),
    saved: urlView,
    narrowSplit: "popup",
  },
];
const bwDetails = (id: string) =>
  markers("BuyOrderDetails").filter((d) => (given(d)["card"] as { id: string }).id === id);
const bwPopups = (id: string) => bwDetails(id).filter((d) => !given(d)["embedded"]);
const bwPanel = (id: string) => bwDetails(id).some((d) => given(d)["embedded"] === true);

async function open(p: Page, view: View) {
  p.before?.(view);
  await render(p.render());
  if (p.pressView) await pressView(view);
  expect(viewNow()).toBe(view);
}
/** The page without its cards, rows and pop-ups: what is left is the panel side. */
function besideTheList() {
  const copy = page().cloneNode(true) as HTMLElement;
  for (const el of all(`${ITEMS}, [data-name="Dialog"]`, copy)) el.remove();
  return copy.textContent ?? "";
}
/** A pop-up holds the item when a stand-in in it was given the item, or it shows the item's name. */
const holds = (d: Element, id: string, label: RegExp) =>
  shows(d, id) || label.test(d.textContent ?? "");
const popups = (p: Page) =>
  p.popups ? p.popups() : dialogs().filter((d) => holds(d, SECOND, SECOND_LABEL));
const panelShows = (p: Page) =>
  p.panelShows
    ? p.panelShows()
    : all("[data-name]").some((n) => !inPopup(n) && !n.closest(ITEMS) && gave(n, SECOND)) ||
      SECOND_LABEL.test(besideTheList()) ||
      state.search["selected"] === SECOND;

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

for (const p of pages) {
  describe(p.name, () => {
    for (const view of ["grid", "list"] as const) {
      it(`${view}: a real click on the ${view === "grid" ? "card" : "row"} opens the pop-up with that item, and the view and saved view stay`, async () => {
        await open(p, view);
        const saved = p.saved();
        expect(popups(p)).toHaveLength(0);
        await clickOn(p.card(view), p.part);
        expect(popups(p)).toHaveLength(1);
        expect(viewNow()).toBe(view);
        expect(p.saved()).toBe(saved);
        expect(state.search["view"] ?? view).toBe(view);
      });
    }
    it("split: a real click on the card shows that item in the panel, and no pop-up opens", async () => {
      await open(p, "split");
      const saved = p.saved();
      expect(panelShows(p)).toBe(false);
      await clickOn(p.card("split"), p.part);
      expect(popups(p)).toHaveLength(0);
      expect(dialogs()).toHaveLength(0);
      expect(panelShows(p)).toBe(true);
      expect(viewNow()).toBe("split");
      expect(p.saved()).toBe(saved);
    });
    it(`split below 1100px: ${p.narrowSplit === "popup" ? "the pop-up opens" : "the page keeps its own panel"}, and the view stays`, async () => {
      state.wide = false;
      await open(p, "split");
      await clickOn(p.card("split"), p.part);
      expect(popups(p)).toHaveLength(p.narrowSplit === "popup" ? 1 : 0);
      expect(viewNow()).toBe("split");
    });
  });
}

/* ------------------------- the cases named in the briefs ------------------------- */

describe("Buyer › My Company", () => {
  for (const view of ["grid", "list"] as const) {
    it(`${view}: a real click on the account's own profile opens it in the pop-up, and the view stays`, async () => {
      await render(<BuyerMyCompany />);
      await pressView(view);
      const own = onPage(view === "list" ? ROW : CARD).filter(
        (el) => !EXTRA_LABEL.test(el.textContent ?? "") && !/INV-2/.test(el.outerHTML),
      );
      expect(own).toHaveLength(1);
      await clickOn(own[0]!);
      expect(dialogs()).toHaveLength(1);
      // The pop-up holds the own profile's panel, not an extra profile's.
      expect(all("[data-company-selected]", dialogs()[0]!)).toHaveLength(0);
      expect(viewNow()).toBe(view);
    });
  }
});

describe("Advisor › Browse marketplace and watchlist", () => {
  for (const [name, el, storageKey] of [
    ["Browse marketplace", () => <AdvisorBrowse />, "ps-advisor-browse-view"],
    ["My watchlist", () => <AdvisorFavourites />, "ps-advisor-fav-view"],
  ] as const) {
    it(`${name}: after a real click on a card in Grid, the saved view is still Grid`, async () => {
      state.persona = "advisor";
      state.storage.set(storageKey, "grid");
      state.queries["advisor-favourites"] = rows.map((r) => ({
        kind: "investor",
        id: r.id,
        at: "2026-12-01",
      }));
      await render(el());
      await clickOn(second(CARD));
      expect(state.storage.get(storageKey)).toBe("grid");
      expect(viewNow()).toBe("grid");
      expect(dialogs().filter((d) => holds(d, SECOND, SECOND_LABEL))).toHaveLength(1);
    });
    it(`${name}: someone whose saved view is Split keeps Split`, async () => {
      state.persona = "advisor";
      state.storage.set(storageKey, "split");
      state.queries["advisor-favourites"] = rows.map((r) => ({
        kind: "investor",
        id: r.id,
        at: "2026-12-01",
      }));
      await render(el());
      expect(viewNow()).toBe("split");
      expect(state.storage.get(storageKey)).toBe("split");
    });
  }
});

describe("Admin › Advisors Directory", () => {
  it("grid: the pop-up is in the URL as ?panel=, and ?view= is untouched", async () => {
    state.search = { view: "grid" };
    await render(routePage(AdvisorsDirectory));
    await clickOn(second(CARD));
    expect(state.search).toEqual({ view: "grid", panel: SECOND });
  });
  it("a ?panel= link opens the pop-up for that firm", async () => {
    state.search = { view: "list", panel: SECOND };
    await render(routePage(AdvisorsDirectory));
    expect(dialogs().filter((d) => holds(d, SECOND, SECOND_LABEL))).toHaveLength(1);
  });
});

/* ------------------------------ Businesses Wanted ------------------------------ */

describe("Businesses Wanted: a click anywhere on a buy order opens its pop-up", () => {
  const SAVED = "ps-businesses-wanted-layout";
  const kinds = {
    Sealed: { kind: "sealed" },
    "not sealed": { kind: "advertisement" },
    "the user's own": { kind: "advertisement", yours: true, appsTotal: 2, appsNew: 1 },
  } as const;
  /** The page with the second buy order of this kind, for this role, in this view. */
  async function wanted(role: string, more: Record<string, unknown>, view: View) {
    state.persona = role;
    state.storage.set(SAVED, view);
    state.queries["buy-orders"] = { cards: [order(0), order(1, more), order(2)] };
    state.queries["buy-orders-apply-ctx"] = {
      state: "approved",
      listing: {
        id: "mine",
        codeName: "Mine",
        ref: "PS-1",
        sector: "Food",
        province: "Bangkok",
        country: "Thailand",
        revenue: null,
        dealType: null,
      },
    };
    await render(<BusinessesWantedPage />);
    expect(viewNow()).toBe(view);
  }
  const press = (el: Element | null | undefined) => {
    if (!el) throw new Error("Button missing");
    return act(async () => (el as HTMLElement).click());
  };
  const button = (from: Element, text: RegExp) =>
    all("button, a", from).find(
      (b) => text.test(b.textContent ?? "") || text.test(b.getAttribute("aria-label") ?? ""),
    );
  const stayed = (view: View) => {
    expect(viewNow()).toBe(view);
    expect(state.storage.get(SAVED)).toBe(view);
  };

  for (const role of ["seller", "buyer", "advisor"] as const)
    for (const [name, more] of Object.entries(kinds)) {
      it(`${role}, ${name} buy order, Grid: a click on the requirement box opens the pop-up, and the page stays in Grid`, async () => {
        await wanted(role, more, "grid");
        expect(markers("BuyOrderDetails")).toHaveLength(0);
        await clickOn(second(BW_CARD), ".bw-box");
        expect(bwPopups(SECOND)).toHaveLength(1);
        expect(markers("BuyOrderDetails")).toHaveLength(1);
        stayed("grid");
      });
      it(`${role}, ${name} buy order, List: a click on the row opens the pop-up, and the page stays in List`, async () => {
        await wanted(role, more, "list");
        await clickOn(second(BW_ROW));
        expect(bwPopups(SECOND)).toHaveLength(1);
        expect(markers("BuyOrderDetails")).toHaveLength(1);
        stayed("list");
      });
      it(`${role}, ${name} buy order, Split: a click on the card shows it in the panel, and no pop-up opens`, async () => {
        await wanted(role, more, "split");
        expect(bwPanel(SECOND)).toBe(false);
        await clickOn(second(BW_CARD), ".bw-box");
        expect(bwPanel(SECOND)).toBe(true);
        expect(markers("BuyOrderDetails").filter((d) => !given(d)["embedded"])).toHaveLength(0);
        stayed("split");
      });
    }

  for (const [part, selector] of [
    ["the cover", ".bw-card-cover"],
    ["the title", ".bw-title-row h3"],
    ["the description", ".bw-desc"],
    ["the requirement box", ".bw-box"],
    ["the SEALED watermark", ".bw-watermark"],
    ["the card's own edge", ""],
  ] as const)
    it(`Grid, Sealed buy order: a click on ${part} opens the pop-up`, async () => {
      await wanted("seller", kinds.Sealed, "grid");
      const card = second(BW_CARD);
      const el = selector ? card.querySelector<HTMLElement>(selector) : card;
      expect(el).not.toBeNull();
      await act(async () => el!.click());
      expect(bwPopups(SECOND)).toHaveLength(1);
      stayed("grid");
    });

  it("Grid: the card is the click target, with a pointer cursor class, and focus moves to View details", async () => {
    await wanted("seller", kinds.Sealed, "grid");
    const card = second(BW_CARD);
    expect(card.classList.contains("bw-clickable")).toBe(true);
    await clickOn(card, ".bw-box");
    expect(document.activeElement).toBe(card.querySelector("[data-bw-details]"));
  });

  it("Split: the card inside the list is not a second click target", async () => {
    await wanted("seller", kinds.Sealed, "split");
    expect(second(BW_CARD).classList.contains("bw-clickable")).toBe(false);
  });

  it("Grid: Show more / Show less, Share and Apply keep their own action and don't open the pop-up", async () => {
    await wanted("seller", kinds["not sealed"], "grid");
    const card = second(BW_CARD);
    await press(button(card, /Show more/));
    expect(card.classList.contains("bw-open")).toBe(true);
    await press(button(card, /Show less/));
    expect(card.classList.contains("bw-open")).toBe(false);
    expect(markers("BuyOrderDetails")).toHaveLength(0);

    await press(button(card, /Share/));
    expect(markers("ShareDialog")).toHaveLength(1);
    expect(markers("BuyOrderDetails")).toHaveLength(0);

    await press(button(card, /Apply/));
    expect(markers("ApplyDialog")).toHaveLength(1);
    expect(markers("BuyOrderDetails")).toHaveLength(0);
    stayed("grid");
  });

  it("Grid: View details still opens the pop-up, once", async () => {
    await wanted("seller", kinds.Sealed, "grid");
    await press(button(second(BW_CARD), /View details/));
    expect(bwPopups(SECOND)).toHaveLength(1);
    expect(markers("BuyOrderDetails")).toHaveLength(1);
  });

  it("Grid, the user's own buy order: Applications keeps its link and doesn't open the pop-up", async () => {
    await wanted("buyer", kinds["the user's own"], "grid");
    const link = button(second(BW_CARD), /Applications/);
    expect(given(link!)["to"]).toBe("/marketplace/pipeline/invitations");
    await press(link);
    expect(markers("BuyOrderDetails")).toHaveLength(0);
  });

  it("List: Share and Apply keep their own action; View details and the sector name open the pop-up once", async () => {
    await wanted("seller", kinds["not sealed"], "list");
    const row = second(BW_ROW);
    await press(button(row, /Share/));
    expect(markers("ShareDialog")).toHaveLength(1);
    expect(markers("BuyOrderDetails")).toHaveLength(0);
    await press(button(row, /Apply/));
    expect(markers("ApplyDialog")).toHaveLength(1);
    expect(markers("BuyOrderDetails")).toHaveLength(0);
    stayed("list");
  });
  for (const [name, text] of [
    ["View details", /View details/],
    ["the sector name", /^Food$/],
  ] as const)
    it(`List: ${name} opens the pop-up once`, async () => {
      await wanted("seller", kinds.Sealed, "list");
      await press(button(second(BW_ROW), text));
      expect(bwPopups(SECOND)).toHaveLength(1);
      expect(markers("BuyOrderDetails")).toHaveLength(1);
      stayed("list");
    });

  it("a click that ends a text selection opens nothing", async () => {
    await wanted("seller", kinds.Sealed, "grid");
    vi.stubGlobal("getSelection", () => ({ toString: () => "Company 1" }));
    await clickOn(second(BW_CARD), ".bw-desc");
    expect(markers("BuyOrderDetails")).toHaveLength(0);
  });
});

/* ---------------- Show more, the star and a card's buttons ---------------- */

describe("Show more, the star and a card's buttons never open the item", () => {
  for (const p of pages)
    for (const view of ["grid", "list"] as const)
      it(`${p.name}, ${view}: a real click on each button or link in the ${view === "grid" ? "card" : "row"} opens no pop-up, and the view stays`, async () => {
        await open(p, view);
        const card = p.card(view);
        // Left out: the buttons whose own action is to open the item (a card's title link, its
        // keyboard way in; a buy order's View details and sector name).
        const controls = all("button, a", card).filter(
          (b) =>
            !b.matches(".standard-card-title-link, [data-bw-details], .discovery-list-name") &&
            !(b as HTMLButtonElement).disabled,
        );
        for (const b of controls) {
          await act(async () => b.click());
          expect(popups(p), `after ${b.outerHTML.slice(0, 160)}`).toHaveLength(0);
          expect(viewNow()).toBe(view);
        }
      });

  it.each([false, true])("Grid and Split cards (eligibility review: %s): Show more opens the card's extra rows only; the title opens the item", async (sealed) => {
    const real = await vi.importActual<
      typeof import("../../src/components/marketplace/standard-browse-card")
    >("@/components/marketplace/standard-browse-card");
    const onOpen = vi.fn();
    await render(
      <real.StandardBrowseCard
        title="Company 1"
        sealed={sealed ? { label: "Eligibility review by PitchSnack" } : null}
        refNo="INV-1"
        cover={(c) => <div>{c}</div>}
        figures={[]}
        fit={{ label: "Fit" }}
        textRow={{ label: "Text" }}
        more={<p>More</p>}
        topRight={<button type="button">star</button>}
        onOpen={onOpen}
      />,
    );
    const card = page().querySelector<HTMLElement>(CARD)!;
    for (const b of all("button", card).filter((x) => !x.matches(".standard-card-title-link"))) {
      await act(async () => b.click());
      expect(onOpen, `a click on ${b.outerHTML.slice(0, 120)}`).not.toHaveBeenCalled();
    }
    expect(card.dataset["expanded"]).toBe("true");
    await clickOn(card);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("List rows: the star and the Connect button don't reach the row; the row's background opens it", async () => {
    const real = await vi.importActual<
      typeof import("../../src/components/marketplace/browse-list-view")
    >("@/components/marketplace/browse-list-view");
    const onOpen = vi.fn();
    const star = vi.fn();
    const connect = vi.fn();
    await render(
      <real.InvestorListRow
        i={{ ...rows[1]!, managed: false } as never}
        star={
          <button type="button" onClick={star}>
            star
          </button>
        }
        connect={
          <button type="button" onClick={connect}>
            connect
          </button>
        }
        onOpen={onOpen}
      />,
    );
    const row = page().querySelector<HTMLElement>(ROW)!;
    for (const b of all("button", row)) await act(async () => b.click());
    expect(star).toHaveBeenCalledTimes(1);
    expect(connect).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
    await clickOn(row);
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("the stars save without their click reaching the card", async () => {
    const real = await vi.importActual<
      typeof import("../../src/components/marketplace/listing-panel")
    >("@/components/marketplace/listing-panel");
    for (const star of [
      (save: () => void) => <StarBtn saved={false} onClick={save} />,
      (save: () => void) => <real.SaveButton saved={false} onClick={save} />,
      (save: () => void) => <real.SaveButton square saved={false} onClick={save} />,
    ]) {
      const save = vi.fn();
      const card = vi.fn();
      await render(<div onClick={card}>{star(save)}</div>);
      await act(async () => page().querySelector("button")!.click());
      expect(save).toHaveBeenCalledTimes(1);
      expect(card).not.toHaveBeenCalled();
      await act(async () => root?.unmount());
      host?.remove();
      root = undefined;
      host = undefined;
    }
  });

  it("Admin › Advisors Directory: the star on a card saves without opening the firm", async () => {
    state.search = { view: "split" };
    await render(routePage(AdvisorsDirectory));
    const star = all('button[aria-label="Add to favourites"]')[1]!;
    await act(async () => star.click());
    expect(state.search).toEqual({ view: "split" });
    expect(dialogs()).toHaveLength(0);
  });
});


describe("Advisor setup panel without the removed Browse preview",()=>{
 it("shows the setup banner without a Browse card",async()=>{const f={...firms[0],setupDoneAt:null,status:"draft"} as unknown as import("../../src/lib/advisor-firm").AdvisorFirm;await render(<FirmPanel f={f}/>);expect(page().querySelector('[data-setup-start]')).toBeTruthy();expect(page().querySelector('.standard-browse-card')).toBeNull();});
});
vi.mock("@/lib/eligibility-review.functions", async () => (await import("../eligibility/functions-mock")).default);
