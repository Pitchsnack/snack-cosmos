import { queryOptions, type QueryClient } from '@tanstack/react-query';
import { listPipeline, listDealWatchlist } from './pipeline.functions';
import { listMyInvitations, listSellerInvitations, type BuyerInvitation, type SellerInvitation } from './invitations.functions';
import { getPipelineReportSummaries } from './reports-hub.functions';
import { getMyPlanStrip } from './plan.functions';
import { applicationsToCheck } from './buy-orders.functions';
import { type PipelineListPage } from './pipeline-pages';

export function pipelineQueryOptions(as: 'seller' | 'buyer') {
  return {
    deals: queryOptions({ queryKey: ['pipeline', as], queryFn: () => listPipeline({ data: { as, media: true } }), retry: false }),
    stars: queryOptions({ queryKey: ['pipeline', 'watchlist', as], queryFn: () => listDealWatchlist(), retry: false }),
    invites: queryOptions<(BuyerInvitation | SellerInvitation)[]>({ queryKey: ['invitations', as], queryFn: () => as === 'seller' ? listSellerInvitations() : listMyInvitations(), retry: false }),
    reports: queryOptions({ queryKey: ['reports-hub', 'pipeline-summary', as], queryFn: () => getPipelineReportSummaries({ data: { as } }), retry: false }),
  };
}

export async function prefetchPipelinePage(qc: QueryClient, as: 'seller' | 'buyer', page: PipelineListPage) {
  const q = pipelineQueryOptions(as);
  const jobs = [qc.prefetchQuery(q.deals), qc.prefetchQuery(q.stars), qc.prefetchQuery(q.invites), qc.prefetchQuery(q.reports)];
  if (page === 'invitations') {
    jobs.push(qc.prefetchQuery({ queryKey: ['plan-strip'], queryFn: () => getMyPlanStrip(), staleTime: 30_000 }));
    if (as === 'buyer') jobs.push(qc.prefetchQuery({ queryKey: ['buy-order-apps', 'count'], queryFn: () => applicationsToCheck(), staleTime: 60_000 }));
  }
  await Promise.all(jobs);
}
