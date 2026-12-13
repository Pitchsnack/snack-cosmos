import { createFileRoute } from "@tanstack/react-router";
import { TeamPage } from "@/components/team/team-page";

export const Route = createFileRoute("/_authenticated/marketplace/my-company/team")({
  head: () => ({
    meta: [
      { title: "Team — PitchSnack Control" },
      {
        name: "description",
        content:
          "Manage PitchSnack team work contacts and assign a lead to each Control-managed client.",
      },
      { property: "og:title", content: "Team — PitchSnack Control" },
      {
        property: "og:description",
        content:
          "Manage PitchSnack team work contacts and assign a lead to each Control-managed client.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeamPage,
});
