import { createMiddleware } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { noteDataAction } from "./control-choice-switch";
import { isMarketplacePath } from "./marketplace-path";
import {
  decodePick,
  PICK_HEADER,
  PICK_REJECTED,
  PICK_REJECTED_EVENT,
  PICK_SAVE_HEADER,
  pickFetch,
  pickHeaders,
  samePick,
  setTabPick,
  tabPick,
} from "./control-pick";

/**
 * Registered as a global `functionMiddleware` in `src/start.ts`.
 * Browser: every Marketplace request names the Client and Team member this tab shows.
 * Server: a named pick is checked for the caller before the handler runs.
 */
export const attachClientPick = createMiddleware({ type: "function" })
  .client(async (options) => {
    const { next } = options;
    if (typeof window === "undefined" || !isMarketplacePath(window.location.pathname))
      return next();
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user.id ?? null;
    let current = tabPick();
    if (current && current.user !== user) {
      setTabPick(null);
      current = null;
    }
    const own = new Headers((options as { headers?: HeadersInit }).headers);
    const given = own.get(PICK_HEADER);
    const action = options.method !== "GET" && !own.has(PICK_SAVE_HEADER);
    const sent = given ? decodePick(given) : (current?.choice ?? null);
    try {
      return await next({
        headers: sent && !given ? pickHeaders(sent) : {},
        fetch: pickFetch(fetch, sent, user, !!given),
      });
    } catch (error) {
      if (
        error instanceof Error &&
        error.message.includes(PICK_REJECTED) &&
        samePick(sent, tabPick()?.choice)
      )
        window.dispatchEvent(new Event(PICK_REJECTED_EVENT));
      throw error;
    } finally {
      // Sharing, sending, approving or editing makes kept data for every pick out of date.
      if (action) noteDataAction();
    }
  })
  .server(async ({ next }) => {
    await (await import("./control-pick.server")).checkRequestedPick();
    return next();
  });
