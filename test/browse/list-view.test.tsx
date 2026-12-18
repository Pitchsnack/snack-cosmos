import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    to,
    children,
    className,
    ...rest
  }: {
    to: string;
    children: ReactNode;
    className?: string;
  }) => (
    <a href={to} className={className} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/common/managed-badge", () => ({
  ManagedBadge: () => <span data-managed>Managed by</span>,
}));
vi.mock("@/components/marketplace/buyer-browse-card", () => ({
  TypeIcon: ({ type }: { type: string | null }) => <i data-type-icon={type ?? ""} />,
}));
vi.mock("@/components/advisor/advisor-firm-card", () => ({
  ServiceChip: ({ name }: { name: string }) => <span data-service>{name}</span>,
}));
vi.mock("@/components/hidden-profile/public-listing-card", () => ({
  useMediaUrl: (path: string | null) => (path ? `https://signed.test/${path}` : null),
}));

import {
  BrowseListHead,
  FirmListView,
  InvestorListRow,
  ListingListRow,
} from "@/components/marketplace/browse-list-view";
import {
  LIST_COLUMNS,
  advisorListHeadings,
  investorFigures,
  investorListHeadings,
  listingListHeadings,
  sectorIcon,
} from "@/lib/browse-list";
import type { PublicInvestor } from "@/lib/investor-browse";
import type { SellerFavPrivate } from "@/lib/investor-browse.functions";
import type { FavPrivate } from "@/lib/favourites.functions";
import type { PublicListing } from "@/lib/public-listing";
import type { AdvisorFirm } from "@/lib/advisor-firm";
import { PIPELINE_ACTION } from "@/components/marketplace/pipeline-action";

const same = (s: string) => s;
const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);
/** The text of each figure cell, in column order, with the narrow-screen label removed. */
const figures = (markup: string) =>
  [
    ...markup.matchAll(/data-list-figure="([^"]*)">(.*?)<\/div>(?=<div class="bl-(?:fig|acts))/gs),
  ].map((m) => [
    m[1],
    (m[2] ?? "")
      .replace(/<span class="bl-fig-label">.*?<\/span>/, "")
      .replace(/<[^>]+>/g, "|")
      .replace(/\|+/g, "|")
      .replace(/^\||\|$/g, ""),
  ]);

const investor = (over: Partial<PublicInvestor> = {}): PublicInvestor & { status?: string } => ({
  id: "inv-1",
  refNo: "INV-1001",
  codeName: "Private Equity",
  name: null,
  type: "Private Equity",
  city: "Bangkok",
  country: "Thailand",
  description: null,
  sectors: [],
  stages: [],
  dealTypes: [],
  geography: null,
  verified: false,
  proofOfFunds: false,
  aumBand: "aum_50_100",
  ticketBand: "tkt_5_10",
  revBand: "rev_3_8",
  relation: null,
  aumLabel: null,
  ticketLabel: null,
  revLabel: null,
  ...over,
});
const investorPriv = (over: Partial<SellerFavPrivate> = {}) =>
  ({
    investor_name: "Lakeshore Capital",
    investor_type: "Private Equity",
    acts_for_types: [],
    country: "Thailand",
    city: "Bangkok",
    logo_signed_url: "https://signed.test/lakeshore.png",
    aum_band: "aum_50_100",
    ticket_band: "tkt_5_10",
    revenue_min_band: "rev_3_8",
    ndaApprovedAt: "2026-12-11T03:00:00Z",
    ndaValidUntil: "2027-12-11T03:00:00Z",
    ...over,
  }) as SellerFavPrivate;

const listing = (over: Partial<PublicListing> = {}) =>
  ({
    id: "l-1",
    refNo: "PS-1004",
    codeName: "Project Mango",
    headline: "Regional packaging maker with export customers",
    description: "",
    sector: "Packaging",
    location: "Rayong, Thailand",
    revenueBand: "฿50M – 100M",
    hasFinancials: true,
    productTags: [],
    marketTags: [],
    certifications: [],
    ...over,
  }) as unknown as PublicListing;
const listingPriv = (over: Partial<FavPrivate> = {}) =>
  ({
    companyName: "Siam Box Co., Ltd.",
    logoPath: "logos/siam-box.png",
    description: null,
    location: "Rayong",
    fy: 2025,
    revenue: 84_500_000,
    ndaApprovedAt: "2026-12-09T03:00:00Z",
    ndaValidUntil: "2027-12-09T03:00:00Z",
    ...over,
  }) as FavPrivate;

const firm = (over: Partial<AdvisorFirm> = {}) =>
  ({
    id: "f-1",
    name: "Harbour Advisory",
    refNo: "ADV-1003",
    firmType: "M&A advisory",
    city: "Bangkok",
    logoUrl: "https://cdn.test/harbour.png",
    services: ["Sell-side M&A", "Valuation", "Due diligence", "Legal"],
    dealBand: "deal_1_5",
    teamSize: 12,
    verifiedAt: "2026-11-01",
    managed: false,
    reviews: [],
    ...over,
  }) as unknown as AdvisorFirm;

describe("Browse List views: the header row (17 Dec)", () => {
  it("names each page's columns in order, in English and Thai", () => {
    expect(investorListHeadings(false, same)).toEqual([
      "Investor",
      "Ticket size",
      "AUM or group revenue",
      "Min. target revenue",
    ]);
    expect(listingListHeadings(false, same)).toEqual([
      "Listing",
      "Revenue FY25",
      "Sector",
      "Asking price",
    ]);
    expect(advisorListHeadings(false, same)).toEqual([
      "Firm",
      "Services",
      "Typical deal size",
      "Team size",
      "Rating",
    ]);
    expect(investorListHeadings(true, same)[0]).toBe("นักลงทุน");
    expect(investorListHeadings(true, same)[2]).toBe("AUM หรือรายได้ของกลุ่ม");
    expect(listingListHeadings(true, same).slice(0, 2)).toEqual(["ธุรกิจ", "รายได้ปี 2568"]);
    expect(advisorListHeadings(true, same)).toEqual([
      "บริษัทที่ปรึกษา",
      "บริการ",
      "ขนาดดีลโดยทั่วไป",
      "ขนาดทีม",
      "คะแนน",
    ]);
  });
  it("gives the header row and the rows the same columns, with nothing over the buttons", () => {
    const head = html(
      <BrowseListHead kind="investor" headings={investorListHeadings(false, same)} />,
    );
    const row = html(<InvestorListRow i={investor()} onOpen={() => {}} />);
    const colsOf = (m: string) => /--bl-cols:([^;"]+)/.exec(m)?.[1];
    expect(colsOf(head)).toBe(LIST_COLUMNS.investor);
    expect(colsOf(row)).toBe(LIST_COLUMNS.investor);
    expect(head.match(/role="columnheader"/g)).toHaveLength(4);
    expect(head).toMatch(/<span aria-hidden="true"><\/span><\/div>$/);
  });
});

describe("Browse investors List row", () => {
  it("puts the three figures in their own columns: the US$ band over the baht band", () => {
    const m = html(<InvestorListRow i={investor()} onOpen={() => {}} />);
    expect(figures(m)).toEqual([
      ["Ticket size", "US$5M – 10M|(THB 150M – 300M)"],
      ["AUM or group revenue", "US$50M – 100M|(THB 1.5B – 3B)"],
      ["Min. target revenue", "US$3M – 8M|(THB 100M – 250M)"],
    ]);
    expect(m).toContain('Private Equity <span class="bl-ref">· INV-1001</span>');
  });
  it("leaves a value that isn't given blank: no dash and no Not stated", () => {
    const m = html(
      <InvestorListRow
        i={investor({
          type: "Individual Investor",
          relation: "individual",
          revBand: null,
          country: null,
        })}
        onOpen={() => {}}
      />,
    );
    expect(figures(m)).toEqual([
      ["Ticket size", "US$5M – 10M|(THB 150M – 300M)"],
      ["AUM or group revenue", ""],
      ["Min. target revenue", ""],
    ]);
    expect(m).not.toMatch(/—|Not stated/);
    // The country line keeps its place when there's none.
    expect(m).toMatch(/data-list-line2="true"><\/div>/);
  });
  it("labels a corporate investor's figure Group revenue", () => {
    expect(
      investorFigures(
        { type: "Corporate Buyer", ticketBand: null, aumBand: "aum_50_100", revBand: null },
        "en",
      ).aum.note,
    ).toBe("Group revenue");
    expect(
      investorFigures(
        { type: "Corporate Buyer", ticketBand: null, aumBand: "aum_50_100", revBand: null },
        "th",
      ).aum.note,
    ).toBe("รายได้ของกลุ่ม");
    expect(
      investorFigures(
        { type: "Private Equity", ticketBand: null, aumBand: "aum_50_100", revBand: null },
        "en",
      ).aum.note,
    ).toBeUndefined();
  });
  it("shows the blue type tile, Name after NDA and the card's action before an approved NDA", () => {
    const m = html(
      <InvestorListRow i={investor()} connect={<button>Connect buyer</button>} onOpen={() => {}} />,
    );
    expect(m).toContain('data-picture="type"');
    expect(m).toContain('data-type-icon="Private Equity"');
    expect(m).toContain("Name after NDA");
    expect(m).toContain("Connect buyer");
    expect(m).not.toContain("<img");
    expect(m).not.toContain("Open in Pipeline");
  });
  it("shows the logo, the real name, NDA approved and Open in Pipeline only on the profile with its own approved NDA", () => {
    // Two profiles of the same buyer account: only the first holds an approved NDA with this seller.
    const own = html(
      <InvestorListRow
        i={investor()}
        priv={investorPriv()}
        connect={<button>Connect buyer</button>}
        onOpen={() => {}}
      />,
    );
    const sibling = html(
      <InvestorListRow
        i={investor({ id: "inv-2", refNo: "INV-1048" })}
        priv={null}
        connect={<button>Connect buyer</button>}
        onOpen={() => {}}
      />,
    );
    expect(own).toContain('data-picture="logo"');
    expect(own).toContain('src="https://signed.test/lakeshore.png"');
    expect(own).toContain('Lakeshore Capital <span class="bl-ref">· INV-1001</span>');
    expect(own).toContain("Private Equity · Bangkok, Thailand");
    expect(own).toContain("NDA approved · 11 Dec");
    expect(own).toContain("Open in Pipeline");
    expect(own).toContain('class="bl-btn bl-btn-pipeline"');
    expect(own).not.toContain("bl-btn-navy");
    expect(own).not.toContain("Name after NDA");
    expect(own).not.toContain("Connect buyer");

    expect(sibling).toContain('data-picture="type"');
    expect(sibling).toContain("Name after NDA");
    expect(sibling).toContain("Connect buyer");
    expect(sibling).not.toContain("Lakeshore");
    expect(sibling).not.toContain("NDA approved");
    expect(sibling).not.toContain("<img");
  });
  it("draws the initials when the approved investor has no logo", () => {
    const m = html(
      <InvestorListRow
        i={investor()}
        priv={investorPriv({ logo_signed_url: null })}
        onOpen={() => {}}
      />,
    );
    expect(m).toMatch(/data-picture="initials">LC</);
  });
});

describe("Browse listings List row", () => {
  it("uses the brief's Revenue, Sector and Asking price column widths", () => {
    expect(LIST_COLUMNS.listing).toBe(
      "minmax(0, 3.2fr) minmax(0, .9fr) minmax(0, 1.45fr) minmax(0, .9fr) 180px",
    );
  });
  it("shows the orange sector tile with the sector's icon, never the cover, before the NDA", () => {
    const m = html(
      <ListingListRow
        l={listing({ coverUrl: "https://cdn.test/cover.jpg" } as Partial<PublicListing>)}
        deal={
          {
            dealType: "Full acquisition",
            priceBand: { label: "฿100M – 250M", th: "100 – 250 ล้านบาท" },
          } as never
        }
        request={<button>Request NDA</button>}
        onOpen={() => {}}
      />,
    );
    expect(m).toContain('data-picture="sector"');
    expect(m).toContain('data-icon="package"');
    expect(m).not.toContain("<img");
    expect(m).toContain('data-list-line2="true">PS-1004 · Rayong<');
    expect(m).not.toContain("PS-1004 · Packaging · Rayong");
    expect(m).toContain("Identity hidden");
    expect(m).toContain("Request NDA");
    expect(m).not.toContain("Full acquisition");
    expect(figures(m)).toEqual([
      ["Revenue FY25", "฿50M – 100M|Range"],
      ["Sector", "Packaging"],
      ["Asking price", "฿100M – 250M"],
    ]);
    expect(m).toContain(
      'class="line-clamp-2 min-h-[21px] text-[14px] font-semibold leading-[21px] text-[#151A28] dark:text-foreground" title="Packaging"',
    );
  });
  it("uses the brief's icon for each named sector and the briefcase for none", () => {
    expect(sectorIcon("Information & Communication Technology")).toBe("laptop");
    expect(sectorIcon("Health Care Services")).toBe("heart-pulse");
    expect(sectorIcon("Industrial Materials & Machinery")).toBe("factory");
    expect(sectorIcon("Property Development")).toBe("building-2");
    expect(sectorIcon("Food & Beverage")).toBe("utensils");
    expect(sectorIcon("Agribusiness")).toBe("leaf");
    expect(sectorIcon("Transportation & Logistics")).toBe("truck");
    expect(sectorIcon(null)).toBe("briefcase");
    expect(sectorIcon("")).toBe("briefcase");
  });
  it("leaves revenue, sector and asking price blank when they aren't given", () => {
    const m = html(
      <ListingListRow
        l={listing({ revenueBand: null, sector: null } as Partial<PublicListing>)}
        onOpen={() => {}}
      />,
    );
    expect(figures(m)).toEqual([
      ["Revenue FY25", ""],
      ["Sector", ""],
      ["Asking price", ""],
    ]);
    expect(m).not.toMatch(/—|Not stated/);
  });
  it("shows the logo, the company's name, NDA approved and the exact revenue with the buyer's approved NDA", () => {
    const m = html(
      <ListingListRow
        l={listing()}
        nda="approved"
        priv={listingPriv()}
        deal={{ dealType: "Full acquisition", askingPrice: 250_000_000 } as never}
        request={<button>Request NDA</button>}
        onOpen={() => {}}
      />,
    );
    expect(m).toContain('data-picture="logo"');
    expect(m).toContain('src="https://signed.test/logos/siam-box.png"');
    expect(m).toContain('data-list-name="true">Siam Box Co., Ltd.<');
    expect(m).not.toContain("Regional packaging maker");
    expect(m).toContain('title="Approved 9 Dec"');
    expect(m).toContain("NDA approved");
    expect(m).not.toContain("Identity hidden");
    expect(m).toContain("Open in Pipeline");
    expect(m).toContain('class="bl-btn bl-btn-pipeline"');
    expect(m).not.toContain("bl-btn-navy");
    expect(m).not.toContain("Request NDA");
    expect(m).not.toContain("Full acquisition");
    const revenue = figures(m)[0];
    expect(revenue).toEqual(["Revenue FY25", "฿ 84,500,000|Exact"]);
  });
  it("draws the initials when the company has no logo, and leaves a missing exact revenue blank", () => {
    const m = html(
      <ListingListRow
        l={listing()}
        nda="approved"
        priv={listingPriv({ logoPath: null, revenue: null })}
        onOpen={() => {}}
      />,
    );
    expect(m).toMatch(/data-picture="initials">SB</);
    expect(figures(m)[0]).toEqual(["Revenue FY25", ""]);
  });
  it("greys out NDA requested with no Request NDA button once the request is sent", () => {
    const m = html(
      <ListingListRow
        l={listing()}
        nda="requested"
        request={<button>Request NDA</button>}
        onOpen={() => {}}
      />,
    );
    expect(m).toContain('data-list-action="requested"');
    expect(m).not.toContain("Request NDA");
    expect(m).toContain('data-picture="sector"');
  });
});

describe("Browse advisors List row", () => {
  const list = (f: AdvisorFirm, action?: ReactNode, n = 0) =>
    html(
      <FirmListView
        items={[f]}
        ratings={{ [f.id]: { n, avg: 4.6 } }}
        action={() => action}
        onOpen={() => {}}
      />,
    );
  it("shows the logo, with Typical deal size and Team size in their own columns and Rating last", () => {
    const m = list(firm(), <button>Send enquiry</button>, 3);
    expect(m).toContain('data-picture="logo"');
    expect(m).toContain('src="https://cdn.test/harbour.png"');
    expect(m).toContain("ADV-1003 · M&amp;A advisory · Bangkok");
    expect(m).toContain("Verified advisor");
    const order = [...m.matchAll(/data-list-figure="([^"]*)"/g)].map((x) => x[1]);
    expect(order).toEqual(["Services", "Typical deal size", "Team size", "Rating"]);
    const f = Object.fromEntries(figures(m));
    expect(f["Typical deal size"]).toMatch(/^US\$1M–US\$5M\|\(฿.+\)$/);
    expect(f["Team size"]).toBe("12|people");
    expect(f["Rating"]).toContain("4.6");
    expect(f["Rating"]).toContain("3 reviews");
    // Up to three services, then "+n".
    expect(m.match(/data-service/g)).toHaveLength(3);
    expect(m).toContain("+1");
    expect(m).toContain("Send enquiry");
  });
  it("shows the status chip in the button's place, and blanks for no deal size or team", () => {
    const m = list(
      firm({ dealBand: null, teamSize: null, logoUrl: null } as Partial<AdvisorFirm>),
      <span>In conversation</span>,
    );
    expect(m).toContain("In conversation");
    expect(m).not.toContain("Send enquiry");
    const f = Object.fromEntries(figures(m));
    expect(f["Typical deal size"]).toBe("");
    expect(f["Team size"]).toBe("");
    expect(f["Rating"]).toBe("No reviews yet");
    expect(m).not.toContain("—");
    // No logo: the initials on teal, as the Grid card.
    expect(m).toMatch(/bl-pic-teal" data-picture="initials">HA</);
  });
});

describe("Browse List rows: every row is the same height", () => {
  const css = readFileSync(new URL("../../src/styles/browse-list.css", import.meta.url), "utf8");
  /** Every declaration the stylesheet gives a selector outside the narrow-screen block. */
  const wide = css
    .slice(0, css.indexOf("@media (max-width:1099.98px)"))
    .replace(/\/\*.*?\*\//gs, "");
  const rule = (selector: string) =>
    [...wide.matchAll(/([^{}]+)\{([^}]*)\}/g)]
      .filter((m) => (m[1] ?? "").split(",").some((x) => x.trim() === selector))
      .map((m) => m[2])
      .join(" ");
  it("fixes the row's height and keeps every line to one line with an ellipsis", () => {
    expect(rule(".bl-row")).toContain("height:96px");
    for (const line of [".bl-line1", ".bl-line2", ".bl-fig > b", ".bl-fig > small"]) {
      expect(rule(line)).toContain("white-space:nowrap");
      expect(rule(line)).toContain("text-overflow:ellipsis");
    }
    // Pills stay on one line; one that doesn't fit is hidden, never wrapped into view.
    expect(rule(".bl-pills")).toMatch(/height:22px.*overflow:hidden/);
    expect(rule(".bl-pic")).toMatch(/width:96px; height:62px; border-radius:10px/);
  });
  it("draws the same lines and cells whether or not the values are given", () => {
    const shape = (m: string) =>
      m.replace(/>[^<]*</g, "><").match(/class="bl-(?:line1|line2|pills|fig|acts)[ "]/g);
    const full = html(<InvestorListRow i={investor()} onOpen={() => {}} />);
    const bare = html(
      <InvestorListRow
        i={investor({ country: null, aumBand: null, ticketBand: null, revBand: null })}
        onOpen={() => {}}
      />,
    );
    expect(shape(bare)).toEqual(shape(full));
    expect(
      html(<ListingListRow l={listing()} onOpen={() => {}} />).match(/data-list-figure=/g),
    ).toHaveLength(3);
  });
  it("stacks below 1100px: no header row, the figures labelled", () => {
    const narrow = css.slice(css.indexOf("@media (max-width:1099.98px)"));
    expect(narrow).toContain(".bl-head { display:none; }");
    expect(narrow).toContain(".bl-fig-label { display:block;");
    expect(html(<InvestorListRow i={investor()} onOpen={() => {}} />)).toContain(
      '<span class="bl-fig-label">Ticket size</span>',
    );
  });
  it("makes Open in Pipeline light green, with the app's green tokens in dark mode", () => {
    expect(rule(".bl-btn-pipeline")).toContain(
      "background:#ECFDF3; border-color:#86EFAC; color:#15803D",
    );
    expect(rule(".bl-btn-pipeline:hover")).toContain("background:#DCFCE7");
    expect(css).toContain(
      ".dark .bl-btn-pipeline { background:color-mix(in oklab,var(--color-green-950) 50%,transparent); border-color:var(--color-green-900); color:var(--color-green-300); }",
    );
    expect(PIPELINE_ACTION).toContain("border-[#86EFAC]");
    expect(PIPELINE_ACTION).toContain("bg-[#ECFDF3]");
    expect(PIPELINE_ACTION).toContain("text-[#15803D]");
    expect(PIPELINE_ACTION).toContain("hover:bg-[#DCFCE7]");
    expect(PIPELINE_ACTION).toContain(
      "dark:border-green-900 dark:bg-green-950/50 dark:text-green-300",
    );
  });
});
