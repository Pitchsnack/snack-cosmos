import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent, PointerEvent, ReactNode } from "react";
import { MoveHorizontal } from "lucide-react";
import { useTranslation } from "@/i18n/language";
import { clickOpensLarger, fitScale } from "@/lib/report-fit";

/** The width every report lays out at with no overlaps (its full size, as after Expand). */
export const REPORT_MIN_WIDTH = 1040;

/** The Expand button that belongs to this report, if its place has one. The larger box itself never has one. */
function expandFor(el: HTMLElement | null) {
  if (!el || el.closest(".hub-expand")) return null;
  return (
    el.closest(".hub-report")?.querySelector<HTMLButtonElement>(":scope>.hub-expand-btn") ?? null
  );
}

/**
 * Shared wrapper for every report body. Where the report's place has Expand, the body is laid out at
 * full width and shown smaller (transform: scale) so its whole width fits the box, and a click on it
 * opens the larger box. Elsewhere, and inside the larger box, it scrolls sideways as before.
 */
export function ReportScroll({
  children,
  expandHint = false,
}: {
  children: ReactNode;
  expandHint?: boolean;
}) {
  const { language } = useTranslation();
  const th = language === "th";
  const wrap = useRef<HTMLDivElement>(null),
    ref = useRef<HTMLDivElement>(null),
    body = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ on: boolean; scale: number; w: number; h: number }>({
    on: false,
    scale: 1,
    w: 0,
    h: 0,
  });
  const [st, setSt] = useState({ more: false, left: false, right: false });
  const down = useRef<{ x: number; y: number } | null>(null);
  const update = useCallback(() => {
    const el = ref.current,
      b = body.current;
    if (!el || !b) return;
    if (expandFor(wrap.current)) {
      const box = el.clientWidth;
      if (box >= REPORT_MIN_WIDTH) {
        if (b.style.width) b.style.width = "";
        setFit((f) => (f.on && f.scale === 1 ? f : { on: true, scale: 1, w: 0, h: 0 }));
      } else {
        const w = `${REPORT_MIN_WIDTH}px`;
        if (b.style.width !== w) b.style.width = w;
        const full = Math.max(REPORT_MIN_WIDTH, b.scrollWidth),
          scale = fitScale(box, full),
          h = b.offsetHeight;
        setFit((f) =>
          f.on && f.scale === scale && f.w === full && f.h === h
            ? f
            : { on: true, scale, w: full, h },
        );
      }
      setSt((s) => (s.more ? { more: false, left: false, right: false } : s));
      return;
    }
    if (b.style.width) b.style.width = "";
    setFit((f) => (f.on ? { on: false, scale: 1, w: 0, h: 0 } : f));
    const more = el.scrollWidth > el.clientWidth + 1;
    setSt({
      more,
      left: more && el.scrollLeft > 2,
      right: more && el.scrollLeft < el.scrollWidth - el.clientWidth - 2,
    });
  }, []);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    if (body.current) ro.observe(body.current);
    window.addEventListener("resize", update);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [update]);
  const onPointerDown = (e: PointerEvent) => {
    down.current = { x: e.clientX, y: e.clientY };
  };
  const onClickCapture = (e: MouseEvent) => {
    if (!fit.on) return;
    const btn = expandFor(wrap.current);
    if (!btn) return;
    const d = down.current;
    const moved = d ? Math.hypot(e.clientX - d.x, e.clientY - d.y) : 0;
    e.preventDefault();
    e.stopPropagation();
    if (!clickOpensLarger({ selection: window.getSelection()?.toString() ?? "", moved })) return;
    btn.click();
  };
  const scaled = fit.on && fit.scale < 1;
  const phone = typeof window !== "undefined" && window.matchMedia("(max-width:639px)").matches;
  const note = th
    ? expandHint && !phone
      ? "เลื่อนไปด้านข้างเพื่อดูรายงานฉบับเต็ม หรือกดขยาย"
      : "เลื่อนไปด้านข้างเพื่อดูรายงานฉบับเต็ม"
    : expandHint && !phone
      ? "Scroll sideways to see the whole report, or click Expand."
      : "Scroll sideways to see the whole report.";
  return (
    <div className="rs-wrap" ref={wrap} data-fit={fit.on || undefined}>
      {scaled && (
        <p className="rs-fit-note">
          {th
            ? "ย่อขนาดให้พอดีกรอบ · กดขยายเพื่อดูขนาดเต็ม"
            : "Shown smaller to fit · Press Expand for full size"}
        </p>
      )}
      {!fit.on && st.more && (
        <p className="rs-note">
          <MoveHorizontal size={15} aria-hidden />
          {note}
        </p>
      )}
      <div className="rs-box">
        <div
          className="rs"
          ref={ref}
          onScroll={fit.on ? undefined : update}
          {...(fit.on
            ? { onPointerDown, onClickCapture }
            : {
                tabIndex: 0,
                role: "region",
                "aria-label": th ? "รายงาน เลื่อนด้านข้างได้" : "Report, scrolls sideways",
              })}
        >
          <div
            className="rs-fit"
            style={scaled ? { width: fit.w * fit.scale, height: fit.h * fit.scale } : undefined}
          >
            <div
              className="rs-body"
              ref={body}
              style={
                scaled ? { transform: `scale(${fit.scale})`, transformOrigin: "0 0" } : undefined
              }
            >
              {children}
            </div>
          </div>
        </div>
        {!fit.on && (
          <>
            <span className={`rs-fade rs-fade-l${st.left ? " on" : ""}`} aria-hidden />
            <span className={`rs-fade rs-fade-r${st.right ? " on" : ""}`} aria-hidden />
          </>
        )}
      </div>
    </div>
  );
}
