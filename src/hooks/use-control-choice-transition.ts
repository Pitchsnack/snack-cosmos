import { useQuery } from "@tanstack/react-query";
import { useSessionContext } from "./use-session-context";
import { useIsMarketplace } from "./use-marketplace";
import { choiceTransitionKey, type ChoiceTransition } from "@/lib/control-choice-switch";
export function useControlChoiceTransition() {
  const { data: session } = useSessionContext();
  const market = useIsMarketplace();
  const key = choiceTransitionKey(session?.user?.id, session?.activeWorkspace.tenantId);
  const q = useQuery<ChoiceTransition | null>({
    queryKey: key,
    queryFn: () => null,
    enabled: false,
  });
  return { key, data: market && session?.roles.includes("CONTROL") ? q.data : null };
}
