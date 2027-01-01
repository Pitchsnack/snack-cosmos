import { ClientPageLoading } from "./control/client-page-loading";
import { AppPageLayout } from "./app-page-layout";
import { useState, useEffect, useRef } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { KeyRound,
  Building2,
  ScrollText,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Users as UsersIcon,
  ShieldCheck,
  Shield,
  LayoutDashboard,
  Rocket,
  Briefcase,
  MessagesSquare,
  Mail,
  FileText,
  BarChart3,
  ChartLine,
  Settings,
  Sparkles,
  Share2,
  Bell,
  Globe,
  Inbox,
  Network,
  Contact as ContactIcon,
  Database,
  Layers,
  Bot,
  Tag,
  Gauge,
  Library,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { WelcomeTourHost, useTourIsOpen, useTourEligible } from "@/components/welcome-tour/welcome-tour";
import { menuHintDone, markMenuHintDone } from "@/components/marketplace/rail-tip";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";

import { UserMenu } from "@/components/user-menu";
import { WorkspaceHeader } from "@/components/workspace-header";
import { RouteBreadcrumbs } from "@/components/route-breadcrumbs";
import { useSessionContext } from "@/hooks/use-session-context";
import { useEffectivePermissions } from "@/hooks/use-effective-permissions";
import { usePreferences } from "@/hooks/use-preferences";
import type { Permission } from "@/lib/permissions";
import { AdminMessagesBadge, AdminSubCount, useAdminApprovalCounts } from "@/components/menu-count-badge";
import { WorkspaceSubmenu } from "@/components/marketplace/workspace-submenu";
import { Receipt, Megaphone } from "lucide-react";
import logoWhite from "@/assets/pitchsnack-white.png";
import logoBlack from "@/assets/pitchsnack-black.png";
import { useIsMarketplace, usePersona, rememberAdminPath } from "@/hooks/use-marketplace";
import { GlobalBar, PersonaCard, MarketplaceEmptyMenu } from "@/components/marketplace/marketplace-frame";
import { SidebarShare } from '@/components/marketplace/sidebar-share';
import { GlobalRouteLoading } from "@/components/ui/global-loading";
import { useTranslation } from "@/i18n/language";
import {REPORT_PRICE_LAUNCH} from '@/lib/report-pricing';

type NavPath =
  | "/tenants"
  | "/dashboard"
  | "/email-alerts"
  | "/startups"
  | "/my-startups"
  | "/investors"
  | "/advisors"
  | "/deals"
  | "/shared-deals"
  | "/audit"
  | "/users"
  | "/admin/plans"
  | "/admin/plans/reports"
  | "/admin/access-codes"
  | "/admin/advertisement"
  | "/access-management"
  | "/peer-comparables"
  | "/security"
  | "/notifications"
  | "/preferences"
  | "/global-startups"
  | "/global-startups/browse"
  | "/connections"
  | "/intake-queue"
  | "/my-page"
  | "/startup-activity"
  | "/contacts"
  | "/entity-control"
  | "/industry-map"
  | "/ai-agents"
  | "/approvals"
  | "/admin/paid-reports"
  | "/admin/messages";
// Analytics has its own live Admin page.


type NavItem = {
  label: string;
  icon: typeof Building2;
  path: NavPath | "/admin/analytics";
  exact: boolean;
  perm?: Permission;
  controlOnly?: boolean;
  // PRD 3 framework placeholders — modules not yet built
  disabled?: boolean;
};

// Startup-user menu order (PRD 3 sidebar §19). Items are reordered for users
// whose effective role set includes STARTUP_USER.
const STARTUP_MENU_ORDER = [
  "Dashboard",
  "Startup Activity",
  "Startups Directory",
  "Industry Map",
  "My Connections",
  "Contacts",
  "Communications",
  "Documents",
  "Notifications",
  "Preferences",
];


// CONTROL sidebar (navigation UX only — no route/permission changes).
// Insights, Approvals, Network and Directory open sub-menus via the shared
// Pipeline WorkspaceSubmenu; Coming soon folds at the end.
const CONTROL_SUBMENUS: { id: string; label: string; icon: typeof Building2; items: string[] }[] = [
  { id: "insights", label: "Insights", icon: Gauge, items: ["Dashboard", "Analytics"] },
  { id: "approvals", label: "Approvals", icon: ShieldCheck, items: ["Report approval", "User approval", "Advertisement", "Access codes"] },
  { id: "network", label: "Network", icon: Network, items: ["My Connections", "Contacts"] },
  {
    id: "directory",
    label: "Directory",
    icon: Library,
    items: [
      "Control Data Intelligence",
      "Global Startups",
      "Browse Global Catalogue",
      "Startups Directory",
      "Investors Directory",
      "Advisors Directory",
    ],
  },
];
const CONTROL_SECTIONS: { title: string; labels: string[] }[] = [
  { title: "Data", labels: ["Peer Comparables"] },
  { title: "Communications", labels: ["Messages", "Email alerts", "Notifications"] },
  { title: "Administration", labels: ["Tenants", "Users", "Plans", "Access Management", "Audit Logs", "Security"] },
];
const COMING_SOON_LABELS = [
  "Deals",
  "Shared Deals",
  "AI Agents",
  "Industry Map",
  "Documents",
  "Default Intake Queue",
  "Startup Activity",
  "Preferences",
];

// Role-aware nav per PRD 3 §17. Items without dedicated routes are
// rendered as disabled placeholders so each role's framework is visible.
const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, path: "/dashboard", exact: false },
  { label: "Tenants", icon: Building2, path: "/tenants", exact: true, perm: "tenants.read" },
  { label: "Startups Directory", icon: Rocket, path: "/startups", exact: false, perm: "startups.read" },
  { label: "User approval", icon: ShieldCheck, path: "/approvals", exact: false, controlOnly: true },
  { label: "Report approval", icon: Receipt, path: "/admin/paid-reports", exact: false, controlOnly: true },
  { label: "Advertisement", icon: Megaphone, path: "/admin/advertisement", exact: false, controlOnly: true },
  { label: "Messages", icon: MessagesSquare, path: "/admin/messages", exact: false, controlOnly: true },
  { label: "Industry Map", icon: Network, path: "/industry-map", exact: false, perm: "startups.read" },


  {
    label: "AI Agents",
    icon: Bot,
    path: "/ai-agents",
    exact: false,
    perm: "global_startups.write",
  },
  {
    label: "Control Data Intelligence",
    icon: Database,
    path: "/entity-control",
    exact: false,
    perm: "global_startups.write",
  },
  {
    label: "Global Startups",
    icon: Globe,
    path: "/global-startups",
    exact: false,
    perm: "global_startups.write",
  },
  {
    label: "Browse Global Catalogue",
    icon: Globe,
    path: "/global-startups/browse",
    exact: false,
    perm: "global_startups.import",
  },
  { label: "Investors Directory", icon: Briefcase, path: "/investors", exact: false, perm: "investors.read" },
  { label: "Advisors Directory", icon: Briefcase, path: "/advisors", exact: false, perm: "investors.read" },
  { label: "My Connections", icon: Network, path: "/connections", exact: false },
  { label: "Contacts", icon: ContactIcon, path: "/contacts", exact: false },
  { label: "Deals", icon: Sparkles, path: "/deals", exact: false, perm: "deals.read" },

  {
    label: "Shared Deals",
    icon: Share2,
    path: "/shared-deals",
    exact: false,
    perm: "deals.share.read",
  },
  {
    label: "Default Intake Queue",
    icon: Inbox,
    path: "/intake-queue",
    exact: false,
    perm: "default_intake.read",
  },
  {
    label: "Email alerts",
    icon: Mail,
    path: "/email-alerts",
    exact: false,
    controlOnly: true,
  },
  { label: "Documents", icon: FileText, path: "/dashboard", exact: false, disabled: true },
  {
    label: "Analytics",
    icon: ChartLine,
    path: "/admin/analytics",
    exact: false,
    controlOnly: true,
  },
  { label: "Users", icon: UsersIcon, path: "/users", exact: false, perm: "users.read" },
  { label: "Plans", icon: Tag, path: "/admin/plans", exact: false, controlOnly: true, perm: "users.assign_role" },
  { label: "Reports", icon: FileText, path: "/admin/plans/reports", exact: true, controlOnly: true, perm: "users.assign_role" },
  { label: "Access codes", icon: KeyRound, path: "/admin/access-codes", exact: false, controlOnly: true, perm: "users.assign_role" },
  {
    label: "Access Management",
    icon: ShieldCheck,
    path: "/access-management",
    exact: false,
    controlOnly: true,
  },
  {
    label: "Peer Comparables",
    icon: Layers,
    path: "/peer-comparables",
    exact: false,
    controlOnly: true,
  },
  { label: "Notifications", icon: Bell, path: "/notifications", exact: false },
  { label: "Audit Logs", icon: ScrollText, path: "/audit", exact: false, perm: "audit.read" },
  { label: "Security", icon: Shield, path: "/security", exact: false, perm: "security.read" },
  { label: "Startup Activity", icon: BarChart3, path: "/startup-activity", exact: false },
  { label: "Preferences", icon: Settings, path: "/preferences", exact: false },
];

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const mql = window.matchMedia(query);
    const update = () => setMatches(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, [query]);
  return matches;
}

function SidebarBody({
  collapsed,
  onToggle,
  isMobile = false,
  onNavigate,
}: {
  collapsed: boolean;
  onToggle: () => void;
  isMobile?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isMarket = useIsMarketplace();
  const { persona } = usePersona();
  const showLabels = !collapsed || isMobile;
  const { has, isControl, isResolved, roles } = useEffectivePermissions();
  const { t } = useTranslation();
  const { data: sessionData } = useSessionContext();

  // While permissions are unresolved AND we have no cached session data,
  // render every NAV_ITEM as a non-clickable skeleton so the sidebar keeps
  // its full height/order instead of collapsing to ungated items.
  const showSkeleton = !isResolved && !sessionData;

  const isStartupUser = roles.includes("STARTUP_USER");
  const useControlGroups = isControl && !showSkeleton && !isStartupUser;
  // Coming soon folds again whenever another Admin page opens.
  const [soonOpen, setSoonOpen] = useState(false);
  useEffect(() => { setSoonOpen(false); }, [pathname]);
  const { user: approvalUserCount, reports: approvalReportCount, ads: approvalAdsCount, total: approvalTotal } =
    useAdminApprovalCounts(useControlGroups);


  const visibleItems = (() => {
    const filtered = showSkeleton
      ? NAV_ITEMS
      : NAV_ITEMS.filter((item) => {
          if (item.path === "/admin/analytics") return isControl && sessionData?.user?.accountRole === "admin";
          if (item.controlOnly) return isControl;
          if (!item.perm) return true;
          return has(item.perm);
        });

    if (!isStartupUser || showSkeleton) return filtered;

    const orderIndex = new Map(STARTUP_MENU_ORDER.map((label, i) => [label, i]));
    return [...filtered].sort((a, b) => {
      const aIdx = orderIndex.get(a.label);
      const bIdx = orderIndex.get(b.label);
      if (aIdx === undefined && bIdx === undefined) return 0;
      if (aIdx === undefined) return 1;
      if (bIdx === undefined) return -1;
      return aIdx - bIdx;
    });
  })();

  return (
    <div data-mkt-view={isMarket ? persona : undefined} className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {isMarket && <PersonaCard collapsed={!showLabels} />}

      <nav className={cn("min-h-0 flex-1 overflow-y-auto px-2", isMarket && !showLabels ? "pb-4" : "py-4")}>
        {(() => {
          const renderItem = (item: NavItem, idx: number, hideSoonBadge = false) => {
            const isActive =
              !item.disabled &&
              !showSkeleton &&
              (item.exact ? pathname === item.path : pathname.startsWith(item.path));
            const renderAsStatic = item.disabled || showSkeleton;
            const baseClass = cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
              isActive
                ? "bg-sidebar-accent text-sidebar-primary font-medium"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground",
              !showLabels && "justify-center px-2",
              item.disabled &&
                "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-sidebar-foreground/70",
              showSkeleton &&
                "cursor-default opacity-50 hover:bg-transparent hover:text-sidebar-foreground/70",
            );

            if (renderAsStatic) {
              return (
                <div
                  key={`${item.label}-${idx}`}
                  title={
                    !showLabels
                      ? item.disabled
                        ? `${t(item.label)} (${t("Coming Soon").toLowerCase()})`
                        : t(item.label)
                      : item.disabled
                        ? "Coming soon"
                        : undefined
                  }
                  aria-hidden={showSkeleton ? "true" : undefined}
                  className={baseClass}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {showLabels && (
                    <span className="flex flex-1 items-center justify-between">
                      {t(item.label)}
                      {item.disabled && !hideSoonBadge && (
                        <span className="text-[9px] uppercase tracking-wider text-sidebar-foreground/40">
                          {t("Soon")}
                        </span>
                      )}
                    </span>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={`${item.label}-${idx}`}
                to={item.path}
                onClick={onNavigate}
                title={!showLabels ? t(item.label) : undefined}
                className={baseClass}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {showLabels && <span className="whitespace-pre">{t(item.label)}{item.label === "Investors Directory" ? "\n" : ""}</span>}
                {showLabels && item.path === "/admin/messages" && <AdminMessagesBadge />}
              </Link>
            );
          };

          if (isMarket) {
            return <MarketplaceEmptyMenu collapsed={!showLabels} />;
          }

          if (!useControlGroups) {
            return <div className="space-y-1">{visibleItems.map((it, i) => renderItem(it, i))}</div>;
          }

          const byLabel = new Map(visibleItems.map((it) => [it.label, it]));
          const take = (labels: string[]) =>
            labels.map((l) => byLabel.get(l)).filter((x): x is NavItem => !!x);
          const isCurrent = (item: NavItem) => {
            if (item.path === "/global-startups")
              return (
                pathname === "/global-startups" ||
                (pathname.startsWith("/global-startups/") && !pathname.startsWith("/global-startups/browse"))
              );
            return item.exact
              ? pathname === item.path
              : pathname === item.path || pathname.startsWith(`${item.path}/`);
          };
          const headingClass =
            "px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/40";
          const sections = CONTROL_SECTIONS.map((s) => ({ title: s.title, items: take(s.labels) })).filter(
            (s) => s.items.length > 0,
          );
          const soonItems = take(COMING_SOON_LABELS);
          const placed = new Set([
            'Reports',
            ...CONTROL_SUBMENUS.flatMap((s) => s.items),
            ...CONTROL_SECTIONS.flatMap((s) => s.labels),
            ...COMING_SOON_LABELS,
          ]);
          const leftovers = visibleItems.filter((it) => !placed.has(it.label));
          const approvalTotalBadge =
            approvalTotal > 0 ? <AdminSubCount count={approvalTotal} /> : undefined;
          const approvalRailBadge =
            approvalTotal > 0 ? (
              <span
                data-mkt-badge
                data-rail
                className="absolute -right-0.5 top-0 grid h-3.5 min-w-3.5 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold leading-none text-accent-foreground"
              >
                {approvalTotal > 9 ? "9+" : approvalTotal}
              </span>
            ) : undefined;

          return (
            <div className="space-y-5">
              <div className="space-y-1">
                {showLabels && <div className={headingClass}>{t("User Workflow")}</div>}
                {CONTROL_SUBMENUS.map((sub) => {
                  const items = take(sub.items);
                  if (items.length === 0) return null;
                  const active = items.some(isCurrent);
                  return (
                    <WorkspaceSubmenu
                      key={sub.id}
                      id={`admin-${sub.id}`}
                      toggleOnly
                      label={t(sub.label)}
                      heading={t(sub.label)}
                      groupLabel={`${sub.label} pages`}
                      icon={sub.icon}
                      destination={items[0].path}
                      active={active}
                      collapsed={!showLabels}
                      badge={sub.id === "approvals" ? approvalTotalBadge : undefined}
                      railBadge={sub.id === "approvals" ? approvalRailBadge : undefined}
                      items={items.map((it) => ({
                        to: it.path,
                        label: t(it.label),
                        current: isCurrent(it),
                        suffix:
                          it.label === "Report approval" ? (
                            <AdminSubCount count={approvalReportCount} />
                          ) : it.label === "User approval" ? (
                            <AdminSubCount count={approvalUserCount} />
                          ) : it.label === "Advertisement" ? (
                            <span className="ml-auto inline-flex items-center gap-1"><span className="hub-new">NEW</span><AdminSubCount count={approvalAdsCount} /></span>
                          ) : undefined,
                      }))}
                    />
                  );
                })}
              </div>
              {sections.map((group) => (
                <div key={group.title} className="space-y-1">
                  {showLabels && <div className={headingClass}>{t(group.title)}</div>}
                  {group.items.map((it, i) => it.label==='Plans'?<WorkspaceSubmenu key="admin-plans" id="admin-plans" toggleOnly label={t('Plans')} heading={t('Plans')} groupLabel="Plans pages" icon={Tag} destination="/admin/plans" active={pathname.startsWith('/admin/plans')} collapsed={!showLabels} items={[{to:'/admin/plans',label:t('Subscription plans'),current:pathname==='/admin/plans'},{to:'/admin/plans/reports',label:t('Reports'),current:pathname==='/admin/plans/reports',suffix:Date.now()-Date.parse(REPORT_PRICE_LAUNCH)<30*86400000?<span className="hub-new">{t('NEW')}</span>:undefined}]}/>:renderItem(it, i))}
                </div>
              ))}
              {leftovers.length > 0 && (
                <div className="space-y-1">{leftovers.map((it, i) => renderItem(it, i))}</div>
              )}
              {showLabels && soonItems.length > 0 && (
                <div className="space-y-1">
                  <button
                    type="button"
                    aria-expanded={soonOpen}
                    aria-controls="admin-coming-soon"
                    onClick={() => setSoonOpen((o) => !o)}
                    className={cn(
                      headingClass,
                      "flex w-full cursor-pointer items-center justify-between rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    )}
                  >
                    {t("Coming Soon")}
                    <ChevronRight
                      className={cn("h-3.5 w-3.5 transition-transform", soonOpen && "rotate-90")}
                    />
                  </button>
                  {soonOpen && (
                    <div id="admin-coming-soon" className="space-y-1">
                      {soonItems.map((item, idx) => (
                        <div
                          key={`${item.label}-${idx}`}
                          className="flex cursor-default items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-sidebar-foreground/70 opacity-50"
                        >
                          <item.icon className="h-4 w-4 shrink-0" />
                          <span className="flex flex-1 items-center justify-between">
                            {t(item.label)}
                            <span className="text-[9px] uppercase tracking-wider text-sidebar-foreground/40">
                              {t("Soon")}
                            </span>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}
      </nav>
      {isMarket && showLabels && <SidebarShare />}


      {!isMarket && (
        <div className="border-t border-sidebar-border p-2">
          <UserMenu collapsed={!showLabels} />
        </div>
      )}
    </div>
  );
}

type SidebarIntent = "auto" | "open" | "closed";
const INTENT_KEY = "sp2.sidebarIntent";

export function AppSidebar({ children }: { children: React.ReactNode }) {
  const isMobile = useMediaQuery("(max-width: 960px)");
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const isMarket = useIsMarketplace();
  const { persona } = usePersona();
  const isAdminRoute =
    pathname.startsWith("/access-management") ||
    pathname.startsWith("/audit") ||
    pathname.startsWith("/security");

  const [intent, setIntent] = useState<SidebarIntent>("auto");
  const [autoCollapsed, setAutoCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // The welcome tour opens the menu (drawer or folded rail) while it runs, without saving that choice.
  const [tourMenu, setTourMenu] = useState<null | { open: boolean }>(null);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ active: boolean; open: boolean }>).detail;
      setTourMenu(d.active ? { open: d.open } : null);
      if (window.matchMedia("(max-width: 960px)").matches) setMobileOpen(d.active && d.open);
    };
    window.addEventListener("ps-tour-menu", on);
    return () => window.removeEventListener("ps-tour-menu", on);
  }, []);
  const { data: prefs, update: updatePrefs } = usePreferences();

  const sidebarRef = useRef<HTMLElement | null>(null);
  const lastToggleRef = useRef(0);
  const intentRef = useRef<SidebarIntent>(intent);
  useEffect(() => {
    intentRef.current = intent;
  }, [intent]);

  // Restore intent: server preference (sidebarCollapsed) maps to pinned states; localStorage fallback.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const stored = localStorage.getItem(INTENT_KEY) as SidebarIntent | null;
      if (stored === "open" || stored === "closed" || stored === "auto") {
        setIntent(stored);
        return;
      }
    } catch {
      /* noop */
    }
    if (prefs) setIntent(prefs.sidebarCollapsed ? "closed" : "auto");
  }, [prefs]);

  const persistIntent = (next: SidebarIntent) => {
    setIntent(next);
    lastToggleRef.current = Date.now();
    try {
      localStorage.setItem(INTENT_KEY, next);
    } catch {
      /* noop */
    }
    if (next !== "auto") {
      void updatePrefs({ sidebarCollapsed: next === "closed" }).catch(() => {});
    }
  };

  useEffect(()=>{const close=()=>setMobileOpen(false);window.addEventListener("ps-pipeline-navigate",close);return()=>window.removeEventListener("ps-pipeline-navigate",close);},[]);
  const collapsedByIntent = intent === "open" ? false : intent === "closed" ? true : autoCollapsed;
  const effectiveCollapsed = !isMobile && !isAdminRoute && !tourMenu ? collapsedByIntent : false;

  const tourOpen = useTourIsOpen();
  const marketRole = useTourEligible();
  const [hintDone, setHintDone] = useState(true);
  useEffect(() => { setHintDone(menuHintDone()); }, []);
  const showHint = !isMobile && !isAdminRoute && !!marketRole && effectiveCollapsed && !tourOpen && !tourMenu && !hintDone;
  const closeHint = () => { markMenuHintDone(); setHintDone(true); };
  const toggle = () => { if (showHint) closeHint(); persistIntent(effectiveCollapsed ? "open" : "closed"); };

  // Re-expand on route change for 'auto' users; close mobile drawer.
  useEffect(() => {
    setAutoCollapsed(false);
    setMobileOpen(false);
    if (!isMarket) {
      rememberAdminPath(pathname);
    }
  }, [isMarket, pathname]);

  // Single capture-phase click listener for auto-collapse.
  useEffect(() => {
    if (isMobile || isAdminRoute) return;
    const onClickCapture = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("[data-app-sidebar]")) return;
      if (target.closest('[role="dialog"], [role="alertdialog"]')) return;
      if (target.closest("[data-keep-sidebar]")) return;
      if (window.getSelection()?.toString()) return;
      if (intentRef.current !== "auto") return;
      const sidebarEl = sidebarRef.current;
      if (sidebarEl && document.activeElement && sidebarEl.contains(document.activeElement)) return;
      const now = Date.now();
      if (now - lastToggleRef.current < 250) return;
      lastToggleRef.current = now;
      setAutoCollapsed(true);
    };
    document.addEventListener("click", onClickCapture, true);
    return () => document.removeEventListener("click", onClickCapture, true);
  }, [isMobile, isAdminRoute]);

  return (
    <AppPageLayout
      mobile={isMobile}
      sidebarWidth={effectiveCollapsed ? "4rem" : "16rem"}
      header={
        isMobile ? (
          <GlobalBar showMenu onMenu={() => setMobileOpen(true)} />
        ) : (
          <GlobalBar
            showMenu={false}
            onLogo={toggle}
            collapsed={effectiveCollapsed}
            hint={showHint}
            onHintClose={closeHint}
          />
        )
      }
      tour={<WelcomeTourHost />}
      navigation={
        isMobile ? (
          <Sheet
            open={mobileOpen}
            modal={!tourMenu}
            onOpenChange={(o) => {
              if (!tourMenu) setMobileOpen(o);
            }}
          >
            <SheetContent
              side="left"
              data-tour-drawer={tourMenu ? "" : undefined}
              data-mkt-view={isMarket ? persona : undefined}
              className={cn(
                "w-72 border-r border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&>button]:hidden",
                tourMenu && "!animate-none !duration-0",
              )}
            >
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="flex h-full flex-col">
                <div className="flex h-14 shrink-0 items-center justify-between border-b border-sidebar-border px-4">
                  <img
                    src={logoWhite}
                    alt="PitchSnack"
                    className={cn("h-8 w-auto", isMarket && "hidden dark:block")}
                  />
                  {isMarket && (
                    <img src={logoBlack} alt="PitchSnack" className="h-8 w-auto dark:hidden" />
                  )}
                  <button
                    type="button"
                    aria-label="Close menu"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-md p-1.5 text-sidebar-foreground transition-colors hover:bg-sidebar-accent"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="min-h-0 flex-1">
                  <SidebarBody
                    collapsed={false}
                    onToggle={() => setMobileOpen(false)}
                    isMobile
                    onNavigate={() => setMobileOpen(false)}
                  />
                </div>
              </div>
            </SheetContent>
          </Sheet>
        ) : (
          <aside
            ref={sidebarRef}
            id="app-sidebar-nav"
            data-app-sidebar
            data-mkt-view={isMarket ? persona : undefined}
            aria-label="Primary"
            className={cn(
              "h-full overflow-hidden border-r border-sidebar-border bg-sidebar shadow-lg",
              "transition-[width] duration-300 motion-reduce:transition-none",
              effectiveCollapsed ? "w-16" : "w-64",
            )}
          >
            <SidebarBody collapsed={effectiveCollapsed} onToggle={toggle} />
          </aside>
        )
      }
      loading={<GlobalRouteLoading />}
      workspace={isMobile ? null : <WorkspaceHeader />}
      breadcrumbs={
        <RouteBreadcrumbs
          placement={isMobile ? undefined : "row"}
          className={
            isMobile
              ? "mb-3"
              : "sticky top-14 z-10 -mx-8 mb-4 border-b border-border/60 bg-background/95 px-8 py-2 backdrop-blur supports-[backdrop-filter]:bg-background/70"
          }
        />
      }
    >
      <ClientPageLoading>{children}</ClientPageLoading>
    </AppPageLayout>
  );
}
