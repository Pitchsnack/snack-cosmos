// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const lang = vi.hoisted(() => ({ value: "en" as "en" | "th" }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: lang.value }),
  tr: (text: string) => text,
  setupText: (text: string) => text,
}));
vi.mock("@/hooks/use-investor-type-image", () => ({ useInvestorTypeImage: () => null }));
vi.mock("@/components/common/managed-badge", () => ({
  ManagedBadge: () => null,
  useCoverFit: () => ({
    box: { current: null },
    left: { current: null },
    right: { current: null },
    level: 0,
  }),
}));

import {
  PublicInvestorCard,
  type CardInvestor,
} from "../../src/components/marketplace/buyer-browse-card";
import { NdaLockedBox } from "../../src/components/marketplace/nda-locked-box";
import { memberSinceMonth, memberSinceText } from "../../src/lib/investor-browse";
import { NDA_LOCKED_ITEMS } from "../../src/lib/nda-locked-items";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
let root: Root | undefined;
let host: HTMLDivElement | undefined;
async function mount(node: React.ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root?.render(node));
  return host;
}
beforeEach(() => {
  lang.value = "en";
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host?.remove();
  root = undefined;
});

const investor = (extra: Partial<CardInvestor> = {}): CardInvestor => ({
  refNo: "INV-1051",
  codeName: "Private Equity",
  name: null,
  type: "Private Equity",
  city: "Bangkok",
  country: "Thailand",
  description: "Buys profitable food businesses.",
  sectors: ["Food & Beverage"],
  stages: ["Growth"],
  dealTypes: ["Full acquisition"],
  geography: "Thailand",
  verified: true,
  proofOfFunds: false,
  ticketLabel: null,
  aumLabel: null,
  revLabel: null,
  ...extra,
});
const rowTexts = (el: HTMLElement) =>
  [...el.querySelectorAll("[data-card-row]")].map((r) => [
    r.children[0]?.textContent,
    r.children[1]?.textContent,
  ]);

describe("PitchSnack member since: the date", () => {
  it("reads the owning account's created month for an owned profile", () => {
    expect(memberSinceMonth(false, "2026-10-05T03:12:45Z", "2026-11-20T00:00:00Z")).toBe("2026-10");
  });
  it("reads the profile's own created month when Managed by PitchSnack", () => {
    expect(memberSinceMonth(true, "2026-06-01T00:00:00Z", "2026-11-20T00:00:00Z")).toBe("2026-11");
  });
  it("gives nothing when no date is stored", () => {
    expect(memberSinceMonth(false, null, "2026-11-20T00:00:00Z")).toBeNull();
    expect(memberSinceMonth(true, "2026-06-01T00:00:00Z", undefined)).toBeNull();
    expect(memberSinceText(null)).toBe("");
  });
  it("shows the month and year only, in English and Thai", () => {
    expect(memberSinceText("2026-10")).toBe("since Oct 2026");
    expect(memberSinceText("2026-10", true)).toBe("ตั้งแต่ ต.ค. 2569");
  });
});

describe("PitchSnack member since: the row in the public view", () => {
  it("sits under Focus, in Based in's style", async () => {
    const el = await mount(<PublicInvestorCard i={investor({ memberSince: "2026-10" })} panel />);
    const rows = rowTexts(el);
    expect(rows.map((r) => r[0])).toEqual(["Based in", "Focus", "PitchSnack member"]);
    expect(rows[2]?.[1]).toBe("since Oct 2026");
    const cells = [...el.querySelectorAll("[data-card-row]")].map((r) => r.children);
    // Same label column and the same value style and inset as Based in.
    expect(cells[2]?.[0]?.className).toBe(cells[0]?.[0]?.className);
    expect(cells[2]?.[1]?.className).toBe(cells[0]?.[1]?.className);
    expect(cells[0]?.[0]?.className).toContain("w-[160px]");
    expect(cells[0]?.[1]?.className).toContain("pl-[10px]");
    expect(cells[1]?.[1]?.className).not.toContain("pl-[10px]");
    expect(el.querySelector("[data-member-since] svg")).toBeNull();
  });
  it("is in Thai for Thai readers", async () => {
    lang.value = "th";
    const el = await mount(<PublicInvestorCard i={investor({ memberSince: "2026-10" })} panel />);
    expect(rowTexts(el).at(-1)).toEqual(["สมาชิก PitchSnack", "ตั้งแต่ ต.ค. 2569"]);
  });
  it("is left out when there's no date", async () => {
    const el = await mount(<PublicInvestorCard i={investor({ memberSince: null })} panel />);
    expect(el.querySelector("[data-member-since]")).toBeNull();
    expect(rowTexts(el).map((r) => r[0])).toEqual(["Based in", "Focus"]);
  });
  it("stays off the investor cards, which keep their own rows and widths", async () => {
    const el = await mount(<PublicInvestorCard i={investor({ memberSince: "2026-10" })} />);
    await act(async () =>
      [...el.querySelectorAll("button")].find((b) => b.textContent?.includes("Show more"))?.click(),
    );
    expect(el.querySelector("[data-member-since]")).toBeNull();
    expect(el.querySelector("[data-card-row]")?.children[0]?.className).toContain("w-[88px]");
  });
});

describe("investor public view: no Mandate section", () => {
  const src = readFileSync("src/components/marketplace/investor-browse.tsx", "utf8");
  it("has no Mandate · shown as ranges heading or rows", () => {
    expect(src).not.toMatch(
      /shown as ranges|Investor type|Preferred stages|Assets under management/,
    );
    expect(src).toContain("<NdaLockedBox />");
  });
  it("still shows each of its values above", async () => {
    const el = await mount(
      <PublicInvestorCard
        i={investor({ ticketBand: "t2", aumBand: "a2", revBand: "r2", memberSince: "2026-10" })}
        panel
      />,
    );
    const text = el.textContent ?? "";
    for (const shown of [
      "Private Equity",
      "Ticket size",
      "Min. target revenue",
      "AUM",
      "Investment Focus",
      "Full acquisition",
      "Growth",
      "Investment geography",
      "Thailand",
    ])
      expect(text).toContain(shown);
  });
});

describe("Shown after the NDA is approved", () => {
  const items = () => [...document.querySelectorAll<HTMLElement>("[data-nda-item]")];
  const shown = () => document.querySelector('[role="tooltip"]')?.textContent ?? null;
  it("lists the five new names in order, each described by its explanation", async () => {
    const el = await mount(<NdaLockedBox />);
    expect(el.textContent).toContain("Shown after the NDA is approved");
    expect(items().map((i) => i.textContent)).toEqual([
      "Company identity",
      "Direct contact information",
      "Key decision-makers",
      "Investment capacity",
      "Investment portfolio",
    ]);
    expect(
      items().map(
        (i) => document.getElementById(i.getAttribute("aria-describedby") ?? "")?.textContent,
      ),
    ).toEqual([
      "Registered company name, trading name and logo.",
      "Official website, email address and telephone number.",
      "Names and positions of individuals responsible for investment and acquisition decisions.",
      "Exact assets under management (AUM) and typical investment size per transaction.",
      "Existing investments, portfolio companies and previous acquisitions.",
    ]);
    for (const i of items()) {
      expect(i.tabIndex).toBe(0);
      expect(i.className).toContain("cursor-help");
    }
    expect(el.textContent).not.toMatch(/Name & logo|Website & contacts|Exact AUM & ticket/);
  });
  it("uses the Thai names and explanations", async () => {
    lang.value = "th";
    await mount(<NdaLockedBox />);
    expect(items().map((i) => i.textContent)).toEqual(NDA_LOCKED_ITEMS.map((c) => c.th));
    expect(
      document.getElementById(items()[0]?.getAttribute("aria-describedby") ?? "")?.textContent,
    ).toBe("ชื่อบริษัทที่จดทะเบียน ชื่อทางการค้า และโลโก้");
  });
  it.each(NDA_LOCKED_ITEMS.map((c, k) => [k, c.tipEn] as const))(
    "opens item %i's tooltip on keyboard focus",
    async (k, tip) => {
      await mount(<NdaLockedBox />);
      expect(shown()).toBeNull();
      await act(async () => items()[k]?.focus());
      await vi.waitFor(() => expect(shown()).toBe(tip));
      await act(async () => items()[k]?.blur());
      await vi.waitFor(() => expect(shown()).toBeNull());
    },
  );
  it.each(NDA_LOCKED_ITEMS.map((c, k) => [k, c.tipEn] as const))(
    "opens item %i's tooltip on mouse hover",
    async (k, tip) => {
      await mount(<NdaLockedBox />);
      await act(async () =>
        items()[k]?.dispatchEvent(
          new PointerEvent("pointermove", { bubbles: true, pointerType: "mouse" }),
        ),
      );
      await vi.waitFor(() => expect(shown()).toBe(tip));
    },
  );
  it("opens on a tap and closes on a second tap or a tap elsewhere", async () => {
    await mount(<NdaLockedBox />);
    const tap = async (el: Element) => {
      await act(async () =>
        el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" })),
      );
      await act(async () => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    };
    const first = items()[0]!;
    await tap(first);
    await vi.waitFor(() => expect(shown()).toBe(NDA_LOCKED_ITEMS[0]?.tipEn));
    await tap(first);
    await vi.waitFor(() => expect(shown()).toBeNull());
    await tap(first);
    await vi.waitFor(() => expect(shown()).not.toBeNull());
    await act(async () =>
      document.body.dispatchEvent(
        new PointerEvent("pointerdown", { bubbles: true, pointerType: "touch" }),
      ),
    );
    await vi.waitFor(() => expect(shown()).toBeNull());
  });
});

describe("the investor's full profile after an NDA", () => {
  it.each([
    "src/components/investors/investor-detail-panel.tsx",
    "src/components/marketplace/private-investor-panel.tsx",
  ])("%s has no member row and no renamed box", (file) => {
    expect(readFileSync(file, "utf8")).not.toMatch(
      /memberSince|PitchSnack member|NdaLockedBox|NDA_LOCKED_ITEMS/,
    );
  });
});
