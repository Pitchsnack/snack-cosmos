import "@/styles/browse-pagination.css";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  PIPELINE_PAGE_SIZES,
  pipelinePageNumbers,
  type PipelinePageSize,
} from "@/lib/pipeline-pagination";

type Count = { from: number; to: number; total: number };
export function BrowseCount({
  from,
  to,
  total,
  th,
  noun,
  suffix,
}: Count & { th: boolean; noun?: string; suffix?: ReactNode }) {
  return (
    <p className="pipeline-deal-count">
      {th ? "แสดง " : "Showing "}
      <b>{from}</b>–<b>{to}</b>
      {th ? " จาก " : " of "}
      <b>{total}</b> {noun ?? (th ? "ดีล" : "deals")}
      {suffix}
    </p>
  );
}

export function BrowseMatchCount({
  from,
  to,
  total,
  query,
  th,
  clearLabel,
  onClear,
}: Count & { query: string; th: boolean; clearLabel: string; onClear: () => void }) {
  return (
    <p className="pipeline-deal-count">
      {th ? "แสดง " : "Showing "}
      <b>{from}</b>–<b>{to}</b>
      {th ? " จาก " : " of "}
      <b>{total}</b> {th ? "รายการที่ตรงกับ" : "that match"} “{query}” ·{" "}
      <button
        type="button"
        onClick={onClear}
        className="font-semibold text-[#2563EB] hover:underline"
      >
        {clearLabel}
      </button>
    </p>
  );
}

export function BrowsePagination({
  from,
  to,
  total,
  page,
  pages,
  size,
  onPage,
  onSize,
  th,
  noun,
  compact = false,
  hideSize = false,
}: Count & {
  noun?: string;
  compact?: boolean;
  hideSize?: boolean;
  page: number;
  pages: number;
  size: PipelinePageSize | 10;
  th: boolean;
  onPage: (page: number) => void;
  onSize: (size: PipelinePageSize) => void;
}) {
  return (
    <nav
      className={
        compact ? "pipeline-deal-pagination browse-pagination-compact" : "pipeline-deal-pagination"
      }
      aria-label={th ? "หน้า" : "Pages"}
    >
      {!compact && (
        <BrowseCount from={from} to={to} total={total} th={th} {...(noun ? { noun } : {})} />
      )}
      {compact ? (
        <div className="pipeline-page-buttons">
          {pages > 1 && (
            <Button
              variant="outline"
              aria-label={th ? "หน้าก่อนหน้า" : "Previous page"}
              disabled={page === 1}
              onClick={() => onPage(page - 1)}
            >
              ‹
            </Button>
          )}
          <b>{th ? `หน้า ${page} จาก ${pages}` : `Page ${page} of ${pages}`}</b>
          {pages > 1 && (
            <Button
              variant="outline"
              aria-label={th ? "หน้าถัดไป" : "Next page"}
              disabled={page === pages}
              onClick={() => onPage(page + 1)}
            >
              ›
            </Button>
          )}
        </div>
      ) : (
        pages > 1 && (
          <div className="pipeline-page-buttons">
            <Button variant="outline" disabled={page === 1} onClick={() => onPage(page - 1)}>
              {th ? "‹ ก่อนหน้า" : "‹ Previous"}
            </Button>
            {pipelinePageNumbers(page, pages).map((n, i) =>
              n === "ellipsis" ? (
                <span key={`gap-${i}`} aria-hidden="true">
                  …
                </span>
              ) : (
                <Button
                  key={n}
                  variant="outline"
                  aria-label={th ? `หน้า ${n}` : `Page ${n}`}
                  aria-current={n === page ? "page" : undefined}
                  onClick={() => onPage(n)}
                >
                  {n}
                </Button>
              ),
            )}
            <Button variant="outline" disabled={page === pages} onClick={() => onPage(page + 1)}>
              {th ? "ถัดไป ›" : "Next ›"}
            </Button>
          </div>
        )
      )}
      {!hideSize && (
        <label className="pipeline-per-page">
          {th ? "ต่อหน้า" : "Per page"}
          <select
            value={size}
            onChange={(e) => {
              const next = Number(e.target.value);
              if (next === 12 || next === 24 || next === 48) onSize(next);
            }}
          >
            {PIPELINE_PAGE_SIZES.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      )}
    </nav>
  );
}
