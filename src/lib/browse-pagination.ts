import { paginateDeals, pipelinePageSize } from "@/lib/pipeline-pagination";

export const BROWSE_PER_PAGE_KEY = "ps-browse-per-page";
export { paginateDeals as paginateBrowse, pipelinePageSize as browsePageSize };
export function browsePage(value: unknown) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.trunc(n) : 1;
}
export function browseResetKey(values: readonly unknown[]) {
  return JSON.stringify(values);
}
