import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** Screen identity, not the signed-in person's Control role, owns PDF actions. */
export function isAdminReportScreen({
  mode,
  workspace,
  readOnly = false,
}: {
  mode?: string;
  workspace?: string;
  readOnly?: boolean;
}) {
  return mode !== undefined ? mode === "admin" : workspace === "startups" && !readOnly;
}

export const ReportHeaderExpandContext = createContext<ReactNode>(null);
export const useReportHeaderExpand = () => useContext(ReportHeaderExpandContext);

export const TOUCH_TABLET_QUERY =
  "screen and (hover: none) and (pointer: coarse) and (min-width: 601px)";

/** Effects keep server rendering and the first hydrated render identical. */
export function useTouchTablet() {
  const [touch, setTouch] = useState(false);
  useEffect(() => {
    const media = window.matchMedia(TOUCH_TABLET_QUERY);
    const update = () => setTouch(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return touch;
}

export const TouchReportContext = createContext({
  enabled: false,
  expanded: false,
  tab: "income",
  onExpand: () => {},
  onTab: (_tab: string) => {},
});
export const ReportScaleContext = createContext(1);
export const useTouchReport = () => useContext(TouchReportContext);
export const useReportScale = () => useContext(ReportScaleContext);

/** Controls keep their own action instead of being captured by fit-to-expand. */
export function isReportControl(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest(
      'button,a,input,select,textarea,label,[role="button"],[role="tab"],[contenteditable="true"]',
    )
  );
}
