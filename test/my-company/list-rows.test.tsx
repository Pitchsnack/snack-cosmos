import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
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

import { BrowseListHead, FirmListView } from "@/components/marketplace/browse-list-view";
import {
  OwnerInvestorRow,
  OwnerListHead,
  OwnerListingRow,
} from "@/components/marketplace/owner-list-rows";
import { LIST_COLUMNS, investorListHeadings, ownerListColumns } from "@/lib/browse-list";
import type { PublicInvestor } from "@/lib/investor-browse";
import type { PublicListing } from "@/lib/public-listing";
import type { AdvisorFirm } from "@/lib/advisor-firm";
import type { ListingDeal } from "@/components/hidden-profile/public-listing-card";

const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);
const same = (s: string) => s;
const colsOf = (m: string) => /--bl-cols:([^;"]+)/.exec(m)?.[1];
const headings = (m: string) =>
  [...m.matchAll(/role="columnheader"[^>]*>([^<]*)</g)].map((x) => x[1]);
/** The text of each figure cell, in column order, without the narrow-screen label. */
const figures = (m: string) =>
  [...m.matchAll(/data-list-figure="([^"]*)">(.*?)<\/div>(?=<div class="bl-fig|<\/div>$)/gs)].map(
    (x) => [
      x[1],
      (x[2] ?? "")
        .replace(/<span class="bl-fig-label">.*?<\/span>/, "")
        .replace(/<[^>]+>/g, "|")
        .replace(/\|+/g, "|")
        .replace(/^\||\|$/g, ""),
    ],
  );
const pills = (m: string) =>
  /data-list-pills="true">(.*?)<\/div><\/div><\/div>/s.exec(m)?.[1] ?? "";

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
    verified: true,
    managed: true,
    productTags: [],
    marketTags: [],
    certifications: [],
    ...over,
  }) as unknown as PublicListing;
const deal = {
  dealType: "Full acquisition",
  askingPrice: null,
  priceBand: { label: "฿100M – 250M", th: "100 – 250 ล้านบาท" },
} as unknown as ListingDeal;

const investor = (over: Partial<PublicInvestor> = {}): PublicInvestor => ({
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
  managed: true,
  ...over,
});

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
    managed: true,
    reviews: [],
    ...over,
  }) as unknown as AdvisorFirm;

describe("My Company List: the Browse columns without the buttons column", () => {
  it("keeps each Browse page's columns and drops only the last one, for the header and the rows", () => {
    for (const kind of ["listing", "investor", "advisor"] as const) {
      expect(`${ownerListColumns(kind)} ${LIST_COLUMNS[kind].split(" ").pop()}`).toBe(
        LIST_COLUMNS[kind],
      );
    }
    const head = html(<OwnerListHead kind="investor" />);
    const row = html(
      <OwnerInvestorRow i={investor()} name="Lakeshore" status="live" onOpen={() => {}} />,
    );
    expect(colsOf(head)).toBe(ownerListColumns("investor"));
    expect(colsOf(row)).toBe(ownerListColumns("investor"));
    expect(head).not.toContain("aria-hidden");
    // Browse's own header row is unchanged.
    const browse = html(
      <BrowseListHead kind="investor" headings={investorListHeadings(false, same)} />,
    );
    expect(colsOf(browse)).toBe(LIST_COLUMNS.investor);
    expect(browse).toContain("aria-hidden");
  });
});

describe("Seller My Company List row", () => {
  const row = (
    over: Partial<PublicListing> = {},
    logo: string | null = "https://signed.test/logo.png",
  ) =>
    html(
      <OwnerListingRow
        l={listing(over)}
        deal={deal}
        name="Siam Box Co., Ltd."
        logo={logo}
        status="pending"
        onOpen={() => {}}
      />,
    );
  it("heads the list with Revenue, Sector and Asking price", () => {
    expect(headings(html(<OwnerListHead kind="listing" />))).toEqual([
      "Listing",
      "Revenue FY25",
      "Sector",
      "Asking price",
    ]);
  });
  it("shows the logo, the real name with the listing wording after it, and ref · province", () => {
    const m = row();
    expect(m).toContain('data-picture="logo"');
    expect(m).toContain('src="https://signed.test/logo.png"');
    expect(m).not.toContain('data-picture="sector"');
    expect(m).toMatch(/data-list-name="true">Siam Box Co\., Ltd\. <span class="bl-ref"/);
    expect(m).toContain("· Regional packaging maker with export customers");
    expect(m).toContain('data-list-line2="true">PS-1004 · Rayong<');
  });
  it("draws the initials when the business has no logo", () => {
    expect(row({}, null)).toMatch(/data-picture="initials">SB</);
  });
  it("holds My Company's pills in line 3: status first, then Managed by and the two checks", () => {
    const p = pills(row());
    const at = ["Pending approval", "Managed by", "Verified company", "Verified financials"].map(
      (x) => p.indexOf(x),
    );
    expect(at.every((x) => x >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(p).toContain('data-status="pending"');
    expect(p).not.toMatch(/Identity hidden|NDA approved|NEW/);
  });
  it("puts today's figures in the columns and has no buttons", () => {
    const m = row();
    expect(figures(m)).toEqual([
      ["Revenue FY25", "฿50M – 100M|Range"],
      ["Sector", "Packaging"],
      ["Asking price", "฿100M – 250M"],
    ]);
    expect(m).not.toContain("bl-acts");
    expect(m).not.toMatch(/Open in Pipeline|Request NDA|Full acquisition/);
  });
  it("leaves a figure that isn't given blank", () => {
    const m = html(
      <OwnerListingRow
        l={listing({ revenueBand: null, sector: null } as Partial<PublicListing>)}
        name="Siam Box"
        status="draft"
        onOpen={() => {}}
      />,
    );
    expect(figures(m).map((f) => f[1])).toEqual(["", "", ""]);
    expect(m).not.toMatch(/—|Not stated/);
  });
});

describe("Buyer My Company List row", () => {
  it("heads the list with Browse investors' columns", () => {
    expect(headings(html(<OwnerListHead kind="investor" />))).toEqual([
      "Investor",
      "Ticket size",
      "AUM or group revenue",
      "Min. target revenue",
    ]);
  });
  it("shows the logo, the real name · ref, the type and place, and the three figures", () => {
    const m = html(
      <OwnerInvestorRow
        i={investor()}
        name="Lakeshore Capital"
        logo="https://signed.test/lakeshore.png"
        status="live"
        onOpen={() => {}}
      />,
    );
    expect(m).toContain('data-picture="logo"');
    expect(m).not.toContain('data-picture="type"');
    expect(m).toContain('Lakeshore Capital <span class="bl-ref">· INV-1001</span>');
    expect(m).toContain('data-list-line2="true">Private Equity · Bangkok, Thailand<');
    expect(figures(m)).toEqual([
      ["Ticket size", "US$5M – 10M|(THB 150M – 300M)"],
      ["AUM or group revenue", "US$50M – 100M|(THB 1.5B – 3B)"],
      ["Min. target revenue", "US$3M – 8M|(THB 100M – 250M)"],
    ]);
    const p = pills(m);
    expect(p).toContain("Live");
    expect(p).toContain("Managed by");
    expect(p).not.toMatch(/Name after NDA|NDA approved/);
    expect(m).not.toContain("bl-acts");
    expect(m).not.toContain("Open in Pipeline");
  });
  it("draws the initials with no logo and falls back to the type when no name is saved yet", () => {
    const named = html(
      <OwnerInvestorRow i={investor()} name="Lakeshore Capital" status="draft" onOpen={() => {}} />,
    );
    expect(named).toMatch(/data-picture="initials">LC</);
    const bare = html(
      <OwnerInvestorRow i={investor()} name={null} status="draft" onOpen={() => {}} />,
    );
    expect(bare).toContain('Private Equity <span class="bl-ref">· INV-1001</span>');
    expect(bare).toContain('data-list-line2="true">Bangkok, Thailand<');
    expect(pills(bare)).toContain("Draft");
  });
});

describe("Advisor My Company List row", () => {
  const list = (f: AdvisorFirm, n = 0) =>
    html(
      <FirmListView
        items={[f]}
        ratings={{ [f.id]: { n, avg: 4.6 } }}
        ownerStatus={() => "paused"}
        onOpen={() => {}}
      />,
    );
  it("heads the list with Browse advisors' columns and shows every value in its column", () => {
    const m = list(firm(), 3);
    expect(headings(m)).toEqual(["Firm", "Services", "Typical deal size", "Team size", "Rating"]);
    expect(colsOf(m)).toBe(ownerListColumns("advisor"));
    expect(m).toContain('src="https://cdn.test/harbour.png"');
    expect(m).toContain('data-list-name="true">Harbour Advisory<');
    expect(m).toContain("ADV-1003 · M&amp;A advisory · Bangkok");
    const order = [...m.matchAll(/data-list-figure="([^"]*)"/g)].map((x) => x[1]);
    expect(order).toEqual(["Services", "Typical deal size", "Team size", "Rating"]);
    expect(m.match(/data-service/g)).toHaveLength(3);
    expect(m).toContain("12");
    expect(m).toContain("3 reviews");
  });
  it("leads line 3 with the firm's status, then Verified advisor and Managed by, with no buttons", () => {
    const m = list(firm());
    const p = pills(m);
    const at = ["Paused", "Verified advisor", "Managed by"].map((x) => p.indexOf(x));
    expect(at.every((x) => x >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(m).not.toContain("bl-acts");
    expect(m).not.toContain("Send enquiry");
  });
  it("leaves Browse advisors' rows with their button and no status pill", () => {
    const m = html(
      <FirmListView
        items={[firm()]}
        ratings={{}}
        action={() => <button>Send enquiry</button>}
        onOpen={() => {}}
      />,
    );
    expect(m).toContain("bl-acts");
    expect(m).toContain("Send enquiry");
    expect(m).not.toContain('data-list-pill="owner-status"');
    expect(colsOf(m)).toBe(LIST_COLUMNS.advisor);
  });
});
