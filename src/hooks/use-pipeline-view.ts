import { useEffect, useState } from 'react';

export const PIPELINE_VIEW_KEY = 'ps-deals-view';
export type PipelineView = 'grid' | 'list';

/** List first; read/write browser storage only after hydration. */
export function usePipelineView() {
  const [view, setView] = useState<PipelineView>('list');
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PIPELINE_VIEW_KEY);
      if (saved === 'grid' || saved === 'list') setView(saved);
    } catch { /* Storage is optional. */ }
  }, []);
  const persist = (next: PipelineView) => {
    setView(next);
    try { window.localStorage.setItem(PIPELINE_VIEW_KEY, next); } catch { /* Storage is optional. */ }
  };
  return { view, persist, show: setView };
}
