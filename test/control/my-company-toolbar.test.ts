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
  });
  it("the buyer Add action reuses the existing button without replacing its start flow", () => {
    const source = readFileSync("src/components/control/control-add-profile.tsx", "utf8");
    expect(source).toContain(
      "<AddInvestorProfileButton onClick={() => void start()} busy={busy} />",
    );
    expect(source).toContain("await prepare({ data: { newClient, kind } })");
  });
});
