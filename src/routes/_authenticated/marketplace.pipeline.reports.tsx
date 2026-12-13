import { createFileRoute, redirect } from "@tanstack/react-router";
import { pipelineDealSearch } from "@/lib/pipeline-pagination";

export const Route = createFileRoute("/_authenticated/marketplace/pipeline/reports")({
  validateSearch: pipelineDealSearch,
  head: () => ({
    meta: [
      { title: "Reports moved — PitchSnack Pipeline" },
      { name: "description", content: "Find deal reports and report comparisons in PitchSnack All deals." },
      { property: "og:title", content: "Reports moved — PitchSnack Pipeline" },
      { property: "og:description", content: "Find deal reports and report comparisons in PitchSnack All deals." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/marketplace/pipeline/all-deals", search, replace: true });
  },
});
