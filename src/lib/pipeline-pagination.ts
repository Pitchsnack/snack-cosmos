import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { z } from "zod";

export const PIPELINE_PER_PAGE_KEY = "ps-deals-per-page";
export const PIPELINE_PAGE_SIZES = [12, 24, 48] as const;
export type PipelinePageSize = (typeof PIPELINE_PAGE_SIZES)[number];
export const pipelineDealSearch = zodValidator(
  z.object({
    deal: z.string().optional(),
    open: z.string().optional(),
    page: fallback(z.number().int(), 1).default(1),
    q: z.string().optional(),
    stage: fallback(
      z.enum(["all", "nda", "neg", "loi", "support", "valuation", "legal", "payment"]),
      "all",
    ).optional(),
    sort: fallback(z.enum(["group", "step", "recent"]), "step").optional(),
    client: z.string().optional(),
    view: fallback(z.enum(["grid", "list"]), "list").optional(),
  }),
);

export function pipelinePageSize(value: unknown): PipelinePageSize {
  const n = Number(value);
  return n === 24 || n === 48 ? n : 12;
}

export function paginateDeals<T>(
  rows: readonly T[],
  requested: number,
  size: PipelinePageSize | 10,
) {
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const page = Math.max(1, Math.min(pages, Number.isFinite(requested) ? Math.trunc(requested) : 1));
  const offset = (page - 1) * size;
  return {
    rows: rows.slice(offset, offset + size),
    page,
    pages,
    total: rows.length,
    from: rows.length ? offset + 1 : 0,
    to: Math.min(offset + size, rows.length),
  };
}

export function pipelinePageNumbers(page: number, pages: number): (number | "ellipsis")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const visible = new Set([1, pages]);
  for (let n = Math.max(2, page - 2); n <= Math.min(pages - 1, page + 2); n++) visible.add(n);
  const result: (number | "ellipsis")[] = [];
  let previous = 0;
  for (const n of [...visible].sort((a, b) => a - b)) {
    if (previous && n - previous > 1) result.push("ellipsis");
    result.push(n);
    previous = n;
  }
  return result;
}

export type PipelinePageChange = "sort" | "size" | "view" | "tab" | "unstar";
export function pageAfterPipelineChange(change: PipelinePageChange, page: number) {
  return change === "unstar" ? page : 1;
}
