/**
 * Browse investors, Browse listings and Browse advisors, List view (brief of 17 Dec):
 * the columns, the picture's icon and the figures. Browser-safe; every value comes
 * from the DTO the page's Grid and Split already hold.
 */
import { INDIVIDUAL_TYPE, bahtCardText, bandOf } from "@/lib/investor-bands";
import { isCorporateBuyer } from "@/lib/investor-browse";

export type ListKind = "investor" | "listing" | "advisor";

/** Each page's columns; the header row and every row share them, so a heading sits over its figures. */
export const LIST_COLUMNS: Record<ListKind, string> = {
  investor: "minmax(0, 2.5fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) 210px",
  listing: "minmax(0, 3.2fr) minmax(0, .9fr) minmax(0, 1.45fr) minmax(0, .9fr) 180px",
  advisor:
    "minmax(0, 2.7fr) minmax(0, 1.6fr) minmax(0, 1fr) minmax(0, .55fr) minmax(0, .8fr) 140px",
};
/**
 * My Company's List (brief of 19 Dec): its own columns, with Status last and no buttons.
 * The Browse pages keep LIST_COLUMNS.
 */
export const OWNER_LIST_COLUMNS: Record<ListKind, string> = {
  listing: "minmax(0, 3.1fr) minmax(0, 1.3fr) minmax(0, .85fr) minmax(0, .85fr) 120px",
  investor: "minmax(0, 2.9fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.1fr) 120px",
  advisor:
    "minmax(0, 3fr) minmax(0, 1.5fr) minmax(0, .95fr) minmax(0, .55fr) minmax(0, .8fr) 120px",
};
export const ownerListColumns = (kind: ListKind): string => OWNER_LIST_COLUMNS[kind];
export const OWNER_LIST_GAP = 14;
/** A value that hasn't been added, on My Company's List only; the Browse rows keep their blanks. */
export const notAddedYet = (th: boolean) => (th ? "ยังไม่ได้เพิ่ม" : "Not added yet");
export const LIST_GAP: Record<ListKind, number> = { investor: 16, listing: 14, advisor: 14 };

/** One lucide icon per sector, the same for every listing in it; no sector gets the briefcase. */
export const SECTOR_ICONS: Record<string, string> = {
  "Information & Communication Technology": "laptop",
  Packaging: "package",
  "Health Care Services": "heart-pulse",
  "Industrial Materials & Machinery": "factory",
  "Property Development": "building-2",
  "Food & Beverage": "utensils",
  Agribusiness: "leaf",
  "Transportation & Logistics": "truck",
  Commerce: "shopping-cart",
  "Media & Publishing": "newspaper",
  "Professional Services": "handshake",
  "Tourism & Leisure": "tree-palm",
  "Electronic Components": "cpu",
  "Finance & Securities": "trending-up",
  Insurance: "shield-check",
  Banking: "landmark",
  Fashion: "shirt",
  "Home & Office Products": "armchair",
  "Personal Products & Pharmaceuticals": "pill",
  "Construction Services": "hard-hat",
  Automotive: "car",
  Other: "layout-grid",
};
export const NO_SECTOR_ICON = "briefcase";
export const sectorIcon = (sector: string | null | undefined): string =>
  (sector && SECTOR_ICONS[sector.trim()]) || NO_SECTOR_ICON;

/** The public year the Grid card's Revenue figure carries. */
export const LIST_REVENUE_FY = "25";
export const revenueHeading = (th: boolean, fy: string = LIST_REVENUE_FY) =>
  th ? `รายได้ปี ${Number(`20${fy}`) + 543}` : `Revenue FY${fy}`;

export type ListFigure = { top: string; under: string; note?: string };
const BLANK: ListFigure = { top: "", under: "" };
/** The US$ band on top, the baht band in brackets under it; blank when the band isn't given. */
export function bandFigure(key: string | null | undefined, language: string): ListFigure {
  const b = bandOf(key);
  if (!b) return BLANK;
  return { top: b.label, under: `(${bahtCardText(key, language) ?? b.baht})` };
}

type FigureSource = {
  type: string | null;
  relation?: "individual" | "corporate" | "agent" | null;
  ticketBand: string | null;
  aumBand: string | null;
  revBand: string | null;
};
/** Ticket size, AUM or group revenue, Min. target revenue: the bands the investor's card shows. */
export function investorFigures(
  i: FigureSource,
  language: string,
): { ticket: ListFigure; aum: ListFigure; revenue: ListFigure } {
  const individual =
    i.relation === "individual" ||
    i.relation === "agent" ||
    i.type === INDIVIDUAL_TYPE ||
    /advis[eo]r|representative/i.test(i.type ?? "");
  const aum = individual ? BLANK : bandFigure(i.aumBand, language);
  return {
    ticket: bandFigure(i.ticketBand, language),
    aum:
      aum.top && isCorporateBuyer(i.type)
        ? { ...aum, note: language === "th" ? "รายได้ของกลุ่ม" : "Group revenue" }
        : aum,
    revenue: bandFigure(i.revBand, language),
  };
}

/** Up to two initials, as the cards draw them when there is no logo. */
export const listInitials = (name: string | null | undefined): string =>
  (name ?? "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0] ?? "")
    .join("")
    .toUpperCase();

/** Line 2 of a row: the parts that are given, joined by " · ". */
export const listLine = (...parts: (string | null | undefined | false)[]): string =>
  parts.filter((p): p is string => !!p && !!p.trim()).join(" · ");

/* The header rows. Where the card already has a Thai text for the same thing, t() supplies it. */
export function investorListHeadings(th: boolean, t: (s: string) => string): string[] {
  return [
    th ? "นักลงทุน" : "Investor",
    t("Ticket size"),
    th ? "AUM หรือรายได้ของกลุ่ม" : "AUM or group revenue",
    t("Min. target revenue"),
  ];
}

export function listingListHeadings(th: boolean, t: (s: string) => string): string[] {
  return [th ? "ธุรกิจ" : "Listing", revenueHeading(th), t("Sector"), t("Asking price")];
}

export function advisorListHeadings(th: boolean, t: (s: string) => string): string[] {
  return [
    th ? "บริษัทที่ปรึกษา" : "Firm",
    th ? "บริการ" : "Services",
    th ? "ขนาดดีลโดยทั่วไป" : "Typical deal size",
    th ? "ขนาดทีม" : "Team size",
    th ? "คะแนน" : t("Rating"),
  ];
}

/** My Company's List: each role's headings, Status last. */
export function ownerListHeadings(kind: ListKind, th: boolean, t: (s: string) => string): string[] {
  const status = th ? "สถานะ" : "Status";
  if (kind === "listing")
    return [th ? "ธุรกิจ" : "Business", t("Sector"), revenueHeading(th), t("Asking price"), status];
  if (kind === "investor") {
    const h = investorListHeadings(th, t);
    return [
      th ? "โปรไฟล์นักลงทุน" : "Investor profile",
      h[1] ?? "",
      h[2] ?? "",
      h[3] ?? "",
      status,
    ];
  }
  const h = advisorListHeadings(th, t);
  return [h[0] ?? "", h[1] ?? "", th ? "ขนาดดีล" : "Deal size", h[3] ?? "", h[4] ?? "", status];
}
