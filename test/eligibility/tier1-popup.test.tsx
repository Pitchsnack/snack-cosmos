import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  th: false,
  on: true,
  error: false,
  verified: false,
  eligible: true,
  preferred: ["Full acquisition"],
  retry: vi.fn(),
  action: vi.fn(),
}));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.th ? "th" : "en", t: (s: string) => s }),
}));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children }: { to: string; children: ReactNode }) => <a href={to}>{children}</a>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => {
    if (queryKey[0] === "eligibility" && queryKey[1] === "preview")
      return {
        data: state.error
          ? undefined
          : {
              preview: {
                checks: [
                  {
                    key: "type",
                    label: "Buyer type: Private equity",
                    labelTh: "ประเภทผู้ซื้อ: Private equity",
                    ok: true,
                  },
                  {
                    key: "ticket",
                    label: "Minimum ticket size: US$5M",
                    labelTh: "ขนาดการลงทุนขั้นต่ำ: US$5M",
                    ok: false,
                  },
                  {
                    key: "geography",
                    label: "Geography: Thailand",
                    labelTh: "ที่ตั้ง: Thailand",
                    ok: true,
                  },
                ],
                verified: state.verified,
                dealTypes: state.preferred,
              },
            },
        isPending: false,
        isError: state.error,
        refetch: state.retry,
      };
    if (queryKey[0] === "eligibility")
      return {
        data: {
          h1: {
            on: state.on,
            rules: [],
            rulesTh: [],
            days: 5,
            ref: "PS-123",
            name: "Public code",
            mine: null,
          },
        },
      };
    return { data: undefined, isPending: false };
  },
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@/lib/eligibility-review.functions", async () => ({
  ...(await import("./functions-mock")).default,
  checkExpression: async () => ({
    eligible: state.eligible,
    checks: [],
    contact: { name: "", role: "", email: "", phone: "" },
    days: 5,
  }),
}));
vi.mock("@/lib/pipeline.functions", () => ({
  myActingProfiles: vi.fn(),
  myNdaStatuses: vi.fn(),
  requestNda: vi.fn(),
}));
vi.mock("@/lib/invitations.functions", () => ({ myInvitedListings: vi.fn() }));
vi.mock("@/lib/favourites.functions", () => ({
  mySavedListingIds: vi.fn(),
  toggleSavedListing: vi.fn(),
}));
vi.mock("@/lib/startups.functions", () => ({ getStartupSignedUrl: vi.fn() }));
vi.mock("@/components/marketplace/buyer-verification", () => ({
  useMyVerification: () => ({ data: { verified: true } }),
}));
vi.mock("@/components/marketplace/plan-strip", () => ({
  usePlanStrip: () => ({}),
  requestLock: () => null,
}));
vi.mock("@/hooks/use-session-context", () => ({ useSessionContext: () => ({}) }));
vi.mock("@/components/common/managed-badge", () => ({
  ManagedBadge: () => <span>Managed by</span>,
  useCoverFit: () => ({
    box: { current: null },
    left: { current: null },
    right: { current: null },
    level: 0,
  }),
}));
vi.mock("@/components/hidden-profile/bits", () => ({
  SectorArt: ({ children, className }: { children: ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}));
vi.mock("@/components/company-verification/verification-badge", () => ({
  VerificationBadge: () => null,
}));

import { Tier1InterestDetails, Tier1Opportunity } from "@/components/marketplace/tier1-opportunity";
import { ListingDetail, NdaButton, type Teaser } from "@/components/marketplace/listing-panel";
import { buildPublicListing } from "@/lib/public-listing";
import { Tier1SealedView } from "@/components/marketplace/tier1-sealed-view";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  state.th = false;
  state.on = true;
  state.error = false;
  state.verified = false;
  state.eligible = true;
  state.preferred = ["Full acquisition"];
  state.retry.mockReset();
  state.action.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const render = async (node: ReactNode) => {
  await act(async () => root.render(node));
};
const opportunity = () => (
  <Tier1InterestDetails
    listingId="h1"
    dealType="Full acquisition"
    action={<button onClick={state.action}>Express interest</button>}
  />
);
const teaser = (): Teaser => ({
  id: "h1",
  dealType: "Full acquisition",
  priceBand: { key: "under50", label: "Under ฿50M", th: "ต่ำกว่า ฿50M" },
  listing: buildPublicListing(
    {
      startup_name: "PRIVATE IDENTITY",
      year_founded: 2013,
      company_size: "1-10",
      sector: "Services",
      last_year_revenue: "Below ฿50M",
    },
    {
      headline: "Public headline",
      description: "Public description",
      ref_no: "PS-123",
      code_name: "Public code",
      highlights: ["Public strength"],
      live: true,
      published_at: "2026-12-01",
    },
    true,
  ),
});

it("shows real check outcomes, totals and a working existing action", async () => {
  await render(opportunity());
  expect(host.querySelectorAll('.er-tier1-checks li[data-result="pass"]')).toHaveLength(3);
  expect(host.querySelectorAll('.er-tier1-checks li[data-result="fail"]')).toHaveLength(2);
  expect(host.textContent).toContain("You meet 3 of 5 criteria.");
  expect(host.textContent).toContain("Verify your company to express interest.");
  expect(host.querySelector("a")?.getAttribute("href")).toBe("/my-page");
  await act(async () =>
    host.querySelector("footer button")?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(state.action).toHaveBeenCalledTimes(1);
});
it("does not mark or count an unconfirmed takeover as passed", async () => {
  state.preferred = [];
  await render(opportunity());
  expect(host.querySelectorAll('[data-result="unconfirmed"]')).toHaveLength(1);
  expect(host.textContent).toContain("you confirm this when you express interest");
  expect(host.textContent).toContain("You meet 2 of 5 criteria.");
});
it("offers Retry rather than invented results on a failed profile check", async () => {
  state.error = true;
  await render(opportunity());
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(
    "Your eligibility couldn't be loaded.",
  );
  expect(host.querySelectorAll(".er-tier1-checks li")).toHaveLength(0);
  expect(host.textContent).not.toContain("You meet");
  await act(async () =>
    host
      .querySelector('[role="alert"] button')
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  expect(state.retry).toHaveBeenCalledTimes(1);
});
it("renders the supplied Thai wording and hides Verify now when verified", async () => {
  state.th = true;
  state.verified = true;
  await render(opportunity());
  expect(host.textContent).toContain("คุณสมบัติของคุณ");
  expect(host.textContent).toContain("คุณผ่านเกณฑ์ 4 จาก 5 ข้อ");
  expect(host.querySelector("a")).toBeNull();
});
it("retains listing content, uses stored financial rows and a reference-only footer", async () => {
  await render(<ListingDetail t={teaser()} />);
  expect(host.querySelector(".er-tier1-detail")).not.toBeNull();
  expect(host.textContent).toContain("Identity hidden");
  expect(host.textContent).toContain("Public strength");
  expect(host.textContent).toContain("Operating since2013");
  expect(host.textContent).toContain("Company size1–10 employees");
  expect(host.textContent).not.toContain("Verified by");
  expect(host.querySelector(".er-tier1-customer-meta > span")?.textContent).toBe("PS-123");
  expect(host.textContent).not.toContain("PRIVATE IDENTITY");
  expect(host.querySelector(".er-tier1-cover-stamp")).toBeNull();
  expect(host.querySelector(".er-tier1-facts")).toBeNull();
  expect(host.querySelector(".er-tier1-tint")).toBeNull();
  expect(host.querySelector(".er-tier1-access-steps")).toBeNull();
});
it("omits missing operating and company-size values", async () => {
  const t = teaser();
  t.listing.yearFounded = null;
  t.listing.employees = null;
  await render(<ListingDetail t={t} />);
  expect(host.textContent).not.toContain("Operating since");
  expect(host.textContent).not.toContain("Company size");
});
it("keeps ordinary listings and approved-NDA views unchanged", async () => {
  state.on = false;
  await render(<ListingDetail t={teaser()} />);
  expect(host.querySelector(".er-tier1-detail")).toBeNull();
  expect(host.textContent).toContain("Verified by");
  expect(host.textContent).toContain("Request the NDA to unlock");
  state.on = true;
  await render(<ListingDetail t={teaser()} approved />);
  expect(host.querySelector(".er-tier1-detail")).toBeNull();
  expect(host.querySelector(".er-tier1-opportunity")).toBeNull();
});

it("leaves the seller's own preview unchanged even when its review is on", async () => {
  await render(<ListingDetail t={teaser()} prescreening={false} />);
  expect(host.querySelector(".er-tier1-detail")).toBeNull();
  expect(host.querySelector(".er-tier1-opportunity")).toBeNull();
});

it("opens the existing Express interest dialog from the sealed card action", async () => {
  await render(<Tier1SealedView listingId="h1" sector="Automotive" />);
  const button = host.querySelector<HTMLButtonElement>(".er-exclusive-panel button");
  if (!button) throw new Error("Missing Express interest action");
  expect(button.textContent).toBe("Express interest");
  await act(async () => button.click());
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    "This business is managed by PitchSnack.",
  );
});

it("keeps the opportunity band compact", async () => {
  await render(<Tier1Opportunity listingId="h1" action={<button>Express interest</button>} />);
  expect(host.textContent).toContain("Reserved for qualified Tier 1 investors.");
  expect(host.querySelector(".er-tier1-access-pair")).toBeNull();
  expect(host.querySelector(".er-tier1-access-steps")).toBeNull();
  expect(host.querySelector("footer")).toBeNull();
});
it("moves Customer profile and the posted footer below facts, before the band", async () => {
  const t = teaser();
  t.listing.customerProfile = "Real stored customer profile";
  await render(<ListingDetail t={t} />);
  const customer = host.querySelector(".er-tier1-customer");
  expect(customer?.textContent).toContain("Real stored customer profile");
  expect(customer?.textContent).toContain("PS-123");
  expect(customer?.textContent).toContain("Posted");
  expect(customer?.nextElementSibling?.className).toBe("er-tier1-opportunity");
  expect(customer?.previousElementSibling?.textContent).toContain("Financials");
  expect(host.textContent?.split("Real stored customer profile")).toHaveLength(2);
});
it("opens the cream interest introduction and Continue reaches the existing contact form", async () => {
  await render(<ListingDetail t={teaser()} />);
  await act(async () =>
    host.querySelector<HTMLButtonElement>(".er-tier1-opportunity button")?.click(),
  );
  let dialog = document.querySelector('[role="dialog"]');
  expect(dialog?.classList.contains("er-tier1-interest-dialog")).toBe(true);
  expect(dialog?.querySelector("h2")?.textContent).toBe("Express interest");
  expect(dialog?.textContent).toContain("Tier 1 opportunity · Public code · PS-123");
  expect(dialog?.querySelectorAll(".er-tier1-access-steps li")).toHaveLength(4);
  expect(dialog?.textContent).toContain("You meet 3 of 5 criteria.");
  expect(dialog?.textContent).not.toContain("PRIVATE IDENTITY");
  await act(async () => dialog?.querySelector<HTMLButtonElement>("footer button")?.click());
  dialog = document.querySelector('[role="dialog"]');
  expect(dialog?.textContent).toContain("Your contact details");
  expect(dialog?.textContent).toContain("What percentage do you want to take over?");
});
it("closing the interest introduction leaves the listing mounted", async () => {
  await render(<ListingDetail t={teaser()} />);
  await act(async () =>
    host.querySelector<HTMLButtonElement>(".er-tier1-opportunity button")?.click(),
  );
  const close = document.querySelector<HTMLButtonElement>('[role="dialog"] > button');
  await act(async () => close?.click());
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(host.querySelector(".er-tier1-detail")).not.toBeNull();
});

it("Continue preserves the ineligible flow", async () => {
  state.eligible = false;
  await render(<ListingDetail t={teaser()} />);
  await act(async () =>
    host.querySelector<HTMLButtonElement>(".er-tier1-opportunity button")?.click(),
  );
  await act(async () =>
    document.querySelector<HTMLButtonElement>('[role="dialog"] footer button')?.click(),
  );
  expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
    "You don't meet this seller's criteria yet.",
  );
  expect(document.querySelector('[role="dialog"]')?.textContent).not.toContain(
    "Your contact details",
  );
});
it("the header action opens the same interest introduction in Thai", async () => {
  state.th = true;
  await render(
    <NdaButton
      className="er-tier1-action"
      tier1Intro={{ dealType: "Full acquisition" }}
      listingId="h1"
    />,
  );
  await act(async () => host.querySelector<HTMLButtonElement>("button")?.click());
  const dialog = document.querySelector('[role="dialog"]');
  expect(dialog?.querySelector("h2")?.textContent).toBe("แสดงความสนใจ");
  expect(dialog?.textContent).toContain("โอกาสการลงทุน Tier 1 · Public code · PS-123");
  expect(dialog?.querySelector("footer button")?.textContent).toBe("ดำเนินการต่อ");
});
