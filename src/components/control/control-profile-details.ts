import { useMemo } from "react";
import { keepPreviousData, useQueries, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ADVISOR_FIRMS_KEY } from "@/components/advisor/advisor-my-company";
import { buyerInvestorKey, type BuyerDetail } from "@/components/my-business/buyer-detail-loader";
import { listMyAdvisorFirms } from "@/lib/advisor-firm.functions";
import { getBuyerInvestorsByIds } from "@/lib/buyer-investor.functions";
import type { ClientKind } from "@/lib/control-client-groups";
import { listStartups } from "@/lib/startups.functions";

/** ready: details are here · loading: first load of this card · missing: loading ended without them. */
export type ProfileDetailState = "ready" | "loading" | "missing";

/** One failed attempt is retried once, soon, before the page says so. */
const RETRY = { retry: 1, retryDelay: 400 } as const;
/** listStartups takes at most 50 ids, so longer lists go in parts and nothing is cut off. */
const SELLER_PART = 50;
const BUYER_PART = 200;

type BatchItem = { ok: boolean; data: unknown; failed?: boolean };
type FetchMany = (input: {
  data: { ids: string[] };
}) => Promise<{ items: Record<string, BatchItem> }>;
type Waiter = { resolve: (detail: BuyerDetail) => void; reject: (error: unknown) => void };

/** Gathers the ids asked for in the same moment into one request. */
export function createBuyerBatch(fetchMany: FetchMany) {
  let queue = new Map<string, Waiter[]>();
  let scheduled = false;
  const flush = async () => {
    const waiting = queue;
    queue = new Map();
    scheduled = false;
    const ids = [...waiting.keys()];
    for (let at = 0; at < ids.length; at += BUYER_PART) {
      const part = ids.slice(at, at + BUYER_PART);
      try {
        const { items } = await fetchMany({ data: { ids: part } });
        for (const id of part) {
          const item = items[id];
          for (const waiter of waiting.get(id) ?? []) {
            if (!item || item.failed) waiter.reject(new Error("Could not load this profile"));
            else
              waiter.resolve(
                item.ok && item.data
                  ? { ok: true, data: item.data as Extract<BuyerDetail, { ok: true }>["data"] }
                  : { ok: false, data: null },
              );
          }
        }
      } catch (error) {
        for (const id of part) for (const waiter of waiting.get(id) ?? []) waiter.reject(error);
      }
    }
  };
  return (id: string) =>
    new Promise<BuyerDetail>((resolve, reject) => {
      queue.set(id, [...(queue.get(id) ?? []), { resolve, reject }]);
      if (scheduled) return;
      scheduled = true;
      setTimeout(() => void flush(), 0);
    });
}

type Fetching = { status: string; fetchStatus: string };
const waiting = (q: Fetching) =>
  q.fetchStatus === "fetching" || (q.status === "pending" && q.fetchStatus === "idle");
const gaveUp = (q: Fetching) =>
  q.status === "error" || (q.status === "pending" && q.fetchStatus === "paused");

/**
 * The details behind Control › My Company cards. Each tab reads only its own:
 * Seller the businesses (by the ids getControlClients returned, so there is no
 * page limit), Buyer the investor profiles of the cards on screen in one request,
 * Advisor the firms. Cards already shown stay while a request refreshes.
 */
export function useControlProfileDetails({
  kind,
  ids,
  shownIds,
}: {
  kind: ClientKind;
  /** Every profile of this tab. */
  ids: string[];
  /** The cards on screen (Buyer reads only these). */
  shownIds: string[];
}) {
  const list = useServerFn(listStartups);
  const listFirms = useServerFn(listMyAdvisorFirms);
  const fetchMany = useServerFn(getBuyerInvestorsByIds);
  const buyerLoader = useMemo(() => createBuyerBatch(fetchMany as FetchMany), [fetchMany]);
  const sellerIds = [...ids].sort();
  const sellers = useQuery({
    queryKey: ["startups", "list", { scope: "workspace", control: sellerIds }],
    queryFn: async () => {
      const parts: string[][] = [];
      for (let at = 0; at < sellerIds.length; at += SELLER_PART)
        parts.push(sellerIds.slice(at, at + SELLER_PART));
      const pages = await Promise.all(
        parts.map((part) =>
          list({ data: { scope: "workspace", ids: part, pageSize: SELLER_PART } }),
        ),
      );
      return pages.flatMap((page) => page.items);
    },
    enabled: kind === "seller" && sellerIds.length > 0,
    staleTime: 60_000,
    placeholderData: keepPreviousData,
    ...RETRY,
  });
  const firms = useQuery({
    queryKey: ADVISOR_FIRMS_KEY,
    queryFn: () => listFirms(),
    enabled: kind === "advisor",
    staleTime: 30_000,
    ...RETRY,
  });
  const buyerIds = kind === "buyer" ? [...new Set(shownIds)] : [];
  const buyers = useQueries({
    queries: buyerIds.map((id) => ({
      queryKey: buyerInvestorKey(id),
      queryFn: () => buyerLoader(id),
      ...RETRY,
    })),
  });
  const sellerItems = sellers.data ?? [];
  const firmItems = firms.data ?? [];
  const state = (id: string): ProfileDetailState => {
    if (kind === "buyer") {
      const q = buyers[buyerIds.indexOf(id)];
      if (q?.data?.ok) return "ready";
      return !q || waiting(q) ? "loading" : "missing";
    }
    const q = kind === "seller" ? sellers : firms;
    const found =
      kind === "seller" ? sellerItems.some((s) => s.id === id) : firmItems.some((f) => f.id === id);
    return found ? "ready" : waiting(q) ? "loading" : "missing";
  };
  const failed =
    kind === "seller" ? gaveUp(sellers) : kind === "advisor" ? gaveUp(firms) : buyers.some(gaveUp);
  /** Runs the tab's request again; with an id on Buyer, only that profile. */
  const retry = (id?: string) => {
    if (kind === "seller") void sellers.refetch();
    else if (kind === "advisor") void firms.refetch();
    else
      buyers.forEach((q, at) => {
        if ((!id || buyerIds[at] === id) && (!q.data?.ok || q.isError)) void q.refetch();
      });
  };
  return { sellers: sellerItems, firms: firmItems, state, failed, retry, buyerLoader };
}
