import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/my-company-scroll.css", "utf8");
const normalizedCss = css.replace(/\s+/g, " ");

describe("My Company selected card shadow", () => {
  it("uses the requested shape-following shadow only on the outermost selected card", () => {
    expect(css).toMatch(
      /\.company-scroll-list\s+\[data-company-selected="true"\]:not\(\s*\[data-company-selected="true"\]\s+\[data-company-selected="true"\]\s*\)\s*\{/,
    );
    expect(normalizedCss).toContain(
      "filter: drop-shadow(0 6px 10px rgba(245, 158, 11, 0.22)) drop-shadow(0 1px 3px rgba(245, 158, 11, 0.18));",
    );
    expect(css).toMatch(
      /\.company-scroll-list \[data-company-selected\]\s*\{\s*transition: filter 150ms ease;\s*\}/,
    );
  });

  it("keeps shadow clearance outside the card-width column", () => {
    expect(css).toMatch(/\.company-scroll-list\s*\{[^}]*padding-block: 14px;/s);
    const shared = readFileSync("src/styles/standard-browse-card.css", "utf8");
    expect(shared).toContain("width: calc(100% + 28px); margin-inline: -14px; padding-inline: 14px;");
    const control = readFileSync("src/styles/control-clients.css", "utf8");
    expect(control).not.toContain("padding-inline: 13px");
  });

  it("does not animate the shadow when reduced motion is requested", () => {
    expect(css).toMatch(
      /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.company-scroll-list \[data-company-selected\]\s*\{\s*transition: none;\s*\}\s*\}/,
    );
  });
});
