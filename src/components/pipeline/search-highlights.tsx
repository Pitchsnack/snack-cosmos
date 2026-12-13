import { useEffect, useRef, type ReactNode } from "react";

/** CSS ranges leave React-owned card markup, controls and layout untouched. */
export function DealSearchHighlights({ query, children }: { query: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = root.current;
    if (!element || !query.trim() || !CSS.highlights) return;
    const highlight = new Highlight();
    CSS.highlights.set("deal-search", highlight);
    const update = () => {
      highlight.clear();
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const q = query.trim().toLocaleLowerCase();
      let node = walker.nextNode();
      while (node) {
        if (
          !node.parentElement?.closest('script,style,[aria-hidden="true"],[role="dialog"]') &&
          node.parentElement?.getClientRects().length
        ) {
          const text = node.textContent?.toLocaleLowerCase() ?? "";
          let offset = text.indexOf(q);
          while (offset >= 0) {
            const range = new Range();
            range.setStart(node, offset);
            range.setEnd(node, offset + q.length);
            highlight.add(range);
            offset = text.indexOf(q, offset + q.length);
          }
        }
        node = walker.nextNode();
      }
    };
    update();
    const observer = new MutationObserver(update);
    observer.observe(element, { subtree: true, childList: true, characterData: true });
    return () => {
      observer.disconnect();
      CSS.highlights.delete("deal-search");
    };
  }, [query, children]);
  return (
    <div ref={root} className="deal-search-highlights">
      {children}
    </div>
  );
}
