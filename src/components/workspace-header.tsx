import { useIsMarketplace } from "@/hooks/use-marketplace";
import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { controlClientQueryAffected } from "@/lib/control-client-groups";
import { ClientControls } from "@/components/control/client-controls";
import { GlobalSearch } from "@/components/global-search";
import { NotificationCenter } from "@/components/notification-center";
import { WorkspaceSwitcher } from "@/components/workspace-switcher";
import { useSessionContext } from "@/hooks/use-session-context";

import { ViewAsSwitcher } from "@/components/view-switcher/view-as-switcher";
import { RouteBreadcrumbs } from "@/components/route-breadcrumbs";
import { TakeTourButton } from "@/components/welcome-tour/welcome-tour";
import { ViewModeBadge } from "@/components/view-switcher/view-mode-badge";

export function WorkspaceHeader() {
  const { data } = useSessionContext();
  const marketplace = useIsMarketplace();
  const isControl = (data?.roles ?? []).includes("CONTROL");
  const qc = useQueryClient();
  useEffect(() => {
    if (!isControl || !marketplace) return;
    const refresh = () => {
      void qc.invalidateQueries({ predicate: (q) => controlClientQueryAffected(q.queryKey) });
    };
    window.addEventListener("sp2:workspace-changed", refresh);
    return () => window.removeEventListener("sp2:workspace-changed", refresh);
  }, [qc, isControl, marketplace]);

  return (
    <header
      data-keep-sidebar
      className={`sticky top-0 z-20 -mx-8 -mt-10 flex ${isControl && marketplace ? "min-h-14 flex-wrap" : "h-14"} items-center justify-between gap-3 border-b border-border bg-background/95 px-8 backdrop-blur ${isControl ? "mb-8" : "mb-4"} supports-[backdrop-filter]:bg-background/70`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3 pr-6">
        {!(isControl && marketplace) && <RouteBreadcrumbs placement="bar" className="min-w-0" />}
        {isControl && marketplace && (
          <>
            <WorkspaceSwitcher />
            <ClientControls />
          </>
        )}
      </div>
      <div id="pipeline-review-host" />
      <div className="flex shrink-0 items-center gap-2">
        <ViewModeBadge />
        <ViewAsSwitcher />
        <GlobalSearch />
        <TakeTourButton />
        <NotificationCenter />
      </div>
    </header>
  );
}
