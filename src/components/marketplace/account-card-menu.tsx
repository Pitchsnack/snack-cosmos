import type { ReactElement } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Loader2, LogOut } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { usePersona } from "@/hooks/use-marketplace";
import { useTranslation } from "@/i18n/language";
import { useMenuSignOut } from "@/components/user-menu";
import { RailTip } from "@/components/marketplace/rail-tip";
import { cn } from "@/lib/utils";

/** The persona card (open menu) or avatar (rail) opens My public profile, Notifications and Sign out. */
export function AccountCardMenu({ children, rail = false, tip }: { children: ReactElement; rail?: boolean; tip?: string }) {
  const { persona } = usePersona();
  const { t } = useTranslation();
  const { busy, signOut } = useMenuSignOut();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const rows = [
    { to: "/my-page", label: t("My public profile") },
    ...(persona === "advisor" ? [] : [{ to: "/marketplace/notifications", label: t("Notifications") }]),
  ];
  const trigger = <DropdownMenuTrigger asChild aria-label={t("Your account menu")}>{children}</DropdownMenuTrigger>;
  return (
    <DropdownMenu modal={false}>
      {rail ? <RailTip label={tip ?? t("Your account menu")}>{trigger}</RailTip> : trigger}
      <DropdownMenuContent side="right" align="start" sideOffset={rail ? 10 : -44} alignOffset={rail ? 0 : 48} collisionPadding={8}
        className={cn("acct-menu w-[250px] rounded-[14px] border border-[#E4E7EC] bg-white p-2 shadow-[0_12px_32px_rgba(16,24,40,.16)]", !rail && "acct-menu-card")}>
        {rows.map((r) => (
          <DropdownMenuItem key={r.to} asChild className="acct-menu-row">
            <Link to={r.to} className={cn(path === r.to && "font-bold")} aria-current={path === r.to ? "page" : undefined}>{r.label}</Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator className="my-1 bg-[#E4E7EC]" />
        <DropdownMenuItem
          onSelect={(e) => { e.preventDefault(); if (!busy) void signOut(); }}
          disabled={busy} aria-busy={busy}
          className="acct-menu-row acct-menu-out data-[disabled]:pointer-events-none"
        >
          {busy ? <Loader2 aria-hidden className="mr-2 h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <LogOut aria-hidden className="mr-2 h-4 w-4" />}
          {t(busy ? "Signing out…" : "Sign out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
