import { useEffect, useId, useRef, useState } from "react";
import { Lock } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { NDA_LOCKED_ITEMS } from "@/lib/nda-locked-items";
import { useTranslation } from "@/i18n/language";

/** One amber item: its explanation opens on hover, keyboard focus and tap. */
function LockedItem({
  name,
  tip,
  boundary,
}: {
  name: string;
  tip: string;
  boundary: Element | null;
}) {
  const [open, setOpen] = useState(false);
  // Radix closes on pointer-down, so a tap reads the state it started from.
  const wasOpen = useRef(false);
  const item = useRef<HTMLSpanElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!item.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);
  return (
    <>
      <Tooltip open={open} onOpenChange={setOpen}>
        <TooltipTrigger
          asChild
          onPointerDownCapture={() => {
            wasOpen.current = open;
          }}
          onClick={(e) => {
            e.preventDefault();
            setOpen(!wasOpen.current);
          }}
        >
          <span
            ref={item}
            tabIndex={0}
            data-nda-item
            aria-describedby={id}
            className="cursor-help rounded-full border border-amber-200 bg-background px-2 py-0.5 text-[11.5px] text-amber-800 outline-hidden focus-visible:ring-2 focus-visible:ring-amber-400 dark:border-amber-800 dark:text-amber-300"
          >
            {name}
          </span>
        </TooltipTrigger>
        <TooltipContent
          side="top"
          align="start"
          sideOffset={8}
          collisionPadding={8}
          {...(boundary ? { collisionBoundary: boundary } : {})}
          className="max-w-[280px] px-[11px] py-2 text-[13px] font-normal leading-[1.45]"
        >
          {tip}
        </TooltipContent>
      </Tooltip>
      <span id={id} data-nda-tip className="sr-only">
        {tip}
      </span>
    </>
  );
}

/** Investor public view: what an approved NDA adds, each item explained in a tooltip. */
export function NdaLockedBox() {
  const { language } = useTranslation();
  const th = language === "th";
  const box = useRef<HTMLDivElement>(null);
  const [boundary, setBoundary] = useState<Element | null>(null);
  // Inside a pop-up the tooltip stays within the pop-up's edges.
  useEffect(() => setBoundary(box.current?.closest('[role="dialog"]') ?? null), []);
  return (
    <div
      ref={box}
      className="rounded-[12px] border border-amber-200 bg-amber-50 p-3.5 dark:border-amber-800 dark:bg-amber-950/30"
    >
      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
        <Lock className="h-3.5 w-3.5" />
        Shown after the NDA is approved
      </div>
      <TooltipProvider delayDuration={150}>
        <div className="flex flex-wrap gap-1.5">
          {NDA_LOCKED_ITEMS.map((c) => (
            <LockedItem
              key={c.en}
              name={th ? c.th : c.en}
              tip={th ? c.tipTh : c.tipEn}
              boundary={boundary}
            />
          ))}
        </div>
      </TooltipProvider>
    </div>
  );
}
