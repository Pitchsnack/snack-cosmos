import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  getBrowseCardStats,
  getMyCardOpens,
  recordBrowseCardTime,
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
export function useRecordCardView(
  kind: CardViewKind,
  id: string | null | undefined,
  surface?: "teaser" | "listing" | "profile",
) {
  const fn = useServerFn(recordBrowseCardView);
  const timeFn = useServerFn(recordBrowseCardTime);
  // How long the card stayed open, sent when it closes; the server adds it to today's view.
  useEffect(() => {
    if (!id) return;
    const start = Date.now();
    return () => {
      const seconds = Math.round((Date.now() - start) / 1000);
      if (seconds >= 2)
        timeFn({ data: { kind, id, seconds, ...(surface ? { surface } : {}) } }).catch(() => {});
    };
  }, [kind, id, surface, timeFn]);
  const qc = useQueryClient();
  const sent = useRef(new Set<string>());
  useEffect(() => {
    if (!id || sent.current.has(id)) return;
    sent.current.add(id);
    fn({ data: { kind, id, ...(surface ? { surface } : {}) } })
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
  }, [kind, id, surface, fn, qc]);
}
