import { act, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ th: false, open: vi.fn(), interest: vi.fn() }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: state.th ? "th" : "en", t: (s: string) => s }),
}));
vi.mock("@/components/my-business/my-business-profiles", () => ({
  FolderTab: ({
    title,
    active,
    locked,
    onClick,
    controls,
    tabRef,
  }: {
    title: string;
    active: boolean;
    locked?: boolean;
    onClick: () => void;
    controls?: string;
    tabRef?: (el: HTMLButtonElement | null) => void;
  }) => (
    <button
      ref={tabRef}
      role="tab"
      aria-selected={active}
      aria-disabled={locked || undefined}
      aria-controls={controls}
      onClick={locked ? undefined : onClick}
    >
      {title}
    </button>
  ),
}));
vi.mock("@/components/marketplace/listing-panel", () => ({
  NdaButton: ({ listingId }: { listingId: string }) => (
    <button
      onClick={(e) => {
        e.stopPropagation();
        state.interest(listingId);
      }}
    >
      {state.th ? "แสดงความสนใจ" : "Express interest"}
    </button>
  ),
}));
vi.mock("@/components/hidden-profile/public-listing-card", () => ({ useMediaUrl: () => null }));
vi.mock("@/components/hidden-profile/bits", () => ({
  SectorArt: ({ children }: { children: ReactNode }) => <div data-cover>{children}</div>,
}));
vi.mock("@/components/common/managed-badge", () => ({
  ManagedBadge: () => null,
  useCoverFit: () => ({
    box: { current: null },
    left: { current: null },
    right: { current: null },
    level: 0,
  }),
}));
vi.mock("@/components/eligibility/eligibility-ui", async () => {
  const { createContext, useContext } = await import("react");
  const EligibilityMarks = createContext<Record<string, { label: string }> | null>(null);
  return {
    EligibilityMarks,
    useEligibilityMark: (ref: string) => useContext(EligibilityMarks)?.[ref] ?? null,
  };
});
import { EligibilityMarks } from "@/components/eligibility/eligibility-ui";
import { FavViewCard, type FavView } from "@/components/marketplace/fav-view-card";
import { StandardListingCard } from "@/components/marketplace/standard-listing-card";
import { Tier1Label } from "@/components/marketplace/tier1-opportunity";
import { buildPublicListing } from "@/lib/public-listing";

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  state.th = false;
  state.open.mockReset();
  state.interest.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});
const listing = {
  ...buildPublicListing({ startup_name: "Stored business", sector: "Automotive" }),
  refNo: "PS-123",
  headline: "Public headline",
};
function Cards({
  tier1 = true,
  approved = false,
  owner = false,
}: {
  tier1?: boolean;
  approved?: boolean;
  owner?: boolean;
}) {
  const [view, setView] = useState<FavView>("public");
  return (
    <EligibilityMarks.Provider
      value={tier1 ? { "PS-123": { label: "Investor pre-screening" } } : null}
    >
      <FavViewCard
        name="Public headline"
        side="buyer"
        ndaTabs
        listingRef="PS-123"
        listingId="listing-id"
        hasPrivate={approved}
        view={view}
        onView={setView}
        open={false}
        privateBody={<div data-private>Approved private details</div>}
        publicBody={
          <StandardListingCard
            l={listing}
            ndaBadges
            status={approved ? "approved" : "saved"}
            ownerStatus={owner ? "live" : undefined}
            onSelect={state.open}
          />
        }
      />
    </EligibilityMarks.Provider>
  );
}
async function render(props: Parameters<typeof Cards>[0] = {}) {
  await act(async () => root.render(<Cards {...props} />));
}
function tab(name: string) {
  const b = Array.from(host.querySelectorAll<HTMLButtonElement>('[role="tab"]')).find(
    (x) => x.textContent === name,
  );
  if (!b) throw new Error(`Missing ${name}`);
  return b;
}
async function exclusive() {
  await act(async () => tab("Exclusive view").click());
}
it("makes the Tier 1 Exclusive tab selectable, keeping the same card and cover", async () => {
  await render();
  const article = host.querySelector("article"),
    cover = host.querySelector("[data-cover]");
  expect(tab("Listing view").getAttribute("aria-selected")).toBe("true");
  expect(tab("Exclusive view").getAttribute("aria-disabled")).toBeNull();
  await exclusive();
  expect(tab("Exclusive view").getAttribute("aria-selected")).toBe("true");
  expect(host.querySelector("article")).toBe(article);
  expect(host.querySelector("[data-cover]")).toBe(cover);
  expect(host.querySelector(".er-exclusive-panel")?.textContent).toContain(
    "Exclusive view is sealed",
  );
  expect(host.querySelector(".standard-card-text")?.hasAttribute("inert")).toBe(true);
  expect(state.open).not.toHaveBeenCalled();
});
it("returns to listing details and restores their focusable controls", async () => {
  await render();
  await exclusive();
  await act(async () => tab("Listing view").click());
  expect(host.querySelector(".er-exclusive-panel")).toBeNull();
  expect(host.querySelector(".standard-card-text")?.hasAttribute("inert")).toBe(false);
  expect(host.querySelector("[data-card-title]")?.textContent).toBe("Public headline");
});
it("uses the existing interest action without opening the listing", async () => {
  await render();
  await exclusive();
  const b = host.querySelector<HTMLButtonElement>(".er-exclusive-panel button");
  if (!b) throw new Error("Missing Express interest");
  await act(async () => b.click());
  expect(state.interest).toHaveBeenCalledWith("listing-id");
  expect(state.open).not.toHaveBeenCalled();
});
it("still opens the listing from the sealed body outside the action", async () => {
  await render();
  await exclusive();
  await act(async () => host.querySelector<HTMLElement>(".er-exclusive-panel h4")?.click());
  expect(state.open).toHaveBeenCalledTimes(1);
});
it("supports arrow keys in both directions before NDA approval", async () => {
  await render();
  const tabs = host.querySelector('[role="tablist"]');
  await act(async () =>
    tabs?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true })),
  );
  expect(host.querySelector(".er-exclusive-panel")).not.toBeNull();
  await act(async () =>
    tabs?.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true })),
  );
  expect(host.querySelector(".er-exclusive-panel")).toBeNull();
});
it("leaves ordinary cards locked and unmarked", async () => {
  await render({ tier1: false });
  await exclusive();
  expect(tab("Exclusive view").getAttribute("aria-disabled")).toBe("true");
  expect(host.querySelector(".er-exclusive-panel")).toBeNull();
  expect(host.querySelector(".er-tier1-tabs")).toBeNull();
});
it("shows the existing approved private view, never a sealed panel", async () => {
  await render({ approved: true });
  await exclusive();
  expect(host.querySelector("[data-private]")?.textContent).toBe("Approved private details");
  expect(host.querySelector(".er-exclusive-panel")).toBeNull();
});
it("does not seal an authorised owner preview", async () => {
  await render({ owner: true });
  await exclusive();
  expect(host.querySelector(".er-exclusive-panel")).toBeNull();
});
it("uses the exact Thai sealed explanation and steps", async () => {
  state.th = true;
  await render();
  await exclusive();
  const panel = host.querySelector(".er-exclusive-panel");
  expect(panel?.textContent).toContain("มุมมองพิเศษถูกปิดผนึก");
  expect(panel?.textContent).toContain(
    "ชื่อบริษัท โลโก้ ข้อมูลติดต่อ ผู้ก่อตั้ง ข้อมูลการเงิน และห้องข้อมูล จะเปิดที่นี่เมื่อ PitchSnack คัดเลือกคุณและผู้ขายอนุมัติ NDA ของคุณ",
  );
  expect(panel?.textContent).toContain("การคัดกรองโดย PitchSnack");
  expect(panel?.textContent).toContain("ผู้ขายอนุมัติ NDA ของคุณ");
  expect(panel?.textContent).toContain("สำหรับนักลงทุน Tier 1 เท่านั้น");
});
it("uses crowns only in the footer and header pills, keeping the under-headline shield", async () => {
  await render();
  expect(host.querySelector(".er-prescreening-pill .lucide-crown")).not.toBeNull();
  await act(async () =>
    root.render(
      <>
        <Tier1Label header />
        <Tier1Label />
      </>,
    ),
  );
  expect(host.querySelectorAll(".er-tier1-label .lucide-crown")).toHaveLength(1);
  expect(host.querySelectorAll(".er-tier1-label .lucide-shield-check")).toHaveLength(1);
});
