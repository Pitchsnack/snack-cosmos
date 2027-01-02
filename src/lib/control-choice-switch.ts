import type { QueryClient } from "@tanstack/react-query";
import {
  controlClientQueryAffected,
  type ClientChoice,
  type ClientWorkspace,
} from "./control-client-groups";
import { setTabPick } from "./control-pick";

export type ChoiceTransition = {
  choice: ClientChoice;
  pending: boolean;
  revision: number;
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

/** Serialize preference writes, but only the newest selection may refresh or unlock the page. */
export function createChoiceSwitcher(
  qc: QueryClient,
  key: readonly unknown[],
  save: (choice: ClientChoice) => Promise<unknown>,
) {
  let revision = 0;
  let queue = Promise.resolve();
  let confirmed: ClientChoice | undefined;
  return (choice: ClientChoice, previous: ClientChoice, onError: () => void) => {
    confirmed ??= previous;
    const current = ++revision;
    const user = typeof key[1] === "string" ? key[1] : null;
    // From this moment every request this tab sends names the new pick; late answers for the old one are dropped.
    setTabPick(choice, user);
    qc.setQueryData<ChoiceTransition>(key, { choice, pending: true, revision: current });
    const cancelled = qc.cancelQueries({ predicate: (q) => choiceQueryAffected(q.queryKey) });
    const run = queue.then(async () => {
      if (current !== revision) return;
      await cancelled;
      try {
        await save(choice);
        confirmed = choice;
      } catch {
        if (current !== revision) return;
        setTabPick(confirmed!, user);
        qc.setQueryData<ChoiceTransition>(key, {
          choice: confirmed!,
          pending: true,
          revision: current,
        });
        onError();
      }
      if (current !== revision) return;
      // Page readers are unmounted. Reset old data; only still-active header readers refetch.
      await qc.cancelQueries({ predicate: (q) => choiceQueryAffected(q.queryKey) });
      if (current !== revision) return;
      const pageRefresh = qc.resetQueries({
        predicate: (q) => choiceQueryAffected(q.queryKey) && q.queryKey[0] !== "control-clients",
      });
      qc.setQueriesData<ClientWorkspace>({ queryKey: ["control-clients"] }, (old) =>
        old ? { ...old, choice: confirmed! } : old,
      );
      // Keep inventory stale without fetching it; the top bar needs the full workspace only once.
      await qc.invalidateQueries({ queryKey: ["control-clients"], refetchType: "none" });
      try {
        await Promise.all([
          pageRefresh,
          qc.refetchQueries(
            {
              predicate: (q) => q.queryKey[0] === "control-clients" && q.queryKey.length === 3,
              type: "active",
            },
            { throwOnError: true },
          ),
        ]);
        if (current === revision)
          qc.setQueryData<ChoiceTransition>(key, {
            choice: confirmed!,
            pending: false,
            revision: current,
          });
      } catch {
        if (current === revision)
          qc.setQueryData<ChoiceTransition>(key, {
            choice: confirmed!,
            pending: true,
            revision: current,
            failed: true,
          });
      }
    });
    queue = run.catch(() => {});
    return run;
  };
}
