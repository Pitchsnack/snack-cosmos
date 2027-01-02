import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("Control toolbar integration boundaries", () => {
  it("my-startups uses the active tab instead of hard-coding sellers", () => {
    const source = readFileSync("src/routes/_authenticated/my-startups.index.tsx", "utf8");
    expect(source).toContain("const { persona } = usePersona()");
    expect(source).toContain("<ControlCompany kind={persona} />");
    expect(source).not.toContain('<ControlCompany kind="seller" />');
  });
  it("navy selection and dimensions stay scoped to Control", () => {
    const css = readFileSync("src/styles/control-clients.css", "utf8");
    expect(css).toContain('.control-company-toolbar > button[aria-pressed="true"]');
    expect(css).toContain("background: var(--control-toolbar-navy)");
    expect(css).toContain("height: 38px");
    expect(css).toContain('.control-company-views [aria-selected="true"]');
    const shared = readFileSync("src/styles/standard-browse-card.css", "utf8");
    expect(shared).toContain("--standard-card-closed-height: 452px;");
    expect(shared).toContain("--standard-card-tab-height: 60px;");
    expect(css).not.toContain(".control-company .standard-card:not(.standard-card-open)");
    expect(css).not.toContain(".control-company [data-card-tabs]");
  });
  it("keeps wrapping and three-column limits scoped to Control", () => {
    const css = readFileSync("src/styles/control-clients.css", "utf8");
    expect(css).toContain("--control-add-amber: #f5a623");
    expect(css).toContain("--control-add-ink: #3b2203");
    expect(css).toMatch(/\.control-company-subtitle\s*\{\s*white-space: nowrap;/);
    expect(css).toMatch(
      /\.control-company\[data-company-mode="grid"\] \.control-client-items\s*\{\s*grid-template-columns: repeat\(3,\s*minmax\(0,\s*1fr\)\);/,
    );
    expect(css).not.toContain("repeat(auto-fill, minmax(min(280px, 100%), 1fr))");
    expect(css).toMatch(
      /\.control-company-filters > \[role="combobox"\]\s*\{\s*width: max-content;\s*min-width: max-content;/,
    );
  });
  it("the buyer Add action reuses the existing button without replacing its start flow", () => {
    const source = readFileSync("src/components/control/control-add-profile.tsx", "utf8");
    expect(source).toContain(
      "<AddInvestorProfileButton onClick={() => void start()} busy={busy} />",
    );
    expect(source).toContain("await prepare({ data: { newClient, kind } })");
  });
  it("locks the two-column card width to the one shared rule", () => {
    const shared = readFileSync("src/components/my-business/card-column.ts", "utf8");
    expect(shared).toContain(
      'CARD_COLUMN_GRID = "gap-4 lg:grid-cols-[var(--standard-card-width)_minmax(0,1fr)]"',
    );
    const layout = readFileSync("src/components/my-business/company-scroll-layout.tsx", "utf8");
    expect(layout).toContain('cn("company-scroll-layout grid", CARD_COLUMN_GRID, className)');
    const css = readFileSync("src/styles/control-clients.css", "utf8");
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
      ([, selector, body]) =>
        /company-scroll-layout|control-split-body|control-two-columns/.test(selector ?? "") &&
        /grid-template-columns|grid-template\s*:|(^|[\s;])(min-|max-)?width\s*:/.test(body ?? ""),
    );
    expect(rules.map(([, selector]) => selector?.trim())).toEqual([]);
    const host = readFileSync("src/components/control/control-company.tsx", "utf8");
    expect(host).not.toMatch(/grid-cols-\[minmax\(/);
    expect(host).not.toContain("columns={CONTROL_CARD_COLUMN_GRID}");
    expect(css).not.toContain("padding-inline: 13px");
  });
  it("locks only ungrouped two-column views to the viewport", () => {
    const host = readFileSync("src/components/control/control-company.tsx", "utf8");
    expect(host).toContain("pageScroll={grouped}");
    const layout = readFileSync("src/components/my-business/company-scroll-layout.tsx", "utf8");
    expect(layout).toContain("const enabled = media.matches && !pageScroll;");
    const css = readFileSync("src/styles/my-company-scroll.css", "utf8");
    expect(css).toMatch(
      /\.company-scroll-layout\[data-company-page-scroll="true"\]\s*\{\s*height: auto;\s*\}/,
    );
    expect(css).toContain("overscroll-behavior-y: auto");
  });
});
