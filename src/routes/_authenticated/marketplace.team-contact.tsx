import { createFileRoute } from "@tanstack/react-router";
import { TeamContactPage } from "@/components/team/team-contact-page";

export const Route = createFileRoute("/_authenticated/marketplace/team-contact")({
  head: () => ({
    meta: [
      { title: "Team contact — PitchSnack" },
      {
        name: "description",
        content:
          "Contact the PitchSnack team about your account, company or investor profile, or a deal.",
      },
      { property: "og:title", content: "Team contact — PitchSnack" },
      {
        property: "og:description",
        content:
          "Contact the PitchSnack team about your account, company or investor profile, or a deal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TeamContactPage,
});
