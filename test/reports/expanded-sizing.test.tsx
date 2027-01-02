import { readFileSync, readdirSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReportScroll } from "@/components/reports/report-scroll";
import { TouchReportContext } from "@/components/reports/touch-report";
import {
  reportGrowth,
  ReportGrowthContext,
  growReportText,
  incomeChartGeometry,
} from "@/components/reports/expanded-report-sizing";
import { IncomeHighlightsChart } from "@/components/financials/income-highlights-chart";
import { FinancialsOverview } from "@/components/financials/financials-overview";

const language = vi.hoisted(() => ({ value: "en" }));
vi.mock("@/i18n/language", () => ({ useTranslation: () => ({ language: language.value }) }));
let host: HTMLDivElement, root: Root, width: number;
let observers: (() => void)[];
beforeEach(() => {
  (globalThis as Record<string, unknown>)["IS_REACT_ACT_ENVIRONMENT"] = true;
  width = 760;
  language.value = "en";
  observers = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        observers.push(callback);
      }
      observe() {}
      disconnect() {}
    },
  );
  window.matchMedia = vi.fn().mockReturnValue({ matches: false });
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
  vi.spyOn(SVGSVGElement.prototype, "getBoundingClientRect").mockImplementation(
    () => ({ width }) as DOMRect,
  );
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  document.documentElement.classList.remove("dark");
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const context = (expanded: boolean) => ({
  enabled: false,
  expanded,
  tab: "income",
  onExpand: vi.fn(),
  onTab: vi.fn(),
});

describe("Larger report proportional sizing", () => {
  it.each([390, 760, 1024, 1280, 1440, 1920])("clamps report width / 760 at %ipx", (w) => {
    expect(reportGrowth(w)).toBe(Math.max(1, Math.min(1.4, w / 760)));
  });
  for (const lang of ["en", "th"])
    for (const dark of [false, true]) {
      it.each([390, 1024, 1280, 1440, 1920])(
        `applies one factor in ${lang}, ${dark ? "dark" : "light"}, %ipx without growing furniture`,
        (w) => {
          width = w;
          language.value = lang;
          document.documentElement.classList.toggle("dark", dark);
          act(() =>
            root.render(
              <>
                <header style={{ fontSize: 23 }}>Ready · Company · ×</header>
                <TouchReportContext.Provider value={context(true)}>
                  <ReportScroll>
                    <div role="tablist">
                      <button style={{ fontSize: 14 }}>Overview</button>
                    </div>
                    <section>
                      <h2 style={{ fontSize: 14 }}>A) Income Highlights</h2>
                      <div className="kpi-grid">
                        <div>
                          <small style={{ fontSize: 12 }}>Total Revenue</small>
                          <b style={{ fontSize: 14 }}>—</b>
                        </div>
                      </div>
                      <div className="income-legend" style={{ fontSize: 13 }}>
                        Legend
                      </div>
                      <table>
                        <thead>
                          <tr>
                            <th style={{ fontSize: 12 }}>Year</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td style={{ fontSize: 13 }}>—</td>
                          </tr>
                        </tbody>
                      </table>
                    </section>
                  </ReportScroll>
                </TouchReportContext.Provider>
              </>,
            ),
          );
          const body = host.querySelector<HTMLElement>(".rs-body")!;
          expect(body.style.getPropertyValue("--report-growth")).toBe(String(reportGrowth(w)));
          expect(body.style.transform).toBe("");
          for (const selector of ["h2", "small", "b", ".income-legend", "th", "td"])
            expect(body.querySelector<HTMLElement>(selector)!.style.fontSize).toMatch(
              /^calc\(.+var\(--report-growth, 1\)\)$/,
            );
          expect(host.querySelector("header")!.style.fontSize).toBe("23px");
          expect(body.querySelector("button")!.style.fontSize).toBe("14px");
        },
      );
    }
  it("changes the factor on resize, never accumulates growth, and restores normal text", () => {
    const render = (expanded: boolean) =>
      act(() =>
        root.render(
          <TouchReportContext.Provider value={context(expanded)}>
            <ReportScroll>
              <h2 style={{ fontSize: 14 }}>Title</h2>
            </ReportScroll>
          </TouchReportContext.Provider>,
        ),
      );
    render(true);
    width = 1064;
    act(() => observers.forEach((resize) => resize()));
    expect(
      host.querySelector<HTMLElement>(".rs-body")!.style.getPropertyValue("--report-growth"),
    ).toBe("1.4");
    expect(host.querySelector("h2")!.style.fontSize).toBe("calc(14px * var(--report-growth, 1))");
    render(false);
    expect(host.querySelector("h2")!.style.fontSize).toBe("14px");
    expect(host.querySelector(".rs-body")!.hasAttribute("data-report-expanded")).toBe(false);
  });
  it("does not double-scale inherited labels and preserves inline priorities", () => {
    const body = document.createElement("div");
    body.innerHTML =
      '<section style="font-size: 13px"><b style="font-size: 18px !important">—</b></section>';
    host.append(body);
    const restore = growReportText(body);
    expect(body.querySelector("section")!.style.fontSize).toBe(
      "calc(13px * var(--report-growth, 1))",
    );
    expect(body.querySelector("b")!.style.fontSize).toBe("calc(18px * var(--report-growth, 1))");
    restore();
    expect(body.querySelector("b")!.style.getPropertyPriority("font-size")).toBe("important");
  });
  it("freezes tab text even when it inherits its font from a growing ancestor", () => {
    const body = document.createElement("div");
    body.innerHTML =
      '<section style="font-size: 13px"><div role="tablist"><button>Overview</button></div></section>';
    host.append(body);
    const before = getComputedStyle(body.querySelector("button")!).fontSize;
    const restore = growReportText(body);
    expect(body.querySelector("button")!.style.fontSize).toBe(before);
    restore();
  });
  it("actual overview uses the measured plot only in Expand, retains circular geometry and restores the print chart", () => {
    width = 1064;
    act(() =>
      root.render(
        <TouchReportContext.Provider value={context(true)}>
          <ReportScroll>
            <FinancialsOverview
              years={[2024, 2025]}
              currency="THB"
              income={[]}
              position={[]}
              ratios={[]}
            />
          </ReportScroll>
        </TouchReportContext.Provider>,
      ),
    );
    expect(host.querySelector(".income-chart-expanded")).not.toBeNull();
    const ring = host.querySelector<SVGSVGElement>('svg[viewBox="0 0 180 180"]')!;
    expect(parseFloat(ring.style.width)).toBeCloseTo(180 * 1.4, 10);
    expect(ring.style.height).toBe(ring.style.width);
    expect(ring.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
    act(() => window.dispatchEvent(new Event("beforeprint")));
    expect(host.querySelector(".income-chart-expanded")).toBeNull();
    expect(host.querySelector('svg[viewBox="0 0 460 300"]')).not.toBeNull();
    act(() => window.dispatchEvent(new Event("afterprint")));
    expect(host.querySelector(".income-chart-expanded")).not.toBeNull();
  });
  it("keeps the normal pre-Expand fitted width and note unchanged", () => {
    width = 600;
    act(() =>
      root.render(
        <section className="hub-report">
          <button className="hub-expand-btn">Expand</button>
          <ReportScroll>
            <h2 style={{ fontSize: 14 }}>Title</h2>
          </ReportScroll>
        </section>,
      ),
    );
    const body = host.querySelector<HTMLElement>(".rs-body")!;
    expect(body.style.width).toBe("1040px");
    expect(body.style.transform).toContain("scale(");
    expect(body.style.getPropertyValue("--report-growth")).toBe("");
    expect(host.querySelector("h2")!.style.fontSize).toBe("14px");
    expect(host.textContent).toContain("Shown smaller to fit · Press Expand for full size");
  });
});

describe("Chart drawing geometry", () => {
  it.each([390, 760, 1024, 1280, 1440, 1920])(
    "draws to %ipx without stretched coordinates or overlapping groups",
    (w) => {
      width = w;
      const factor = reportGrowth(w);
      const bars = ["revenue", "gross", "net"].map((code) => ({
        code,
        lines: [code, "(Loss)"],
        prev: null,
        curr: null,
        change: 25.69,
      }));
      act(() =>
        root.render(
          <ReportGrowthContext.Provider value={{ expanded: true, factor }}>
            <IncomeHighlightsChart
              bars={bars}
              currency="THB"
              top={1}
              ticks={[1, 2 / 3, 1 / 3, 0]}
            />
          </ReportGrowthContext.Provider>,
        ),
      );
      const svg = host.querySelector("svg")!;
      const geometry = incomeChartGeometry(w, factor, 3);
      expect(svg.getAttribute("viewBox")).toBe(`0 0 ${w} ${geometry.height}`);
      expect(Number(svg.getAttribute("height"))).toBe(geometry.height);
      expect(svg.getAttribute("preserveAspectRatio")).toBe("xMidYMid meet");
      expect(geometry.bar).toBeLessThanOrEqual(72 * factor);
      expect(geometry.group).toBeGreaterThan(2 * geometry.bar + 12 * factor);
      const texts = [...svg.querySelectorAll("text")];
      expect(
        texts.find((node) => node.textContent === "THB")!.parentElement!.getAttribute("font-size"),
      ).toBe(String(12 * factor));
      expect(texts.find((node) => node.textContent === "—")!.getAttribute("font-size")).toBe(
        String(13 * factor),
      );
      expect(texts.find((node) => node.textContent === "+25.69%")!.getAttribute("font-size")).toBe(
        String(12 * factor),
      );
    },
  );
  it("redraws the SVG viewBox when its own box changes width", () => {
    act(() => root.render(<IncomeHighlightsChart bars={[]} currency="THB" top={1} ticks={[]} />));
    width = 910;
    act(() => observers.forEach((resize) => resize()));
    expect(host.querySelector("svg")!.getAttribute("viewBox")).toBe("0 0 910 300");
  });
  it("all report chart sources prohibit non-proportional SVG, canvas and chart images", () => {
    for (const folder of [
      "src/components/financials",
      "src/components/reports",
      "src/components/company-verification",
    ])
      for (const name of readdirSync(folder).filter((name) => name.endsWith(".tsx"))) {
        const source = readFileSync(`${folder}/${name}`, "utf8");
        expect(source, `${folder}/${name}`).not.toMatch(/preserveAspectRatio=["']none["']/);
        expect(source, `${folder}/${name}`).not.toMatch(/<canvas\b/);
        expect(source, `${folder}/${name}`).not.toMatch(
          /<img[^>]*(?:chart|gauge)[^>]*(?:scale|h-full|height=)/,
        );
      }
  });
});
