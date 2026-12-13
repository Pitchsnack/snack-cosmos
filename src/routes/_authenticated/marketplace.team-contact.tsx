import { createFileRoute, redirect } from "@tanstack/react-router";
export const Route = createFileRoute("/_authenticated/marketplace/team-contact")({
  beforeLoad: () => { throw redirect({ to: "/marketplace/my-contact", search: {tab: "pitchsnack", contact: "pitchsnack"}, replace: true }); },
});
