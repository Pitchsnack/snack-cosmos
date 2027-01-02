import { useRef } from "react";
import { EMPTY, fmtCompact, fmtNumber } from "@/lib/financials";
import {
  incomeChartGeometry,
  useChartWidth,
  useReportGrowth,
} from "@/components/reports/expanded-report-sizing";

export type IncomeBar = {
  code: string;
  lines: string[];
  prev: number | null;
  curr: number | null;
  change: number | null;
};

/** Expanded-only plot: one SVG unit is one rendered pixel in both directions. */
export function IncomeHighlightsChart({
  bars,
  currency,
  top,
  ticks,
}: {
  bars: IncomeBar[];
  currency: string;
  top: number;
  ticks: number[];
}) {
  const ref = useRef<SVGSVGElement>(null);
  const { factor } = useReportGrowth();
  const width = useChartWidth(ref, true);
  const g = incomeChartGeometry(width, factor, bars.length);
  const base = 244 * factor,
    plotTop = 54 * factor;
  const height = (value: number | null) => Math.max(0, ((value ?? 0) / top) * (base - plotTop));
  return (
    <svg
      ref={ref}
      className="income-chart-expanded"
      width="100%"
      height={g.height}
      viewBox={`0 0 ${width} ${g.height}`}
      preserveAspectRatio="xMidYMid meet"
      fontFamily="inherit"
      role="img"
      aria-label="Income highlights"
    >
      {Array.from({ length: g.stacked ? bars.length : 1 }, (_, row) => (
        <g key={row} transform={`translate(0 ${row * g.rowHeight})`}>
          <g fontSize={12 * factor} fill="#6B7280">
            <text x={0} y={16 * factor}>
              {currency}
            </text>
            {ticks.map((tick, i) => {
              const y = plotTop + (i * (base - plotTop)) / 3;
              return (
                <g key={tick}>
                  <text x={g.left - 8 * factor} y={y + 4 * factor} textAnchor="end">
                    {tick === 0 ? "0" : fmtCompact(tick, 1)}
                  </text>
                  <line x1={g.left} x2={width} y1={y} y2={y} stroke="var(--border)" />
                </g>
              );
            })}
          </g>
        </g>
      ))}
      {bars.map((bar, i) => {
        const cx = g.left + g.group * ((g.stacked ? 0 : i) + 0.5);
        const offset = g.stacked ? i * g.rowHeight : 0;
        const hp = height(bar.prev),
          hc = height(bar.curr);
        const pillY = Math.max(22 * factor, base - Math.max(hp, hc) - 47 * factor);
        return (
          <g key={bar.code} transform={`translate(0 ${offset})`}>
            {[
              { value: bar.prev, h: hp, x: cx - g.bar - 6 * factor, color: "#C7D6F0" },
              { value: bar.curr, h: hc, x: cx + 6 * factor, color: "#122B54" },
            ].map((b, j) => (
              <g key={j}>
                <rect
                  x={b.x}
                  y={base - b.h}
                  width={g.bar}
                  height={Math.max(1, b.h)}
                  rx={3 * factor}
                  fill={b.color}
                />
                <text
                  x={b.x + g.bar / 2}
                  y={base - b.h - 8 * factor}
                  fontSize={13 * factor}
                  fontWeight={600}
                  fill="var(--foreground)"
                  textAnchor="middle"
                >
                  {b.value === null ? EMPTY : fmtCompact(b.value, 1)}
                </text>
              </g>
            ))}
            {bar.change !== null && (
              <g>
                <rect
                  x={cx - 47 * factor}
                  y={pillY}
                  width={94 * factor}
                  height={24 * factor}
                  rx={12 * factor}
                  fill={bar.change >= 0 ? "#E8F6EE" : "#FDECEC"}
                />
                <text
                  x={cx}
                  y={pillY + 16 * factor}
                  fontSize={12 * factor}
                  fontWeight={600}
                  fill={bar.change >= 0 ? "#16A34A" : "#DC2626"}
                  textAnchor="middle"
                >
                  {bar.change >= 0 ? "+" : ""}
                  {fmtNumber(bar.change)}%
                </text>
              </g>
            )}
            <g fontSize={13 * factor} fill="var(--foreground)" textAnchor="middle">
              {bar.lines.map((line, j) => (
                <text key={j} x={cx} y={(266 + j * 18) * factor}>
                  {line}
                </text>
              ))}
            </g>
          </g>
        );
      })}
    </svg>
  );
}
