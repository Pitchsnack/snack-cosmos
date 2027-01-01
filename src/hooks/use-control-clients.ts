import { useControlChoiceTransition } from "./use-control-choice-transition";
import { controlClientQueryAffected } from "@/lib/control-client-groups";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useIsMarketplace } from "./use-marketplace";
import { useSessionContext } from "./use-session-context";
import {
  getControlClients,
  getControlMyCompanyClients,
} from "@/lib/control-client-groups.functions";
export function useControlClients(progressive = false) {
  const transition = useControlChoiceTransition();
  const { data: session } = useSessionContext();
  const market = useIsMarketplace();
  const enabled = market && !!session?.roles.includes("CONTROL");
  const get = useServerFn(getControlClients);
  const core = useServerFn(getControlMyCompanyClients);
  const query = useQuery({
    queryKey: [
      "control-clients",
      session?.user?.id,
      session?.activeWorkspace.tenantId,
      ...(progressive ? ["inventory"] : []),
    ],
    queryFn: () => (progressive ? core() : get()),
    enabled,
    staleTime: 10_000,
  });
  const presentation = useQuery({
    queryKey: ["control-clients", session?.user?.id, session?.activeWorkspace.tenantId],
    queryFn: () => get(),
    enabled: enabled && progressive && !!query.data,
    staleTime: 10_000,
    retry: 1,
  });
  // Only enrich the inventory authorized by the fresh core reader. Decoration never adds profiles.
  const extra = presentation.data;
  const data =
    progressive && query.data && extra
      ? {
          ...query.data,
          workspaceNames: extra.workspaceNames,
          groups: query.data.groups.map((group) => {
            const match = extra.groups.find((g) => g.key === group.key);
            return match
              ? {
                  ...group,
                  deals: match.deals,
                  unread: match.unread,
                  root: {
                    ...group.root,
                    contact: match.root.contact,
                    contactRole: match.root.contactRole,
                    logoUrl: match.root.logoUrl,
                    registrationChecked: match.root.registrationChecked,
                  },
                }
              : group;
          }),
        }
      : query.data;
  return {
    ...query,
    data: data && transition.data?.pending ? { ...data, choice: transition.data.choice } : data,
    enabled,
    extrasPending: progressive && !extra,
    extrasError: presentation.error,
    retryExtras: () => presentation.refetch(),
  };
}
export function useRefreshControlClients() {
  const qc = useQueryClient();
  return async () => {
    await qc.invalidateQueries({ predicate: (q) => controlClientQueryAffected(q.queryKey) });
  };
}
