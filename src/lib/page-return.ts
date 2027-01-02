/** Coalesce visibility and focus notifications for one actual page return; no mount refresh. */
export function observePageReturn(win: Window, doc: Document, refresh: () => void) {
  let away = doc.visibilityState !== "visible";
  const leave = () => {
    away = true;
  };
  const back = () => {
    if (!away || doc.visibilityState !== "visible") return;
    away = false;
    refresh();
  };
  const visibility = () => (doc.visibilityState === "visible" ? back() : leave());
  win.addEventListener("blur", leave);
  win.addEventListener("focus", back);
  doc.addEventListener("visibilitychange", visibility);
  return () => {
    win.removeEventListener("blur", leave);
    win.removeEventListener("focus", back);
    doc.removeEventListener("visibilitychange", visibility);
  };
}
