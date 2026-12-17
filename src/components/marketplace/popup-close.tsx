import { X } from "lucide-react";
import { DialogClose } from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";

/**
 * Header row of the Browse investors and Browse listings pop-ups: the name and chips, then the
 * star and Connect, then the close button in a place of its own. On a phone the close button
 * sits on the name's line and the buttons go on the line under it.
 */
export const POPUP_HEAD =
  "grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2.5 gap-y-2.5 border-b border-border py-3 pl-5 pr-[14px] sm:flex sm:items-center sm:gap-0";
export const POPUP_NAME = "max-sm:basis-full";
export const POPUP_LEFT = "min-w-0 max-sm:flex-wrap sm:flex-1";
/** The star and Connect (or what shows in its place); on a phone the last one fills the line. */
export const POPUP_ACTS =
  "flex min-w-0 items-center gap-2 max-sm:order-3 max-sm:col-span-2 sm:ml-3 sm:shrink-0";
export const POPUP_FILL =
  "max-sm:[&>:nth-child(2)]:flex-1 max-sm:[&>:nth-child(2)]:justify-center max-sm:[&>:only-child]:flex-1 max-sm:[&>:only-child]:justify-center";

/** The pop-up's one close button; it is the shared dialog's own close, placed in the header. */
export function PopupClose({ className = "" }: { className?: string }) {
  const { language } = useTranslation();
  return (
    <DialogClose
      aria-label={language === "th" ? "ปิด" : "Close"}
      className={`grid h-9 w-9 flex-none cursor-pointer place-items-center rounded-[9px] text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background max-sm:order-2 max-sm:-mt-2 sm:ml-2.5 ${className}`}
    >
      <X className="h-[18px] w-[18px]" aria-hidden />
    </DialogClose>
  );
}
