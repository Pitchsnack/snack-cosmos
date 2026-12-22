import type { PipelineRow } from './pipeline.functions';
import type { PipelineListPage } from './pipeline-pages';

export const PIPELINE_REVIEW_REFRESH = {
  refetchInterval: 60_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: 'always' as const,
};

/** Grouped by client, no card opens by itself: only a linked deal starts open. */
export function initialPipelineOpen(page: PipelineListPage, rows: PipelineRow[], deal?: string, grouped = false): string[] {
  if (page === 'history') return rows.map(p => p.id);
  if (deal) return [deal];
  if (grouped) return [];
  return ['all-deals', 'watchlist'].includes(page) && rows[0] ? [rows[0].id] : [];
}

export type PipelineReportSummary = { count: number; fresh: boolean; waitingCount: number };