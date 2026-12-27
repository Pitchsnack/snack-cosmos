import { controlClientQueryAffected } from "@/lib/control-client-groups";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useIsMarketplace } from "./use-marketplace";
import { useSessionContext } from "./use-session-context";
import { getControlClients } from "@/lib/control-client-groups.functions";
export function useControlClients() {
  const { data: session } = useSessionContext();
  const market = useIsMarketplace();
  const enabled = market && !!session?.roles.includes("CONTROL");
  const get = useServerFn(getControlClients);
  const query = useQuery({
    queryKey: ["control-clients", session?.user?.id, session?.activeWorkspace.tenantId],
    queryFn: () => get(),
    enabled,
    staleTime: 10_000,
  });
  return { ...query, enabled };
}
export function useRefreshControlClients() {
  const qc = useQueryClient();
  return async () => {
    await qc.invalidateQueries({ predicate: (q) => controlClientQueryAffected(q.queryKey) });
  };
}
