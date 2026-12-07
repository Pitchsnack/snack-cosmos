import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { onlineManager, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Bell, Loader2, LogOut, User as UserIcon } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { recordLogout } from "@/lib/auth.functions";
import { signOutFromMenu } from "@/lib/sign-out";
import { useTranslation } from "@/i18n/language";
import { useSessionContext } from "@/hooks/use-session-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ROLE_LABELS } from "@/lib/permissions";
import { useIsMarketplace, usePersona } from "@/hooks/use-marketplace";
import { RailTip, useRailCopy } from "@/components/marketplace/rail-tip";

export function UserMenu({ collapsed = false }: { collapsed?: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data } = useSessionContext();
  const onLogout = useServerFn(recordLogout);
  const [busy, setBusy] = useState(false);
  const { t } = useTranslation();

  const u = data?.user;
  const initials =
    (u?.firstName?.[0] ?? "") + (u?.lastName?.[0] ?? "") || (u?.email?.[0]?.toUpperCase() ?? "?");
  const name = [u?.firstName, u?.lastName].filter(Boolean).join(" ") || u?.email || "Signed in";
  const isMarket = useIsMarketplace();
  const { persona } = usePersona();
  const baseRole = data?.roles[0] ? ROLE_LABELS[data.roles[0]] : "—";
  const roleLabel = isMarket
    ? persona === "buyer"
      ? "Buyer"
      : persona === "advisor"
        ? "Advisor"
        : "Seller"
    : baseRole;
  const { c } = useRailCopy();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const showNotes = isMarket && persona !== "advisor";
  const notesOpen = path === "/marketplace/notifications";
  const noteTint =
    persona === "buyer"
      ? "bg-[#EEF0FF] text-[#4338CA] focus:bg-[#EEF0FF] focus:text-[#4338CA]"
      : "bg-[#FEF3DE] text-[#8A4B06] focus:bg-[#FEF3DE] focus:text-[#8A4B06]";
  const railTip = `${name} · ${isMarket ? c(roleLabel) : roleLabel}`;

  async function signOut() {
    const wasOnline = onlineManager.isOnline();
    await signOutFromMenu({
      setBusy,
      recordLogout: onLogout,
      cancelQueries: () => qc.cancelQueries(),
      pauseQueries: () => onlineManager.setOnline(false),
      resumeQueries: () => onlineManager.setOnline(wasOnline),
      signOut: () => supabase.auth.signOut(),
      clear: () => qc.clear(),
      navigate: (options) => navigate(options),
      success: () => toast.success(t("Signed out")),
      error: (error) =>
        toast.error(
          error instanceof Error ? error.message : t("Could not sign out. Please try again."),
        ),
      logAuditError: () =>
        console.warn("Could not record the logout security event; continuing sign-out."),
    });
  }

  return (
    <DropdownMenu>
      <RailTip label={railTip} disabled={!collapsed || !isMarket}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={collapsed ? railTip : undefined}
            className={`flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sidebar-foreground transition-colors hover:bg-sidebar-accent ${collapsed ? "justify-center" : ""}`}
          >
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sidebar-primary/20 text-xs font-semibold text-sidebar-primary">
              {initials.slice(0, 2).toUpperCase()}
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1 leading-tight">
                <div className="truncate text-sm font-medium">{name}</div>
                <div className="truncate text-[11px] text-sidebar-foreground/60">{roleLabel}</div>
              </div>
            )}
          </button>
        </DropdownMenuTrigger>
      </RailTip>
      <DropdownMenuContent align="end" side="top" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-medium">{name}</div>
          <div className="text-xs text-muted-foreground">{u?.email}</div>
        </DropdownMenuLabel>
        {showNotes && (
          <DropdownMenuItem
            onSelect={() => navigate({ to: "/marketplace/notifications" })}
            aria-current={notesOpen ? "page" : undefined}
            className={notesOpen ? noteTint : undefined}
          >
            <Bell className="mr-2 h-4 w-4" />
            {t("Notifications")}
          </DropdownMenuItem>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem disabled>
          <UserIcon className="mr-2 h-4 w-4" />
          {roleLabel}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={(event) => {
            event.preventDefault();
            if (!busy) void signOut();
          }}
          disabled={busy}
          aria-disabled={busy}
          aria-busy={busy}
          className="text-destructive focus:text-destructive data-[disabled]:pointer-events-none"
        >
          {busy ? (
            <Loader2
              aria-hidden
              className="mr-2 !h-3.5 !w-3.5 animate-spin motion-reduce:animate-none"
            />
          ) : (
            <LogOut aria-hidden className="mr-2 h-4 w-4" />
          )}
          {t(busy ? "Signing out…" : "Sign out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
