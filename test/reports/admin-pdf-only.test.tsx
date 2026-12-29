import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FinancialReportHeader } from "@/components/financials/financial-report-view";
import { isAdminReportScreen, TouchReportContext } from "@/components/reports/touch-report";
import type { StartupFinancials } from "@/lib/financials.functions";

const language = vi.hoisted(() => ({ value: "en" }));
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: language.value, t: (text: string) => text }),
}));
vi.mock("@/components/financials/company-profile-card", () => ({
  CompanyProfileCard: () => null,
}));
const data = {
  years: [2023, 2024],
  currency: "THB",
  legalNameEn: "Test company",
  income: [],
  position: [],
  cashFlow: [],
  ratios: [],
} as unknown as StartupFinancials;
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  (globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;
  language.value = "en";
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener() {}, removeEventListener() {} });
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("PDF actions belong to Admin screens, not Control people", () => {
  it.each([
    ["seller", false],
    ["buyer", false],
    ["admin", true],
  ])("%s mode permits PDF actions: %s", (mode, allowed) => {
    expect(isAdminReportScreen({ mode })).toBe(allowed);
    // An Admin-route default must never override the selected Seller/Buyer tab.
    expect(isAdminReportScreen({ mode, workspace: "startups" })).toBe(allowed);
  });
  it.each([
    ["my-startups", false, false],
    ["my-startups", true, false],
    ["startups", false, true],
    ["startups", true, false],
  ])("%s route, read-only %s permits PDF actions: %s", (workspace, readOnly, allowed) => {
    expect(isAdminReportScreen({ workspace, readOnly })).toBe(allowed);
  });
  it.each(["en", "th"])("keeps Admin Export PDF working in %s", (lang) => {
    language.value = lang;
    const print = vi.fn();
    window.print = print;
    act(() => root.render(<FinancialReportHeader data={data} report="statements" adminScreen />));
    const button = [...host.querySelectorAll("button")].find(
      (b) => b.textContent === (lang === "th" ? "ส่งออก PDF" : "Export PDF"),
    );
    expect(button).toBeDefined();
    act(() => button!.click());
    expect(print).toHaveBeenCalledOnce();
  });
  it.each(["en", "th"])(
    "has no PDF action on marketplace headers in %s, normal and expanded",
    (lang) => {
      language.value = lang;
      for (const report of ["statements", "pnl"] as const) {
        for (const enabled of [false, true]) {
          for (const expanded of [false, true]) {
            act(() =>
              root.render(
                <TouchReportContext.Provider
                  value={{ enabled, expanded, tab: "income", onExpand() {}, onTab() {} }}
                >
                  <FinancialReportHeader data={data} report={report} />
                </TouchReportContext.Provider>,
              ),
            );
            expect(
              [...host.querySelectorAll("button")].some((b) => /PDF/.test(b.textContent ?? "")),
            ).toBe(false);
          }
        }
      }
    },
  );
});
