import { createFileRoute } from "@tanstack/react-router";
import { PipelineWorkspacePage } from "@/components/pipeline/workspace-page";
import { pipelineDealSearch } from "@/lib/pipeline-pagination";
export const Route = createFileRoute("/_authenticated/marketplace/pipeline/all-deals")({
  validateSearch: pipelineDealSearch,
  head: () => ({
    meta: [
      { title: "All deals — PitchSnack Pipeline" },
      { name: "description", content: "All deals for your PitchSnack deals, from NDA to payment." },
      { property: "og:title", content: "All deals — PitchSnack Pipeline" },
      {
        property: "og:description",
        content: "All deals for your PitchSnack deals, from NDA to payment.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});
function Page() {
  const { deal, open, page, q, stage, sort, view, client } = Route.useSearch();
  return (
    <PipelineWorkspacePage
      page="all-deals"
      deal={deal}
      openId={open}
      pageNumber={page}
      query={q}
      stage={stage}
      sortChoice={sort}
      viewChoice={view}
      clientChoice={client}
    />
  );
}
