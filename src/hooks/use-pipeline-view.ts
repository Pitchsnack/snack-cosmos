import { useEffect, useState } from "react";
import {
  PIPELINE_PER_PAGE_KEY,
  pipelinePageSize,
  type PipelinePageSize,
} from "@/lib/pipeline-pagination";

export const PIPELINE_VIEW_KEY = "ps-deals-view";
export type PipelineView = "grid" | "list";

/** List first; read/write browser storage only after hydration. */
export function usePipelineView() {
  const [view, setView] = useState<PipelineView>("list");
  const [perPage, setPerPage] = useState<PipelinePageSize>(12);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PIPELINE_VIEW_KEY);
      if (saved === "grid" || saved === "list") setView(saved);
      setPerPage(pipelinePageSize(window.localStorage.getItem(PIPELINE_PER_PAGE_KEY)));
    } catch {
      /* Storage is optional. */
    }
  }, []);
  const persist = (next: PipelineView) => {
    setView(next);
    try {
      window.localStorage.setItem(PIPELINE_VIEW_KEY, next);
    } catch {
      /* Storage is optional. */
    }
  };
  const persistPerPage = (next: PipelinePageSize) => {
    setPerPage(next);
    try {
      window.localStorage.setItem(PIPELINE_PER_PAGE_KEY, String(next));
    } catch {
      /* Storage is optional. */
    }
  };
  return { view, persist, show: setView, perPage, persistPerPage };
}
