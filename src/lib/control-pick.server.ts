import type { ClientChoice } from "./control-client-groups";
import {
  decodePick,
  encodePick,
  PICK_HEADER,
  PICK_REJECTED,
  PICK_USED_HEADER,
} from "./control-pick";

async function header(name: string): Promise<string | null> {
  try {
    const { getRequestHeader } = await import("@tanstack/react-start/server");
    return getRequestHeader(name as never) ?? null;
  } catch {
    // Outside a request (scheduled work, tests) there is no pick to read.
    return null;
  }
}

/** The Client and Team member this request names, or null when it names none. */
export async function requestedPick(): Promise<ClientChoice | null> {
  const raw = await header(PICK_HEADER);
  if (!raw) return null;
  try {
    return decodePick(raw);
  } catch {
    throw new Error(PICK_REJECTED);
  }
}

/** Tell a request that named no pick which saved pick answered it. */
export async function noteUsedPick(choice: ClientChoice) {
  try {
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader(PICK_USED_HEADER as never, encodePick(choice));
  } catch {
    // No response to annotate outside a request.
  }
}

/**
 * Every request that names a pick proves the caller may use it before any handler runs:
 * Control only, an active team member, a client in the active workspace, and that client's lead.
 */
export async function checkRequestedPick() {
  const pick = await requestedPick();
  if (!pick) return;
  const auth = await header("authorization");
  // Signed-out callers reach only public handlers, which never read a pick.
  if (!auth?.startsWith("Bearer ")) return;
  const token = auth.slice("Bearer ".length);
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key || !token) throw new Error("Unauthorized");
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase.auth.getClaims(token);
  const userId = data?.claims?.sub;
  if (error || !userId) throw new Error("Unauthorized: Invalid token");
  try {
    const { checkControlClientChoice } = await import("./control-client-choice.server");
    await checkControlClientChoice({ userId, supabase }, pick);
  } catch {
    throw new Error(PICK_REJECTED);
  }
}
