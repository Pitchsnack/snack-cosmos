/** Pages that belong to the Marketplace side, where the Client and Team member pickers apply. */
export function isMarketplacePath(pathname: string) {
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
