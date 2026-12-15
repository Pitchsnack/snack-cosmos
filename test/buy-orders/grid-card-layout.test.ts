import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const card = readFileSync("src/styles/businesses-wanted.css", "utf8");
const discovery = readFileSync("src/styles/public-discovery.css", "utf8");
const cardTsx = readFileSync("src/components/businesses-wanted/bw-card.tsx", "utf8");

/** The last declaration block written for a selector, as the browser applies it. */
function lastRule(css: string, selector: string) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const all = [...css.matchAll(new RegExp(`(?:^|[}\\n])\\s*${esc}\\s*\\{([^}]*)\\}`, "g"))];
  return all.at(-1)?.[1] ?? "";
}

/** Card widths in a `repeat(auto-fill, minmax(min, 1fr))` grid: empty columns are kept, so the count never matters. */
function autoFillWidths(row: number, min: number, gap: number, cards: number) {
  const tracks = Math.max(1, Math.floor((row + gap) / (min + gap)));
  const width = (row - gap * (tracks - 1)) / tracks;
  return Array.from({ length: cards }, (_, i) => ({ column: i % tracks, width }));
}

describe("Businesses Wanted Grid columns", () => {
  const wanted = lastRule(discovery, ".discovery[data-tab=wanted] .discovery-grid");
  const marketplace = lastRule(card, ".bw-grid");

  it("keeps empty columns on Discovery and in the Marketplace", () => {
    expect(wanted).toContain("repeat(auto-fill,minmax(min(100%,18.75rem),1fr))");
    expect(marketplace).toContain("repeat(auto-fill, minmax(300px, 1fr))");
    expect(wanted + marketplace).not.toContain("auto-fit");
  });

  it("gives 1, 2, 3 and 4 buy orders the same width on a wide screen, the single one in the first column", () => {
    // Discovery's content row at 1440px: 1160px wrap less 2 × 20px padding; 300px minimum, 20px gap.
    const widths = [1, 2, 3, 4].map((n) => autoFillWidths(1120, 300, 20, n));
    const all = widths.flat().map((x) => x.width);
    expect(new Set(all).size).toBe(1);
    expect(all[0]).toBeCloseTo(360, 5);
    expect(widths[0]).toEqual([{ column: 0, width: all[0] }]);
    expect(widths[2]!.map((x) => x.column)).toEqual([0, 1, 2]);
    expect(widths[3]![3]!.column).toBe(0);
  });

  it("still shows one card per row on a phone", () => {
    expect(autoFillWidths(350, 300, 20, 3).map((x) => x.column)).toEqual([0, 0, 0]);
  });
});

describe("Buy order card: Buying requirement", () => {
  const equal = "grid-template-columns: minmax(0, 1fr) minmax(0, 1fr)";

  it("uses the same two equal columns in every row", () => {
    expect(lastRule(card, ".bw-box")).toContain(equal);
    expect(lastRule(card, ".bw-loc")).toContain(equal);
    expect(lastRule(card, ".bw-loc")).toMatch(/gap: 0;\s*padding: 0/);
    expect(card).not.toContain(".75fr 2fr");
  });

  it("puts Location and City in that row, with the same divider as the rows below", () => {
    expect(cardTsx).toMatch(
      /bw-cell bw-span bw-loc">\s*<div><small>\{c\("Location"[^\n]*\n\s*<div className="min-w-0"><small>\{c\("City"/,
    );
    expect(lastRule(card, ".bw-loc > div + div")).toContain(
      "border-left: 1px solid var(--bw-soft)",
    );
    expect(lastRule(card, ".bw-cell:nth-child(2n+1):not(.bw-span)")).toContain(
      "border-left: 1px solid var(--bw-soft)",
    );
    expect(lastRule(card, ".bw-loc > div")).toContain("padding: 7px 12px");
    expect(lastRule(card, ".bw-cell")).toContain("padding: 7px 12px");
  });

  it("wraps a long label or value inside its own column", () => {
    const wrap = lastRule(card, ".bw-box small, .bw-box b, .bw-box .bw-one");
    expect(wrap).toContain("white-space: normal");
    expect(wrap).toContain("overflow-wrap: anywhere");
  });
});

describe("Buy order card: description", () => {
  const desc = lastRule(card, ".bw-desc");

  it("stops at two lines", () => {
    expect(desc).toContain("-webkit-line-clamp: 2");
    expect(desc).toContain("overflow: hidden");
  });

  it("breaks a long word without spaces inside the card", () => {
    expect(desc).toContain("overflow-wrap: anywhere");
  });
});
