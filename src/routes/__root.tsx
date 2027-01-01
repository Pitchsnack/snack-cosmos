import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { supabase } from "@/integrations/supabase/client";
import { Toaster } from "@/components/ui/sonner";
import { ManagedTipHost } from "@/components/common/managed-badge";
import { ViewModeProvider } from "@/context/view-mode-context";
import { LanguageProvider } from "@/i18n/language";
import { SignInDayRecorder } from '@/hooks/use-sign-in-day';
import { ToolsOfferHistoryTracker } from '@/hooks/use-tools-offer-close';
import { handleSignedOut } from '@/lib/sign-out';

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: import("@tanstack/react-router").ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground transition-colors hover:bg-accent/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent/10"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "SnackPortal2 — Control Plane" },
      { name: "description", content: "Multi-tenant control plane for SnackPortal2." },
      { property: "og:title", content: "SnackPortal2 — Control Plane" },
      { name: "twitter:title", content: "SnackPortal2 — Control Plane" },
      { property: "og:description", content: "Multi-tenant control plane for SnackPortal2." },
      { name: "twitter:description", content: "Multi-tenant control plane for SnackPortal2." },
      { property: "og:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/49486e28-3b08-4764-9e0a-5d2930e07186/id-preview-3d5c5685--d8a78b31-e6bb-4f2d-9731-bcc43e36c3a0.lovable.app-1783875304812.png" },
      { name: "twitter:image", content: "https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/49486e28-3b08-4764-9e0a-5d2930e07186/id-preview-3d5c5685--d8a78b31-e6bb-4f2d-9731-bcc43e36c3a0.lovable.app-1783875304812.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:type", content: "website" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "stylesheet", href: "/css/pitchsnack-loader.css" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,400;0,9..40,500;0,9..40,600;0,9..40,700&family=Space+Grotesk:wght@400;500;600;700&family=Noto+Sans+Thai:wght@400;500;600;700&display=swap",
      },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=IBM+Plex+Sans+Thai+Looped:wght@400;500;600&family=IBM+Plex+Sans:wght@400;500;600&display=swap",
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <AuthStateSync />
      <LastActiveTracker />
      <ToolsOfferHistoryTracker />
      <SignInDayRecorder />
      <LanguageProvider>
        <ViewModeProvider>
          <Outlet />
        </ViewModeProvider>
        <ManagedTipHost />
      </LanguageProvider>
      <Toaster richColors position="top-right" />
    </QueryClientProvider>
  );
}

function AuthStateSync() {
  const router = useRouter();
  const qc = useQueryClient();
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      // Only invalidate on real auth transitions. INITIAL_SESSION and
      // TOKEN_REFRESHED fire on every page load / refresh and would wipe
      // the session-context cache, causing the permission flicker
      // documented in PRD-INV-001.
      if (event === "SIGNED_OUT") {
        void handleSignedOut({
          cancelQueries: () => qc.cancelQueries(),
          clear: () => qc.clear(),
          invalidateRouter: () => router.invalidate(),
        });
        return;
      }
      if (event === "SIGNED_IN" || event === "USER_UPDATED") {
        router.invalidate();
        qc.invalidateQueries();
      }
      if (event === "SIGNED_IN") stampLastActive();
    });
    return () => subscription.unsubscribe();
  }, [router, qc]);
  return null;
}

/** Stamps the signed-in user's last-active time on the server (throttled 15 min there). */
let lastActiveSentAt = 0;
function stampLastActive() {
  if (Date.now() - lastActiveSentAt < 15 * 60 * 1000) return;
  lastActiveSentAt = Date.now();
  void import("@/lib/last-login.functions").then((m) => m.touchLastActive()).catch(() => { lastActiveSentAt = 0; });
}

/** Records "opening PitchSnack or coming back to its tab with a valid session" as activity. */
function LastActiveTracker() {
  useEffect(() => {
    const tick = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) stampLastActive();
    };
    void tick();
    const onVisible = () => { if (document.visibilityState === "visible") void tick(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => { document.removeEventListener("visibilitychange", onVisible); window.removeEventListener("focus", onVisible); };
  }, []);
  return null;
}
