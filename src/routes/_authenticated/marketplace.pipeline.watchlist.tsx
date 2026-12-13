import { createFileRoute } from "@tanstack/react-router";
import { PipelineWorkspacePage } from "@/components/pipeline/workspace-page";
import { pipelineDealSearch } from "@/lib/pipeline-pagination";
export const Route = createFileRoute("/_authenticated/marketplace/pipeline/watchlist")({
  validateSearch: pipelineDealSearch,
  head: () => ({
    meta: [
      { title: "Deal watchlist — PitchSnack Pipeline" },
      {
        name: "description",
        content: "Deal watchlist for your PitchSnack deals, from NDA to payment.",
      },
      { property: "og:title", content: "Deal watchlist — PitchSnack Pipeline" },
      {
        property: "og:description",
        content: "Deal watchlist for your PitchSnack deals, from NDA to payment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});
function Page() {
  const { deal, open, page, q, stage, sort, view } = Route.useSearch();
  return (
    <PipelineWorkspacePage
      page="watchlist"
      deal={deal}
      openId={open}
      pageNumber={page}
      query={q}
      stage={stage}
      sortChoice={sort}
      viewChoice={view}
    />
  );
}
