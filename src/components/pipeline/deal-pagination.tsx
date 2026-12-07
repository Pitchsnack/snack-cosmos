import { Button } from "@/components/ui/button";
import {
  PIPELINE_PAGE_SIZES,
  pipelinePageNumbers,
  type PipelinePageSize,
} from "@/lib/pipeline-pagination";

type Count = { from: number; to: number; total: number };
export function DealCount({ from, to, total, th }: Count & { th: boolean }) {
  return (
    <p className="pipeline-deal-count">
      {th ? "แสดง " : "Showing "}
      <b>{from}</b>–<b>{to}</b>
      {th ? " จาก " : " of "}
      <b>{total}</b>
      {th ? " ดีล" : " deals"}
    </p>
  );
}

export function DealPagination({
  from,
  to,
  total,
  page,
  pages,
  size,
  onPage,
  onSize,
  th,
}: Count & {
  page: number;
  pages: number;
  size: PipelinePageSize;
  th: boolean;
  onPage: (page: number) => void;
  onSize: (size: PipelinePageSize) => void;
}) {
  return (
    <nav className="pipeline-deal-pagination" aria-label={th ? "หน้า" : "Pages"}>
      <DealCount from={from} to={to} total={total} th={th} />
      {pages > 1 && (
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
      )}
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
    </nav>
  );
}
