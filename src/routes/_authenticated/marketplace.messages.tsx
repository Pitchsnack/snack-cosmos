import { createFileRoute } from "@tanstack/react-router";
import { MessagesPage } from "@/components/messages/messages-page";

export const Route = createFileRoute("/_authenticated/marketplace/messages")({
  // The chat to open, e.g. from Pipeline › Overview; the page reads it once when it loads.
  validateSearch: (s: Record<string, unknown>): { thread?: string } =>
    typeof s["thread"] === "string" ? { thread: s["thread"] } : {},
  head: () => ({
    meta: [
      { title: "Messages — PitchSnack" },
      { name: "description", content: "Messages with buyers, sellers, advisors and the Help desk, one conversation per approved NDA." },
      { property: "og:title", content: "Messages — PitchSnack" },
      { property: "og:description", content: "Messages with buyers, sellers, advisors and the Help desk, one conversation per approved NDA." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MessagesPage,
});
