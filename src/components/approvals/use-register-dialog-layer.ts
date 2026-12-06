import { useLayoutEffect, useState } from "react";

// Opt-in elevation: ordinary Admin dialogs keep their existing stacking rules.
export function useRegisterDialogLayer(open: boolean) {
  const [layer, setLayer] = useState(110);
  useLayoutEffect(() => {
    if (!open) return;
    let highest = 100;
    for (const element of document.querySelectorAll<HTMLElement>(
      "[role=dialog], [role=alertdialog]",
    )) {
      if (element.hasAttribute("data-register-confirm")) continue;
      const z = Number(getComputedStyle(element).zIndex);
      if (Number.isFinite(z)) highest = Math.max(highest, z);
    }
    setLayer(highest + 2);
  }, [open]);
  return layer;
}
