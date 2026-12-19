import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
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
  OwnerFirmListView,
  OwnerInvestorRow,
  OwnerListHead,
  OwnerListingRow,
} from "@/components/marketplace/owner-list-rows";
import {
  LIST_COLUMNS,
  investorListHeadings,
  notAddedYet,
  ownerListColumns,
  ownerListHeadings,
} from "@/lib/browse-list";
import { TH } from "@/i18n/th";
import { companySetupThai } from "@/i18n/th-company-setup";
import { OWNER_STATUS_LABEL } from "@/lib/owner-status";
import type { PublicInvestor } from "@/lib/investor-browse";
import type { PublicListing } from "@/lib/public-listing";
import type { AdvisorFirm } from "@/lib/advisor-firm";

const css = readFileSync("src/styles/browse-list.css", "utf8");
const html = (node: ReactNode) => renderToStaticMarkup(<>{node}</>);
const same = (s: string) => s;
const colsOf = (m: string) => /--bl-cols:([^;"]+)/.exec(m)?.[1];
const headings = (m: string) =>
  [...m.matchAll(/role="columnheader"[^>]*>([^<]*)</g)].map((x) => x[1]);
/** The text of each figure cell, in column order, without the narrow-screen label. */
const figures = (m: string) =>
  m
    .split(/<div class="bl-fig[^"]*" data-list-(?:figure|status)="/)
    .slice(1)
    .map((x) => {
      const [name = "", ...rest] = x.split('"');
      return [
        name,
        rest
          .join('"')
          .replace(/^[^>]*>/, "")
          .replace(/<span class="bl-fig-label">.*?<\/span>/, "")
          .replace(/<[^>]+>/g, "|")
          .replace(/\|+/g, "|")
          .replace(/^\||\|$/g, ""),
      ];
    });
const line = (m: string, n: 2 | 3) =>
  new RegExp(`data-list-line${n}="true">([^<]*)<`).exec(m)?.[1]?.replace(/&amp;/g, "&");
const nameOf = (m: string) => /data-list-name="true">([^<]*)</.exec(m)?.[1];
/** Nothing of the old pill line, and no Verified mark of any kind. */
const noPills = (m: string) => {
  expect(m).not.toContain("bl-pills");
  expect(m).not.toContain("bl-pill");
  expect(m).not.toMatch(/Verified|ยืนยัน/);
  expect(m).not.toContain("Managed by<");
};
const hat = (m: string) =>
  /<span class="bl-picwrap">.*?<button[^>]*data-managed-badge[^>]*>/s.exec(m)?.[0];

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

describe("My Company List: its own columns, Status last", () => {
  it("uses each role's columns for the header and the rows, 14px apart, on one header line", () => {
    expect(ownerListColumns("listing")).toBe(
      "minmax(0, 3.1fr) minmax(0, 1.3fr) minmax(0, .85fr) minmax(0, .85fr) 120px",
    );
    expect(ownerListColumns("investor")).toBe(
      "minmax(0, 2.9fr) minmax(0, 1fr) minmax(0, 1.2fr) minmax(0, 1.1fr) 120px",
    );
    expect(ownerListColumns("advisor")).toBe(
      "minmax(0, 3fr) minmax(0, 1.5fr) minmax(0, .95fr) minmax(0, .55fr) minmax(0, .8fr) 120px",
    );
    const rows = {
      listing: html(
        <OwnerListingRow l={listing()} name="Siam Box" status="live" onOpen={() => {}} />,
      ),
      investor: html(
        <OwnerInvestorRow i={investor()} name="Lakeshore" status="live" onOpen={() => {}} />,
      ),
      advisor: html(
        <OwnerFirmListView items={[firm()]} ratings={{}} status={() => "live"} onOpen={() => {}} />,
      ),
    };
    for (const kind of ["listing", "investor", "advisor"] as const) {
      const head = html(<OwnerListHead kind={kind} />);
      expect(colsOf(head)).toBe(ownerListColumns(kind));
      expect(colsOf(rows[kind])).toBe(ownerListColumns(kind));
      expect(head).toContain("--bl-gap:14px");
      expect(head).not.toContain("aria-hidden");
      expect(headings(head).pop()).toBe("Status");
      expect(rows[kind]).not.toContain("bl-acts");
    }
    expect(css).toMatch(/\.bl-head \{ white-space:nowrap; \}/);
  });
  it("leaves the Browse pages' columns and header as they are", () => {
    expect(LIST_COLUMNS.listing).toBe(
      "minmax(0, 3.2fr) minmax(0, .9fr) minmax(0, 1.45fr) minmax(0, .9fr) 180px",
    );
    const browse = html(
      <BrowseListHead kind="investor" headings={investorListHeadings(false, same)} />,
    );
    expect(colsOf(browse)).toBe(LIST_COLUMNS.investor);
    expect(browse).toContain("aria-hidden");
  });
  it("styles the three lines, the hat badge, the status and Not added yet as the brief sets them", () => {
    expect(css).toMatch(
      /\[data-list-owner\] \.bl-line2 \{[^}]*margin-top:2px;[^}]*font-size:13px;[^}]*color:#4B5563/,
    );
    expect(css).toMatch(
      /\.bl-line3 \{[^}]*margin-top:2px;[^}]*font-size:12\.5px;[^}]*color:#9CA3AF;[^}]*tabular-nums/,
    );
    expect(css).toMatch(
      /\.bl-line1 \{[^}]*font-size:15\.5px;[^}]*font-weight:700;[^}]*color:#151A28/,
    );
    expect(css).toMatch(
      /\.bl-hat \{[^}]*top:-7px;[^}]*right:-7px;[^}]*width:24px;[^}]*height:24px[^}]*box-shadow:0 1px 2px rgba\(16,24,40,\.12\)/,
    );
    expect(css).toMatch(
      /\.bl-fig\.bl-status > b \{[^}]*font-size:13\.5px;[^}]*font-weight:600;[^}]*color:#B45309/,
    );
    expect(css).toMatch(/\.bl-fig\.bl-status > b::before \{[^}]*width:6px;[^}]*height:6px/);
    expect(css).toMatch(/data-list-status="live"\] > b[^{]*\{ color:#15803D/);
    expect(css).toMatch(/data-list-status="paused"\] > b \{ color:#6B7280/);
    expect(css).toMatch(/\.bl-fig\.bl-status > small \{[^}]*font-size:12px;[^}]*color:#6B7280/);
    expect(css).toMatch(/\.bl-none \{ font-size:13px; font-weight:400; color:#6B7280; \}/);
    expect(css).toMatch(/\.bl-fig-fit > b \{ color:#8A5A06; \}/);
  });
});

describe("My Company List in Thai", () => {
  const th = (x: string) => TH[x] ?? companySetupThai(x) ?? x;
  it("has Thai headings with Status last, Thai Not added yet and the app's own Thai statuses", () => {
    expect(ownerListHeadings("listing", true, th).at(-1)).toBe("สถานะ");
    expect(ownerListHeadings("investor", true, th)[0]).toBe("โปรไฟล์นักลงทุน");
    expect(ownerListHeadings("advisor", true, th)[2]).toBe("ขนาดดีล");
    expect(notAddedYet(true)).toBe("ยังไม่ได้เพิ่ม");
    expect(th(OWNER_STATUS_LABEL.draft_ready).split(" · ")).toEqual(["ฉบับร่าง", "ยังไม่เผยแพร่"]);
    expect(th("Managed by PitchSnack")).toBe("ดูแลโดย PitchSnack");
  });
});

describe("Seller My Company List row", () => {
  const row = (
    over: Partial<PublicListing> = {},
    logo: string | null = "https://signed.test/logo.png",
    status: Parameters<typeof OwnerListingRow>[0]["status"] = "live",
    askingPrice: number | null = 120_000_000,
  ) =>
    html(
      <OwnerListingRow
        l={listing(over)}
        askingPrice={askingPrice}
        name="Siam Box Co., Ltd."
        logo={logo}
        status={status}
        onOpen={() => {}}
      />,
    );
  it("heads the list with Business, Sector, Revenue, Asking price and Status", () => {
    expect(headings(html(<OwnerListHead kind="listing" />))).toEqual([
      "Business",
      "Sector",
      "Revenue FY25",
      "Asking price",
      "Status",
    ]);
  });
  it("shows the company name, the headline and ref · province on three lines, with no pill line", () => {
    const m = row();
    expect(m).toContain('src="https://signed.test/logo.png"');
    expect(nameOf(m)).toBe("Siam Box Co., Ltd.");
    expect(m).toContain('title="Siam Box Co., Ltd."');
    expect(line(m, 2)).toBe("Regional packaging maker with export customers");
    expect(line(m, 3)).toBe("PS-1004 · Rayong");
    noPills(m);
  });
  it("draws the initials when the business has no logo", () => {
    expect(row({}, null)).toMatch(/data-picture="initials">SB</);
  });
  it("puts the hat on the picture's corner of a managed business, with its label and tooltip", () => {
    const badge = hat(row());
    expect(badge).toContain('aria-label="Managed by PitchSnack"');
    expect(badge).toContain('aria-describedby="managed-by-pitchsnack-tip"');
    expect(badge).toContain("bl-hat");
    expect(row()).toContain("managed-hat");
    expect(hat(row({ managed: false }))).toBeUndefined();
  });
  it("shows the range without Range, the asking price entered in full, and the status last", () => {
    const m = row();
    expect(figures(m)).toEqual([
      ["Sector", "Packaging"],
      ["Revenue FY25", "฿50M – 100M"],
      ["Asking price", "฿ 120,000,000"],
      ["live", "Live"],
    ]);
    expect(m).not.toContain("Range");
    expect(m).toMatch(/bl-fig-fit" data-list-figure="Asking price"/);
    expect(m).not.toMatch(/Open in Pipeline|Request NDA|Full acquisition/);
  });
  it("writes Draft with Not yet published under it, and Paused", () => {
    expect(figures(row({}, null, "draft_ready")).pop()).toEqual([
      "draft_ready",
      "Draft|Not yet published",
    ]);
    expect(figures(row({}, null, "paused")).pop()).toEqual(["paused", "Paused"]);
  });
  it("reads Not added yet for every figure that hasn't been added", () => {
    const m = row(
      { revenueBand: null, sector: null } as Partial<PublicListing>,
      null,
      "draft",
      null,
    );
    expect(figures(m).map((f) => f[1])).toEqual([
      "Not added yet",
      "Not added yet",
      "Not added yet",
      "Draft",
    ]);
    expect(m.match(/data-list-empty/g)).toHaveLength(3);
  });
});

describe("Buyer My Company List row", () => {
  const row = (over: Partial<PublicInvestor> = {}, name: string | null = "Lakeshore Capital") =>
    html(
      <OwnerInvestorRow
        i={investor(over)}
        name={name}
        logo="https://signed.test/lakeshore.png"
        status="live"
        onOpen={() => {}}
      />,
    );
  it("heads the list with Investor profile, the three figures and Status", () => {
    expect(headings(html(<OwnerListHead kind="investor" />))).toEqual([
      "Investor profile",
      "Ticket size",
      "AUM or group revenue",
      "Min. target revenue",
      "Status",
    ]);
  });
  it("shows the name, the type and ref · city on three lines, the bands and the status, with no pills", () => {
    const m = row();
    expect(m).toContain('data-picture="logo"');
    expect(nameOf(m)).toBe("Lakeshore Capital");
    expect(line(m, 2)).toBe("Private Equity");
    expect(line(m, 3)).toBe("INV-1001 · Bangkok");
    expect(figures(m)).toEqual([
      ["Ticket size", "US$5M – 10M|(THB 150M – 300M)"],
      ["AUM or group revenue", "US$50M – 100M|(THB 1.5B – 3B)"],
      ["Min. target revenue", "US$3M – 8M|(THB 100M – 250M)"],
      ["live", "Live"],
    ]);
    expect(m).toMatch(/bl-fig-fit" data-list-figure="Min\. target revenue"/);
    noPills(m);
    expect(hat(m)).toContain('aria-label="Managed by PitchSnack"');
    expect(hat(row({ managed: false }))).toBeUndefined();
    expect(m).not.toContain("Open in Pipeline");
  });
  it("reads Not added yet for a band that isn't set, and falls back to the type when no name is saved", () => {
    const m = row({ ticketBand: null, aumBand: null, revBand: null }, null);
    expect(figures(m).map((f) => f[1])).toEqual([
      "Not added yet",
      "Not added yet",
      "Not added yet",
      "Live",
    ]);
    expect(nameOf(m)).toBe("Private Equity");
    expect(line(m, 2)).toBe("");
  });
});

describe("Advisor My Company List row", () => {
  const list = (f: AdvisorFirm, n = 0, status: "paused" | "live" | "draft_ready" = "paused") =>
    html(
      <OwnerFirmListView
        items={[f]}
        ratings={{ [f.id]: { n, avg: 4.6 } }}
        status={() => status}
        onOpen={() => {}}
      />,
    );
  it("heads the list with Deal size in place of Typical deal size, and Status last", () => {
    expect(headings(list(firm()))).toEqual([
      "Firm",
      "Services",
      "Deal size",
      "Team size",
      "Rating",
      "Status",
    ]);
  });
  it("shows the firm's name, type and ref · city on three lines and every value in its column", () => {
    const m = list(firm(), 3);
    expect(m).toContain('src="https://cdn.test/harbour.png"');
    expect(nameOf(m)).toBe("Harbour Advisory");
    expect(line(m, 2)).toBe("M&A advisory");
    expect(line(m, 3)).toBe("ADV-1003 · Bangkok");
    expect(m.match(/data-service/g)).toHaveLength(3);
    expect(m).toContain('<span class="bl-more">+1</span>');
    const f = figures(m);
    expect(f.map((x) => x[0])).toEqual(["Services", "Deal size", "Team size", "Rating", "paused"]);
    expect(f[2]?.[1]).toBe("12|people");
    expect(f[3]?.[1]).toContain("4.6");
    expect(f[3]?.[1]).toContain("3 reviews");
    expect(f[4]?.[1]).toBe("Paused");
  });
  it("has no pills and no Verified advisor, the hat on a managed firm, and no buttons", () => {
    const m = list(firm());
    noPills(m);
    expect(hat(m)).toContain('aria-label="Managed by PitchSnack"');
    expect(hat(list(firm({ managed: false })))).toBeUndefined();
    expect(m).not.toContain("Send enquiry");
  });
  it("reads Not added yet for services, deal size and team size, and No reviews yet for the rating", () => {
    const m = list(
      firm({ services: [], dealBand: null, teamSize: null } as unknown as Partial<AdvisorFirm>),
      0,
      "draft_ready",
    );
    expect(figures(m).map((f) => f[1])).toEqual([
      "Not added yet",
      "Not added yet",
      "Not added yet",
      "No reviews yet",
      "Draft|Not yet published",
    ]);
  });
  it("leaves Browse advisors' rows with their heading, pills, button and no status column", () => {
    const m = html(
      <FirmListView
        items={[firm()]}
        ratings={{}}
        action={() => <button>Send enquiry</button>}
        onOpen={() => {}}
      />,
    );
    expect(headings(m)).toContain("Typical deal size");
    expect(m).toContain("bl-acts");
    expect(m).toContain("Send enquiry");
    expect(m).toContain("Verified advisor");
    expect(m).not.toContain("data-list-status");
    expect(m).not.toContain("data-list-empty");
    expect(colsOf(m)).toBe(LIST_COLUMNS.advisor);
  });
});
