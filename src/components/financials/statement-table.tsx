import { Fragment, useLayoutEffect, useRef, useState } from "react";
import { useTouchReport } from "@/components/reports/touch-report";
import { useReportGrowth } from "@/components/reports/expanded-report-sizing";
import {
  chooseStatementFit,
  DESKTOP_REPORT_QUERY,
  STATEMENT_FIT_LEVELS,
  statementNaturalWidth,
} from "./statement-fit";
import { cn } from "@/lib/utils";
import { EMPTY, fmtAmount, fmtNumber, type StatementRowDef } from "@/lib/financials";
import type { StatementItem } from "@/lib/financials.functions";
import "@/styles/statement-table.css";

const HEAD = "bg-[hsl(222_47%_23%)] text-white";

export function StatementTable({
  years,
  rows,
  items,
  sections,
  fitKey = "",
  onFit,
}: {
  years: number[];
  rows?: StatementRowDef[];
  items: StatementItem[];
  /** Optional grouped layout (cash flow). */
  sections?: { title: string; rows: StatementRowDef[] }[];
  fitKey?: string;
  onFit?: (key: string, scale: number) => void;
}) {
  const touch = useTouchReport();
  const growth = useReportGrowth();
  const wrap = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [scroll, setScroll] = useState({ on: false, left: false, right: false, label: 0 });
  const yearsKey = years.join(",");
  const updateScroll = () => {
    const box = wrap.current;
    if (!box) return;
    const on =
      !touch.expanded &&
      window.matchMedia("(min-width: 1000px)").matches &&
      !window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const more = on && box.scrollWidth > box.clientWidth + 1;
    setScroll({
      on,
      left: more && box.scrollLeft > 2,
      right: more && box.scrollLeft < box.scrollWidth - box.clientWidth - 2,
      label: tableRef.current?.querySelector<HTMLElement>("th[rowspan]")?.offsetWidth ?? 0,
    });
  };
  useLayoutEffect(() => {
    const box = wrap.current;
    if (!box) return;
    const on =
      !touch.expanded &&
      window.matchMedia("(min-width: 1000px)").matches &&
      !window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    if (on) box.scrollLeft = Math.max(0, box.scrollWidth - box.clientWidth);
    updateScroll();
    const observer = new ResizeObserver(() => updateScroll());
    observer.observe(box);
    if (tableRef.current) observer.observe(tableRef.current);
    window.addEventListener("resize", updateScroll);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateScroll);
    };
    // Scroll only when opening a different year set or leaving Expand, never on a parent refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearsKey, touch.expanded]);
  const [fit, setFit] = useState<{ scale: number; width: number; height: number } | null>(null);
  useLayoutEffect(() => {
    if (
      growth.expanded ||
      !touch.expanded ||
      touch.enabled ||
      !window.matchMedia(DESKTOP_REPORT_QUERY).matches
    ) {
      setFit(null);
      return;
    }
    const box = wrap.current,
      table = tableRef.current;
    if (!box || !table) return;
    const update = () => {
      const available = box.clientWidth;
      if (!available) return;
      const probe = table.cloneNode(true) as HTMLTableElement;
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText =
        "position:absolute;left:0;top:0;visibility:hidden;width:max-content;min-width:0;transform:none;pointer-events:none";
      box.append(probe);
      const widths: number[] = [];
      for (const level of STATEMENT_FIT_LEVELS) {
        probe.dataset["statementFit"] = level;
        widths.push(statementNaturalWidth(probe));
        if (widths[widths.length - 1]! <= available) break;
      }
      probe.remove();
      const result = chooseStatementFit(available, widths);
      table.dataset["statementFit"] = STATEMENT_FIT_LEVELS[result.level];
      table.style.width = `${result.width}px`;
      const next = { scale: result.scale, width: result.width, height: table.offsetHeight };
      setFit((prev) =>
        prev?.scale === next.scale && prev.width === next.width && prev.height === next.height
          ? prev
          : next,
      );
      onFit?.(fitKey, result.scale);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(box);
    observer.observe(table);
    window.addEventListener("resize", update);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
      delete table.dataset["statementFit"];
      table.style.width = "";
    };
  }, [growth.expanded, touch.expanded, touch.enabled, years, items, rows, sections, fitKey, onFit]);
  const byKey = new Map<string, StatementItem>();
  for (const it of items) byKey.set(`${it.item_code}:${it.fiscal_year}`, it);

  const groups = sections ?? [{ title: "", rows: rows ?? [] }];
  const colCount = years.length * 2 + 1;

  return (
    <div className="statement-frame">
      <div
        ref={wrap}
        onScroll={updateScroll}
        data-desktop-fit={fit ? true : undefined}
        className="statement-scroll overflow-x-auto rounded-lg border border-border/60"
        style={fit && fit.scale < 1 ? { height: fit.height * fit.scale } : undefined}
      >
        <table
          ref={tableRef}
          style={
            fit && fit.scale < 1
              ? { width: fit.width, transform: `scale(${fit.scale})`, transformOrigin: "0 0" }
              : undefined
          }
          className="statement-table w-max min-w-full border-collapse text-[13px]"
        >
          <thead>
            <tr>
              <th
                rowSpan={2}
                className={cn(
                  "sticky left-0 z-10 min-w-[240px] p-[10px] text-left font-semibold",
                  HEAD,
                )}
              >
                <span className="statement-label">Unit : Baht</span>
              </th>
              {years.map((y) => (
                <th
                  key={y}
                  colSpan={2}
                  className={cn("statement-year p-[10px] text-center text-[13px] font-bold", HEAD)}
                >
                  {y}
                </th>
              ))}
            </tr>
            <tr>
              {years.map((y) => (
                <Fragment key={y}>
                  <th
                    className={cn(
                      "statement-amount whitespace-nowrap p-[10px] text-right text-[12px] font-medium",
                      HEAD,
                    )}
                  >
                    Amount
                  </th>
                  <th
                    className={cn(
                      "statement-change whitespace-nowrap p-[10px] text-right text-[12px] font-medium",
                      HEAD,
                    )}
                  >
                    %Change
                  </th>
                </Fragment>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <Fragment key={group.title || "all"}>
                {group.title && (
                  <tr>
                    <td
                      colSpan={colCount}
                      className={cn(
                        "px-4 py-2 text-center text-xs font-semibold uppercase tracking-wide",
                        HEAD,
                      )}
                    >
                      {group.title}
                    </td>
                  </tr>
                )}
                {group.rows.map((row) => (
                  <tr key={row.code} className="border-t border-border/50">
                    <th
                      scope="row"
                      className={cn(
                        "sticky left-0 z-10 p-[10px] text-left font-normal",
                        HEAD,
                        row.isTotal && "font-semibold",
                      )}
                    >
                      <span className="statement-label">{row.label}</span>
                    </th>
                    {years.map((y, yearIndex) => {
                      const it = byKey.get(`${row.code}:${y}`);
                      return (
                        <Fragment key={y}>
                          <td
                            className={cn(
                              "statement-amount h-10 whitespace-nowrap p-[10px] text-right text-[13px] tabular-nums",
                              yearIndex % 2 === 1 && "statement-band",
                              row.isTotal && "font-bold",
                            )}
                          >
                            {it ? fmtAmount(it.amount) : EMPTY}
                          </td>
                          <td
                            className={cn(
                              "statement-change whitespace-nowrap p-[10px] text-right text-[12px] tabular-nums text-muted-foreground",
                              yearIndex % 2 === 1 && "statement-band",
                            )}
                          >
                            {it && it.percent_change !== null
                              ? fmtNumber(it.percent_change)
                              : EMPTY}
                          </td>
                        </Fragment>
                      );
                    })}
                  </tr>
                ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {scroll.on && (
        <>
          <span className="statement-fade-right" data-on={scroll.right} aria-hidden="true" />
          <span
            className="statement-label-shadow"
            data-on={scroll.left}
            style={{ left: scroll.label }}
            aria-hidden="true"
          />
        </>
      )}
    </div>
  );
}
