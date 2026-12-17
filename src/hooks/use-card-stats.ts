import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getBrowseCardStats,
  getMyCardOpens,
  recordBrowseCardView,
} from "@/lib/card-views.functions";
import {
  NO_OPENS,
  bangkokToday,
  type CardOpens,
  type CardStats,
  type CardViewKind,
} from "@/lib/card-stats";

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

/** The signed-in person's own opens (grey cards and the "Not viewed yet" chip). */
export function useMyCardOpens(kind: CardViewKind, enabled = true): CardOpens {
  const fn = useServerFn(getMyCardOpens);
  const { data } = useQuery({
    queryKey: ["card-opens", kind],
    queryFn: () => fn({ data: { kind } }),
    staleTime: 60_000,
    enabled,
  });
  return data ?? NO_OPENS;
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
        if (!r.recorded) return;
        // The card is now one this person has opened: no need to ask the server again.
        if (qc.getQueryData<CardOpens>(["card-opens", kind]))
          qc.setQueryData<CardOpens>(["card-opens", kind], (prev) =>
            prev ? { ...prev, opens: { ...prev.opens, [id]: bangkokToday() } } : prev,
          );
        else void qc.invalidateQueries({ queryKey: ["card-opens", kind] });
      })
      .catch(() => {});
  }, [kind, id, fn, qc]);
}
