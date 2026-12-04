import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { listHubSummaries } from "@/lib/reports-hub.functions";

/** "Reports · n of 7 ready" counts for the Admin Startups Directory. */
export function useHubSummaries(companyIds: string[], enabled: boolean) {
  const fn = useServerFn(listHubSummaries);
  return useQuery({
    queryKey: ["reports-hub", "summaries", companyIds],
    queryFn: () => fn({ data: { companyIds } }),
    enabled,
  });
}
