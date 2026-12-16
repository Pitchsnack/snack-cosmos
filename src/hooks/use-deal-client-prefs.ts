import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  dealClientPrefsKey,
  parseClientPrefs,
  toggleOpenClient,
  type DealClientPrefs,
} from "@/lib/pipeline-clients";

const EVT = "ps-deals-client-change";
function subscribe(notify: () => void) {
  try {
    window.addEventListener(EVT, notify);
    window.addEventListener("storage", notify);
    return () => {
      window.removeEventListener(EVT, notify);
      window.removeEventListener("storage", notify);
    };
  } catch {
    return () => {};
  }
}
function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** The picked client and open sections, kept per user and per tab in this browser. */
export function useDealClientPrefs(userId: string | undefined, tab: string) {
  const key = dealClientPrefsKey(userId, tab);
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const prefs = useMemo(() => parseClientPrefs(raw), [raw]);
  const write = useCallback(
    (change: (before: DealClientPrefs) => DealClientPrefs) => {
      try {
        window.localStorage.setItem(key, JSON.stringify(change(parseClientPrefs(read(key)))));
        window.dispatchEvent(new Event(EVT));
      } catch {
        /* Storage is optional. */
      }
    },
    [key],
  );
  const setClient = useCallback(
    (client: string | null) => write((p) => ({ ...p, client })),
    [write],
  );
  const toggleOpen = useCallback(
    (id: string) => write((p) => ({ ...p, open: toggleOpenClient(p.open, id) })),
    [write],
  );
  const openClient = useCallback(
    (id: string) => write((p) => (p.open.includes(id) ? p : { ...p, open: [...p.open, id] })),
    [write],
  );
  return { prefs, setClient, toggleOpen, openClient };
}
