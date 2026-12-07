import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  BROWSE_PER_PAGE_KEY,
  browsePage,
  browsePageSize,
  browseResetKey,
  paginateBrowse,
} from "@/lib/browse-pagination";
import type { PipelinePageSize } from "@/lib/pipeline-pagination";

/** Slice only the caller's already-authorised, filtered and sorted rows. */
export function useBrowsePagination<T>(
  rows: readonly T[],
  resetValues: readonly unknown[],
  enabled = true,
  loaded = true,
) {
  const search = useSearch({ strict: false });
  const navigate = useNavigate();
  const requested = browsePage("page" in search ? search.page : 1);
  const [size, setSize] = useState<PipelinePageSize>(12);
  const [ready, setReady] = useState(false);
  const countRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const resetKey = browseResetKey(resetValues);
  const previousKey = useRef<string | null>(null);
  const previousPage = useRef<number | null>(null);
  const page = paginateBrowse(rows, requested, size);
  const writePage = (next: number, replace = false) => {
    void navigate({ to: ".", search: (prev) => ({ ...prev, page: next }), replace });
  };
  useEffect(() => {
    try {
      setSize(browsePageSize(window.localStorage.getItem(BROWSE_PER_PAGE_KEY)));
    } catch {
      /* browser storage is optional */
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready || !enabled) return;
    const changed = previousKey.current !== null && previousKey.current !== resetKey;
    previousKey.current = resetKey;
    // Reset takes precedence over clamping when a filter shrinks the last page.
    if (changed) {
      writePage(1);
      return;
    }
    if (loaded && requested !== page.page) writePage(page.page, true);
  }, [ready, enabled, loaded, resetKey, requested, page.page]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
    if (previousPage.current !== null && previousPage.current !== page.page) {
      countRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    }
    previousPage.current = page.page;
  }, [page.page, resetKey]);
  const onPage = (next: number) => {
    writePage(next);
    countRef.current?.scrollIntoView({ block: "start", behavior: "auto" });
    listRef.current?.scrollTo({ top: 0 });
  };
  const onSize = (next: PipelinePageSize) => {
    setSize(next);
    try {
      window.localStorage.setItem(BROWSE_PER_PAGE_KEY, String(next));
    } catch {
      /* browser storage is optional */
    }
    writePage(1);
  };
  return {
    ...page,
    rows: enabled ? page.rows : rows.slice(),
    size,
    onPage,
    onSize,
    countRef,
    listRef,
  };
}

/** Keep clicks selected within a page, but select the first item on every page transition. */
export function usePageSelection(page: number, reset: () => void) {
  const previous = useRef(page);
  useEffect(() => {
    if (previous.current !== page) reset();
    previous.current = page;
  }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
}
