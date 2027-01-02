import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { readFileSync } from "node:fs";
import { ReportScroll } from "@/components/reports/report-scroll";
import {
  TouchReportContext,
  TOUCH_TABLET_QUERY,
  isReportControl,
} from "@/components/reports/touch-report";
import {
  FinancialReportHeader,
  FinancialReportView,
} from "@/components/financials/financial-report-view";
import { HubExpandBox } from "@/components/reports/hub-expand";
import { fitScale } from "@/lib/report-fit";
import type { StartupFinancials } from "@/lib/financials.functions";
vi.mock("@/i18n/language", () => ({
  useTranslation: () => ({ language: "en", t: (s: string) => s }),
}));
const data = {
  years: [2022, 2023, 2024],
  currency: "THB",
  legalNameEn: "Test company",
  income: [],
  position: [],
  ratios: [],
  cashFlow: [],
} as unknown as StartupFinancials;
let host: HTMLDivElement, root: Root;
const context = (onExpand = vi.fn(), expanded = false) => ({
  enabled: true,
  expanded,
  tab: "income",
  onExpand,
  onTab: vi.fn(),
});
beforeEach(() => {
  (globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(700);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(1040);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
  window.matchMedia = vi
    .fn()
    .mockReturnValue({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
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
const click = (el: Element) =>
  act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
describe("Touch tablet report contract", () => {
  it("detects coarse non-hover screens above 600px, excluding print", () => {
    expect(TOUCH_TABLET_QUERY).toBe(
      "screen and (hover: none) and (pointer: coarse) and (min-width: 601px)",
    );
  });
  it.each(["button", "a", "select", "input"])("recognises a nested %s control", (tag) => {
    const el = document.createElement(tag),
      child = document.createElement("span");
    el.append(child);
    expect(isReportControl(child)).toBe(true);
  });
  it("does not treat a table cell as a control", () =>
    expect(isReportControl(document.createElement("td"))).toBe(false));
  it("fitted tab, button and link clicks run their actions, but a table tap expands", () => {
    const expand = vi.fn(),
      action = vi.fn();
    act(() =>
      root.render(
        <TouchReportContext.Provider value={context()}>
          <section className="hub-report">
            <button className="hub-expand-btn" onClick={expand}>
              Expand
            </button>
            <ReportScroll>
              <button role="tab" onClick={action}>
                Cash Flow
              </button>
              <a onClick={action}>Link</a>
              <button onClick={action}>Action</button>
              <table>
                <tbody>
                  <tr>
                    <td>Figure</td>
                  </tr>
                </tbody>
              </table>
            </ReportScroll>
          </section>
        </TouchReportContext.Provider>,
      ),
    );
    for (const el of host.querySelectorAll(".rs button,.rs a")) click(el);
    expect(action).toHaveBeenCalledTimes(3);
    expect(expand).not.toHaveBeenCalled();
    click(host.querySelector("td")!);
    expect(expand).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("Tap the table or Expand");
  });
  it("desktop retains click-to-expand capture and has no extra Expand buttons", () => {
    const expand = vi.fn(),
      action = vi.fn();
    act(() =>
      root.render(
        <section className="hub-report">
          <button className="hub-expand-btn" onClick={expand}>
            Expand
          </button>
          <ReportScroll>
            <button onClick={action}>Action</button>
          </ReportScroll>
          <FinancialReportView data={data} report="statements" />
        </section>,
      ),
    );
    click(host.querySelector(".rs button")!);
    expect(action).not.toHaveBeenCalled();
    expect(expand).toHaveBeenCalledOnce();
    expect(host.querySelector(".statement-expand")).toBeNull();
  });
  it.each([false, true])(
    "inline header Expand still fits and opens the report (touch: %s)",
    (enabled) => {
      const expand = vi.fn();
      act(() =>
        root.render(
          <TouchReportContext.Provider value={{ ...context(), enabled }}>
            <section className="hub-report">
              <header>
                <div className="report-title-actions">
                  <button className="hub-expand-btn" onClick={expand}>
                    Expand
                  </button>
                </div>
              </header>
              <ReportScroll>
                <table>
                  <tbody>
                    <tr>
                      <td>Figure</td>
                    </tr>
                  </tbody>
                </table>
              </ReportScroll>
            </section>
          </TouchReportContext.Provider>,
        ),
      );
      expect(host.querySelector(".rs-wrap[data-fit]")).not.toBeNull();
      click(host.querySelector("td")!);
      expect(expand).toHaveBeenCalledOnce();
    },
  );
  it("all three statements have the second Expand, sharing the same action and tab updates", () => {
    const ctx = context();
    act(() =>
      root.render(
        <TouchReportContext.Provider value={ctx}>
          <FinancialReportView data={data} report="statements" />
        </TouchReportContext.Provider>,
      ),
    );
    expect(host.querySelectorAll(".statement-expand")).toHaveLength(3);
    click(host.querySelector(".statement-expand")!);
    expect(ctx.onExpand).toHaveBeenCalledOnce();
    click(host.querySelector('[role="tab"][aria-selected="false"]')!);
    expect(ctx.onTab).toHaveBeenCalledWith("position");
  });
  it("expanded statements contain only statements and remarks, preserve the selected tab without shrinking the report body", () => {
    act(() =>
      root.render(
        <TouchReportContext.Provider value={{ ...context(vi.fn(), true), tab: "cash-flow" }}>
          <FinancialReportHeader data={data} report="statements" tab="cash-flow" />
        </TouchReportContext.Provider>,
      ),
    );
    expect(host.querySelector(".touch-statement-meta")?.textContent).toBe(
      "Test company · 2022–2024 · Unit : Baht",
    );
    expect(host.querySelector("select")).toBeNull();
    expect(host.textContent).not.toContain("Export PDF");
    expect(host.textContent).not.toContain("Registration and directors");
    expect(host.querySelector('[data-active="true"]')?.textContent).toContain("Cash Flow");
    expect(host.textContent).toContain("Whole report");
    expect(host.querySelector(".rs-body")?.getAttribute("style")).not.toContain("scale(");
    expect(host.querySelector(".rs-body")?.getAttribute("data-report-expanded")).toBe("true");
  });
  it("short expanded statements stay at 100% instead of shrinking a 1040px canvas", () => {
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(700);
    act(() =>
      root.render(
        <TouchReportContext.Provider value={context(vi.fn(), true)}>
          <FinancialReportHeader data={data} report="statements" />
        </TouchReportContext.Provider>,
      ),
    );
    expect(host.querySelector(".rs-body")?.getAttribute("style")).not.toContain("scale(");
    expect(host.textContent).not.toContain("pinch to zoom");
  });
  it("touch Expand stays in the buyer focus trap and restores scroll locks on close", () => {
    const dialog = document.createElement("div");
    dialog.className = "hub-dialog";
    const anchor = document.createElement("div");
    dialog.append(anchor);
    document.body.append(dialog);
    act(() =>
      root.render(
        <HubExpandBox
          touch
          anchor={anchor}
          title="Statements"
          tag={null}
          sub="Company"
          icon={null}
          onClose={vi.fn()}
          closeLabel="Close the larger view"
          closeTip="Close"
        >
          <p>Report</p>
        </HubExpandBox>,
      ),
    );
    const box = document.querySelector(".hub-expand")!;
    expect(box.parentElement).toBe(dialog);
    expect(box.getAttribute("style")).toContain("position: fixed");
    expect(document.body.style.overflow).toBe("hidden");
    expect(dialog.style.overflow).toBe("hidden");
    act(() => root.render(null));
    expect(document.body.style.overflow).toBe("");
    expect(dialog.style.overflow).toBe("");
    dialog.remove();
  });
  it.each([
    [768, 644],
    [820, 696],
    [1024, 612],
    [1180, 768],
  ])("full-width page at %ipx fits the unchanged 1040px report", (_, width) => {
    expect(fitScale(width, 1040)).toBeCloseTo(width / 1040, 10);
  });
  it("touch styles keep compact labels, year lines, single horizontal overflow and native zoom", () => {
    const css = readFileSync("src/styles/reports-hub.css", "utf8");
    expect(css).toContain("(hover: none) and (pointer: coarse) and (min-width: 601px)");
    expect(css).toContain("min-width: 150px");
    expect(css).toContain("overscroll-behavior-x: contain");
    expect(css).toContain("min-height: 44px");
    expect(css).not.toContain("touch-action: none");
    const lines = readFileSync("src/styles/statement-table.css", "utf8");
    expect(lines).toContain("--statement-year-line: #aeb6c6");
  });
});
