import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/my-reports")({
  component: MyReportsLayout,
});

function MyReportsLayout() {
  return <Outlet />;
}
