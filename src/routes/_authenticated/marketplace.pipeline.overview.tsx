import { createFileRoute } from "@tanstack/react-router";
import { PipelineOverviewPage } from "@/components/pipeline/overview-page";

export const Route = createFileRoute("/_authenticated/marketplace/pipeline/overview")({
  head: () => ({
    meta: [
      { title: "Overview — PitchSnack Pipeline" },
      {
        name: "description",
        content: "What is waiting on you, deal progress, interest and unread messages on one page.",
      },
      { property: "og:title", content: "Overview — PitchSnack Pipeline" },
      {
        property: "og:description",
        content: "What is waiting on you, deal progress, interest and unread messages on one page.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PipelineOverviewPage,
});
