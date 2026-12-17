import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getBrowseCardStats, recordBrowseCardView } from "@/lib/card-views.functions";
import type { CardStats, CardViewKind } from "@/lib/card-stats";

const NO_STATS: CardStats = { views: 0, connected: 0 };

/** The cover pill numbers for Browse investors / Browse listings; undefined until they arrive. */
export function useBrowseCardStats(kind: CardViewKind, enabled = true) {
  const fn = useServerFn(getBrowseCardStats);
  const { data } = useQuery({
    queryKey: ["card-stats", kind],
    queryFn: () => fn({ data: { kind } }),
    staleTime: 60_000,
    enabled,
  });
  return (id: string): CardStats | undefined => (data ? (data[id] ?? NO_STATS) : undefined);
}

/** Tells the server the card is open (once per card per page visit); the server decides who counts. */
export function useRecordCardView(kind: CardViewKind, id: string | null | undefined) {
  const fn = useServerFn(recordBrowseCardView);
  const qc = useQueryClient();
  const sent = useRef(new Set<string>());
  useEffect(() => {
    if (!id || sent.current.has(id)) return;
    sent.current.add(id);
    fn({ data: { kind, id } })
      .then((r) => {
        if (r.counted) void qc.invalidateQueries({ queryKey: ["card-stats", kind] });
      })
      .catch(() => {});
  }, [kind, id, fn, qc]);
}
