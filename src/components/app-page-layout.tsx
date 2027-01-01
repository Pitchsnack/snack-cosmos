import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Keep the page at one reconciliation path when the navigation changes shape. */
export function AppPageLayout({
  mobile,
  header,
  tour,
  navigation,
  loading,
  workspace,
  breadcrumbs,
  children,
  sidebarWidth,
}: {
  mobile: boolean;
  header: ReactNode;
  tour: ReactNode;
  navigation: ReactNode;
  loading: ReactNode;
  workspace: ReactNode;
  breadcrumbs: ReactNode;
  children: ReactNode;
  sidebarWidth: string;
}) {
  return (
    <div
      className={
        mobile
          ? "flex min-h-screen w-full flex-col bg-background"
          : "flex h-screen w-full flex-col overflow-hidden"
      }
    >
      {header}
      {tour}
      <div
        className={
          mobile
            ? "flex flex-1 flex-col"
            : "grid min-h-0 w-full flex-1 overflow-hidden bg-background transition-[grid-template-columns] duration-300 motion-reduce:transition-none"
        }
        style={
          mobile
            ? undefined
            : ({
                gridTemplateColumns: "var(--sidebar-width) 1fr",
                "--sidebar-width": sidebarWidth,
              } as CSSProperties)
        }
      >
        {navigation}
        <main
          className={
            mobile
              ? "flex-1 overflow-y-auto p-4"
              : "h-full min-w-0 overflow-y-auto overflow-x-hidden"
          }
        >
          {!mobile ? loading : null}
          <div hidden={!mobile} id="pipeline-review-mobile-host" />
          <div className={cn(!mobile && "mx-auto max-w-7xl px-8 py-10")}>
            {workspace}
            {breadcrumbs}
            {mobile ? loading : null}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
