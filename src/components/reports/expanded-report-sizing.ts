import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type RefObject,
} from "react";
import { flushSync } from "react-dom";

export function reportGrowth(width: number) {
  return Math.min(1.4, Math.max(1, width / 760));
}

export const ReportGrowthContext = createContext({ expanded: false, factor: 1 });
export const useReportGrowth = () => useContext(ReportGrowthContext);

export function incomeChartGeometry(width: number, factor: number, count: number) {
  const stacked = width < 580 * factor;
  const height = 300 * factor;
  const left = 64 * factor;
  const group = (width - left - 16 * factor) / (stacked ? 1 : Math.max(1, count));
  const bar = Math.max(1, Math.min(72 * factor, (group - 32 * factor) / 2));
  return { stacked, height: height * (stacked ? count : 1), rowHeight: height, left, group, bar };
}

/** Printing reuses the original chart presentation and sizes. */
export function useReportPrint() {
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("print");
    const update = () => setPrinting(media.matches);
    const before = () => flushSync(() => setPrinting(true));
    const after = () => flushSync(() => setPrinting(false));
    media.addEventListener?.("change", update);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      media.removeEventListener?.("change", update);
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  return printing;
}

const FIXED =
  '[role="tablist"],.financial-screen-controls,.hub-report-tabs,.cv-tabs,.report-title-row';

/** Measure unmodified typography in a batch, so nested labels never grow twice. */
export function growReportText(body: HTMLElement) {
  const nodes = [...body.querySelectorAll<HTMLElement>("*")].filter(
    (node) => node instanceof HTMLElement,
  );
  const originals = nodes.map((node) => ({
    node,
    font: node.style.fontSize,
    priority: node.style.getPropertyPriority("font-size"),
  }));
  const sizes = nodes.map((node) => parseFloat(getComputedStyle(node).fontSize));
  originals.forEach(({ node }, i) => {
    const size = sizes[i];
    if (size && Number.isFinite(size))
      node.style.setProperty(
        "font-size",
        node.closest(FIXED) ? `${size}px` : `calc(${size}px * var(--report-growth, 1))`,
        "important",
      );
  });
  return () =>
    originals.forEach(({ node, font, priority }) => {
      node.style.setProperty("font-size", font, priority);
    });
}

/** Only the open larger report opts in; normal fitting and external furniture are untouched. */
export function useExpandedReportSizing(body: RefObject<HTMLDivElement | null>, expanded: boolean) {
  const [factor, setFactor] = useState(1);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el || !expanded) return;
    el.dataset["reportExpanded"] = "true";
    const resize = () => {
      const next = reportGrowth(el.clientWidth);
      el.style.setProperty("--report-growth", String(next));
      setFactor(next);
    };
    let restore = () => {};
    const text = () => {
      restore();
      // Disable growth while reading inherited sizes for newly loaded reports/tabs.
      el.style.setProperty("--report-growth", "1");
      restore = growReportText(el);
      resize();
    };
    text();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    const mo = new MutationObserver(text);
    mo.observe(el, { childList: true, subtree: true });
    window.addEventListener("resize", resize);
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", resize);
      restore();
      el.style.removeProperty("--report-growth");
      delete el.dataset["reportExpanded"];
    };
  }, [body, expanded]);
  return expanded ? factor : 1;
}

/** SVG coordinates use actual CSS pixels, not an anisotropically scaled viewBox. */
export function useChartWidth(ref: RefObject<SVGSVGElement | null>, enabled: boolean) {
  const [width, setWidth] = useState(760);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const resize = () => setWidth(Math.max(1, el.getBoundingClientRect().width));
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, enabled]);
  return width;
}
