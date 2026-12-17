import { useEffect, useRef, useState } from "react";

/** A page's current view: Grid, Split, List, or My Company's Profiles. */
export type CardView = "grid" | "split" | "list" | "profiles";
/** Where a click on a card or a row shows the item. */
export type CardOpenTarget = "panel" | "popup";
/** What a page does in Split when the screen is too narrow for the side panel. */
export type NarrowSplit = "popup" | "panel";

/**
 * The one rule for every Grid | Split | List page.
 * Grid and List: the pop-up. Split and Profiles: the panel.
 * Split on a narrow screen follows the page's own `narrowSplit`.
 */
export function cardOpenTarget(
  view: CardView,
  wide = true,
  narrowSplit: NarrowSplit = "popup",
): CardOpenTarget {
  if (view === "profiles") return "panel";
  if (view === "split") return wide || narrowSplit === "panel" ? "panel" : "popup";
  return "popup";
}

/** True at 1100px and wider, the width where Split shows its side panel. */
export function useWideScreen(initial = true) {
  const [wide, setWide] = useState(initial);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1100px)");
    const on = () => setWide(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return wide;
}

/**
 * Opens a clicked card or row. It never changes the view, the layout or the saved view:
 * only the Grid | Split | List buttons do that.
 *
 * `popupId` / `onPopup` let a page keep its pop-up in the URL (`?panel=`); without them
 * the hook holds the pop-up itself.
 */
export function useBrowseCardOpener<T extends string = string>({
  view,
  onSelect,
  wide = true,
  narrowSplit = "popup",
  popupId: controlledId,
  onPopup,
}: {
  view: CardView;
  /** Split and Profiles: show the item in the panel. */
  onSelect: (id: T) => void;
  wide?: boolean;
  narrowSplit?: NarrowSplit;
  popupId?: T | null | undefined;
  onPopup?: (id: T | null) => void;
}) {
  const [ownId, setOwnId] = useState<T | null>(null);
  const controlled = onPopup !== undefined;
  const popupId = controlled ? (controlledId ?? null) : ownId;
  const setPopup = (id: T | null) => (controlled ? onPopup(id) : setOwnId(id));

  // Focus goes back to the card or row once the pop-up closes.
  const from = useRef<HTMLElement | null>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    const isOpen = popupId !== null;
    if (wasOpen.current && !isOpen) {
      const el = from.current;
      from.current = null;
      if (el?.isConnected) requestAnimationFrame(() => el.focus());
    }
    wasOpen.current = isOpen;
  }, [popupId]);

  const target = cardOpenTarget(view, wide, narrowSplit);
  const open = (id: T) => {
    if (target === "panel") {
      onSelect(id);
      return;
    }
    if (typeof document !== "undefined") {
      const el = document.activeElement;
      from.current = el instanceof HTMLElement && el !== document.body ? el : null;
    }
    setPopup(id);
  };
  const close = () => setPopup(null);

  return { popupId, open, close, setPopup, target };
}
