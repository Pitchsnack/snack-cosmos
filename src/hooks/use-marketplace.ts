import { useEffect, useState, useCallback } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useSessionContext } from "@/hooks/use-session-context";

export type Persona = "buyer" | "seller" | "advisor";
const EVT = "ps-persona-change";
const LAST_ADMIN_KEY = "ps.lastAdminPath";

function key(userId: string | undefined) {
  return `ps.persona.${userId ?? "anon"}`;
}

export function useIsMarketplace() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    pathname === "/marketplace" ||
    pathname.startsWith("/marketplace/") ||
    pathname === "/my-startups" ||
    pathname.startsWith("/my-startups/") ||
    pathname === "/my-page" ||
    pathname === "/my-financials" ||
    pathname === "/my-valuation" ||
    pathname === "/my-risk" ||
    pathname === "/my-verification" ||
    pathname === "/my-reports" ||
    pathname.startsWith("/my-reports/") ||
    pathname === "/advisor/pipeline" ||
    pathname === "/advisor/contacts" ||
    pathname === "/advisor/messages"
  );
}

/**
 * View-only Seller | Buyer (| Advisor) switch, remembered per signed-in user.
 * Advisor is only offered when Admin turned on the user's Advisor view; if it
 * is turned off again, the last seller or buyer view opens.
 */
export function usePersona() {
  const { data } = useSessionContext();
  const userId = data?.user?.id as string | undefined;
  const role = data?.user?.accountRole ?? null;
  // One role per account: sellers, buyers and advisors only open their own tab; admins open all three.
  const locked: Persona | null = role && role !== "admin" ? role : null;
  const advisorAllowed = role === "admin" || !!data?.user?.advisorView;
  const [stored, setPersonaState] = useState<Persona>("buyer");
  const persona: Persona = locked ?? stored;

  useEffect(() => {
    const read = () => {
      try {
        const v = localStorage.getItem(key(userId));
        const base = localStorage.getItem(`${key(userId)}.base`) === "seller" ? "seller" : "buyer";
        setPersonaState(v === "advisor" ? (advisorAllowed ? "advisor" : base) : v === "seller" ? "seller" : "buyer");
      } catch {
        /* noop */
      }
    };
    read();
    window.addEventListener(EVT, read);
    return () => window.removeEventListener(EVT, read);
  }, [userId, advisorAllowed]);

  const setPersona = useCallback(
    (p: Persona) => {
      if (locked && p !== locked) return;
      try {
        localStorage.setItem(key(userId), p);
        if (p !== "advisor") localStorage.setItem(`${key(userId)}.base`, p);
      } catch {
        /* noop */
      }
      setPersonaState(p);
      window.dispatchEvent(new Event(EVT));
    },
    [userId, locked],
  );

  return { persona, setPersona, advisorAllowed, role, locked, userId };
}

export function rememberAdminPath(path: string) {
  try {
    localStorage.setItem(LAST_ADMIN_KEY, path);
  } catch {
    /* noop */
  }
}

export function lastAdminPath(): string {
  try {
    return localStorage.getItem(LAST_ADMIN_KEY) || "/dashboard";
  } catch {
    return "/dashboard";
  }
}
