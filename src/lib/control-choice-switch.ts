import type { QueryClient } from "@tanstack/react-query";
import {
  controlClientQueryAffected,
  type ClientChoice,
  type ClientWorkspace,
} from "./control-client-groups";
import { encodePick, setTabPick } from "./control-pick";

export type ChoiceTransition = {
  choice: ClientChoice;
  pending: boolean;
  revision: number;
  /** Changes whenever the pick on screen changes, so the page and its pop-ups are rebuilt for it. */
  view?: number;
  failed?: boolean;
};
export const choiceTransitionKey = (
  user: string | undefined,
  workspace: string | null | undefined,
) => ["client-choice-transition", user, workspace] as const;
export const choiceQueryAffected = (key: readonly unknown[]) =>
  controlClientQueryAffected(key) ||
  (typeof key[0] === "string" &&
    /^(invitations|reports-hub|report-orders|favourites|saved-listings|hidden-profile|notifications|notification|dbd-jobs)/.test(
      key[0],
    ));
export const switchFailureText = (name: string, th: boolean) =>
  th
    ? `ไม่สามารถเปลี่ยนเป็น ${name} ได้ กรุณาลองอีกครั้ง`
    : `Couldn't switch to ${name}. Please try again.`;

/** A pick's page data may be shown again without loading for this long after it was last on screen. */
export const PICK_REUSE_MS = 30_000;
/** Menu and alert readers start at the latest this long after the open page was released. */
export const SHELL_WAIT_MS = 5_000;
const pageQuery = (key: readonly unknown[]) =>
  choiceQueryAffected(key) && key[0] !== "control-clients";

let actions = 0;
/** Any action that changes data makes the kept data of every pick out of date, All clients included. */
export const noteDataAction = () => {
  actions++;
};
type Kept = {
  at: number;
  actions: number;
  entries: { key: readonly unknown[]; data: unknown; updatedAt: number }[];
};

/** Resolves once the open page's own reads have finished, or after `max` at the latest. */
function pageSettled(qc: QueryClient, max: number) {
  return new Promise<void>((resolve) => {
    const busy = () => qc.isFetching({ predicate: (q) => pageQuery(q.queryKey) }) > 0;
    let started = false,
      done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(cap);
      clearTimeout(grace);
      off();
      resolve();
    };
    const cap = setTimeout(finish, max);
    // The released page mounts and starts its reads within a frame or two.
    const grace = setTimeout(() => {
      started = true;
      if (!busy()) finish();
    }, 200);
    const off = qc.getQueryCache().subscribe(() => {
      if (started && !busy()) finish();
    });
  });
}

/**
 * The live cache only ever holds data for the pick the top bar shows: every pick empties it,
 * and a pick's data is kept aside under that pick alone for PICK_REUSE_MS.
 * Saves are serialized and only the newest pick may release the page.
 */
export function createChoiceSwitcher(
  qc: QueryClient,
  key: readonly unknown[],
  save: (choice: ClientChoice) => Promise<unknown>,
  wait = { reuse: PICK_REUSE_MS, shell: SHELL_WAIT_MS },
) {
  let revision = 0,
    view = 0;
  let queue = Promise.resolve();
  let confirmed: ClientChoice | undefined;
  let shown: ClientChoice | undefined;
  const kept = new Map<string, Kept>();
  const user = typeof key[1] === "string" ? key[1] : null;

  /** Empty the live cache; keep what was complete under the pick it was loaded for. */
  const leave = (from: ClientChoice | undefined, keep: boolean) => {
    const now = Date.now();
    for (const [pick, k] of kept)
      if (now - k.at > wait.reuse || k.actions !== actions) kept.delete(pick);
    const entries: Kept["entries"] = [];
    for (const q of qc.getQueryCache().findAll({ predicate: (q) => pageQuery(q.queryKey) })) {
      if (q.state.status === "success" && q.state.data !== undefined && !q.state.isInvalidated)
        entries.push({ key: q.queryKey, data: q.state.data, updatedAt: q.state.dataUpdatedAt });
      // Drops the data and any answer still on its way, without starting a new read.
      q.reset();
    }
    if (keep && from && entries.length) kept.set(encodePick(from), { at: now, actions, entries });
  };
  /** Put back a pick viewed within the reuse window and untouched by any action since. */
  const enter = (choice: ClientChoice) => {
    const k = kept.get(encodePick(choice));
    kept.delete(encodePick(choice));
    if (!k || k.actions !== actions || Date.now() - k.at > wait.reuse) return false;
    for (const e of k.entries) qc.setQueryData(e.key, e.data, { updatedAt: e.updatedAt });
    return true;
  };
  /**
   * Point this tab, the top bar and the page at one pick, in one step. The name changes while the
   * cache is empty, so no reader ever sees one pick's data under another pick's name.
   */
  const show = (
    choice: ClientChoice,
    keepPrevious: boolean,
    publish: (reused: boolean) => void,
  ) => {
    setTabPick(choice, user);
    leave(shown, keepPrevious);
    const k = kept.get(encodePick(choice));
    const reused = !!k && k.actions === actions && Date.now() - k.at <= wait.reuse;
    shown = choice;
    qc.setQueriesData<ClientWorkspace>({ queryKey: ["control-clients"] }, (old) =>
      old ? { ...old, choice } : old,
    );
    publish(reused);
    enter(choice);
  };
  /** Menu, alert and client-list readers load after the open page, never before it. */
  const background = async (current: number) => {
    // Keep inventory stale without fetching it; counts, contacts and logos refresh behind the page.
    await qc.invalidateQueries({ queryKey: ["control-clients"], refetchType: "none" });
    await pageSettled(qc, wait.shell);
    if (current !== revision) return;
    void qc.refetchQueries({
      predicate: (q) =>
        pageQuery(q.queryKey) && q.state.data === undefined && q.state.fetchStatus === "idle",
      type: "active",
    });
    void qc.refetchQueries({ queryKey: ["control-clients"], type: "active" });
  };

  return (choice: ClientChoice, previous: ClientChoice, onError: () => void) => {
    confirmed ??= previous;
    shown ??= previous;
    const current = ++revision;
    // From this moment every request this tab sends names the new pick; late answers for the old one are dropped.
    show(choice, true, (reused) =>
      qc.setQueryData<ChoiceTransition>(key, {
        choice,
        pending: !reused,
        revision: current,
        view: ++view,
      }),
    );
    const run = queue.then(async () => {
      if (current !== revision) return;
      try {
        await save(choice);
        confirmed = choice;
      } catch {
        if (current !== revision) return;
        // The refused pick's data is never kept; the previous pick comes back, reused when still fresh.
        show(confirmed!, false, () =>
          qc.setQueryData<ChoiceTransition>(key, {
            choice: confirmed!,
            pending: false,
            revision: current,
            view: ++view,
          }),
        );
        onError();
        void background(current);
        return;
      }
      if (current !== revision) return;
      // The save checked the pick; the page loads its own data now, before anything else.
      qc.setQueryData<ChoiceTransition>(key, (now) => ({
        choice: confirmed!,
        pending: false,
        revision: current,
        view: now?.view ?? view,
      }));
      void background(current);
    });
    queue = run.catch(() => {});
    return run;
  };
}
