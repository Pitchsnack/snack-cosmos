import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as RKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useBlocker } from "@tanstack/react-router";
import { X } from "lucide-react";
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n/language";
import { cn } from "@/lib/utils";
import { TextLangProvider, TextLangSwitch } from "./text-lang";
import { alignedLabelAreaHeights } from "@/lib/field-row-alignment";

/**
 * My Company › Edit information pop-up. One shell for the seller, buyer and
 * advisor forms: shade, header, scrolling body and a pinned footer the form
 * portals its own Cancel and Save into. Closing asks first while dirty —
 * Back included, through the router blocker.
 */

export function useTr() {
  const { language } = useTranslation();
  return useCallback((en: string, th: string) => (language === "th" ? th : en), [language]);
}

type Ctx = {
  /** Pinned footer node: forms portal their Cancel / Save here. */
  footer: HTMLElement | null;
  /** Scroll container of the body (section links scroll inside it). */
  body: HTMLElement | null;
  /** Header slot for Edit my startup's main tabs. */
  tabsSlot: HTMLElement | null;
  setPresentation: (name: string, view?: string) => void;
  setDirty: (d: boolean) => void;
  /** Cancel: asks first while dirty. */
  requestClose: () => void;
  /** After Save: closes without asking. */
  done: () => void;
};
const EditInfoCtx = createContext<Ctx | null>(null);
export const useEditInfo = () => useContext(EditInfoCtx);

/** Renders the form's buttons in the pop-up's footer, or in place outside it. */
export function EditInfoFooter({ children, inline }: { children: ReactNode; inline?: ReactNode }) {
  const ctx = useEditInfo();
  if (!ctx) return <>{inline ?? children}</>;
  if (!ctx.footer) return null;
  return createPortal(<div className="flex w-full flex-wrap items-center justify-end gap-2">{children}</div>, ctx.footer);
}

/** Puts the form's main tabs into the pop-up header. */
export function EditInfoTabsSlot({ children }: { children: ReactNode }) {
  const ctx = useEditInfo();
  if (!ctx?.tabsSlot) return null;
  return createPortal(children, ctx.tabsSlot);
}

/* --------------------------- history bookkeeping --------------------------- */

let pushedByPopup = false;
/** Call right before navigating (push) to the ?edit= address. */
export function markEditPushed() { pushedByPopup = true; }
/** Leave the ?edit= address without leaving the pop-up in history. */
export function leaveEditUrl(replaceWithout: () => void) {
  if (pushedByPopup && typeof window !== "undefined") { pushedByPopup = false; window.history.back(); }
  else replaceWithout();
}

/* --------------------------------- shell ---------------------------------- */

export type RoleTone = "seller" | "buyer" | "advisor";
const ROLE_FILL: Record<RoleTone, string> = {
  seller: "bg-help-seller text-accent-foreground",
  buyer: "bg-help-buyer text-primary-foreground",
  advisor: "bg-help-advisor text-primary-foreground",
};

export function EditInfoPopup({ open, subtitle, companyName, onClosed, children, phoneTabs, title, creating }: {
  open: boolean;
  subtitle: string;
  companyName: string;
  /** Leaves the ?edit= address (the pop-up then unmounts). */
  onClosed: () => void;
  children: ReactNode;
  phoneTabs?: boolean;
  title?: string;
  creating?: "startup" | "investor" | "advisor";
}) {
  const tr = useTr();
  const [footer, setFooter] = useState<HTMLElement | null>(null);
  const [body, setBody] = useState<HTMLElement | null>(null);
  const [tabsSlot, setTabsSlot] = useState<HTMLElement | null>(null);
  const [presentation, setPresentation] = useState<{name: string; view?: string} | null>(null);
  const dirtyRef = useRef(false);
  const bypass = useRef(false);
  const [confirm, setConfirm] = useState<null | { go: () => void; stay: () => void }>(null);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) opener.current = (document.activeElement as HTMLElement) ?? null;
  }, [open]);

  const leave = useCallback(() => {
    bypass.current = true;
    dirtyRef.current = false;
    onClosed();
    const el = opener.current;
    setTimeout(() => { bypass.current = false; el?.isConnected && el.focus?.(); }, 0);
  }, [onClosed]);

  const requestClose = useCallback(() => {
    if (!dirtyRef.current) return leave();
    setConfirm({ go: leave, stay: () => setConfirm(null) });
  }, [leave]);

  // Back button (or any navigation away from ?edit=) while dirty asks first.
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => open && dirtyRef.current && !bypass.current && (next.pathname !== current.pathname || !(next.search as { edit?: string; editor?: string | boolean; adding?: boolean } | undefined)?.edit && !(next.search as { editor?: string | boolean } | undefined)?.editor && !(next.search as { adding?: boolean } | undefined)?.adding),
    withResolver: true,
    enableBeforeUnload: () => dirtyRef.current,
  }) as unknown as { status: "blocked" | "idle"; proceed: () => void; reset: () => void };
  useEffect(() => {
    if (blocker.status !== "blocked") return;
    setConfirm({
      go: () => { dirtyRef.current = false; bypass.current = true; blocker.proceed(); setTimeout(() => { bypass.current = false; }, 0); },
      stay: () => blocker.reset(),
    });
  }, [blocker.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx: Ctx = {
    footer, body, tabsSlot,
    setPresentation: (name, view) => setPresentation((old) => old?.name === name && old?.view === view ? old : {name, view}),
    setDirty: (d) => { dirtyRef.current = d; },
    requestClose,
    done: leave,
  };

  // Body height follows the content: grows/shrinks at the bottom, 200ms.
  const inner = useRef<HTMLDivElement>(null);
  const [h, setH] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setH(el.offsetHeight));
    ro.observe(el);
    setH(el.offsetHeight);
    return () => ro.disconnect();
  }, [open]);

  return (
    <TextLangProvider>
    <EditInfoCtx.Provider value={ctx}>
      <DialogPrimitive.Root open={open} onOpenChange={(o) => { if (!o) requestClose(); }}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="edit-info-shade fixed inset-0 z-50 bg-edit-shade" />
          <DialogPrimitive.Content
            aria-describedby={undefined}
            onOpenAutoFocus={(e) => {
              e.preventDefault();
              setTimeout(() => {
                const root = inner.current;
                if (!root || root.contains(document.activeElement)) return;
                root.querySelector<HTMLElement>("input:not([type=hidden]):not([disabled]):not([type=file]), textarea, select, [role=combobox]")?.focus({ preventScroll: true });
              }, 60);
            }}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className={cn(
              "edit-info-pop fixed z-50 flex flex-col bg-card text-foreground outline-none",
              "left-1/2 top-[max(24px,10vh)] w-[min(960px,calc(100vw-48px))] -translate-x-1/2 rounded-[16px] shadow-[0_24px_64px_rgba(16,24,40,0.24)]",
              "max-h-[calc(100vh-max(24px,10vh)-24px)]",
              "max-sm:inset-x-0 max-sm:bottom-0 max-sm:top-10 max-sm:w-full max-sm:max-h-none max-sm:translate-x-0 max-sm:left-0 max-sm:rounded-b-none max-sm:shadow-[0_-12px_40px_rgba(16,24,40,0.2)]",
            )}
            style={{ fontFamily: '"DM Sans", system-ui, sans-serif' }}
          >
             <div className="flex shrink-0 flex-wrap items-center gap-4 border-b border-border px-6 py-[18px] edit-info-head">
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="text-[18px] font-semibold leading-tight text-[#151A28] dark:text-foreground">{title ?? tr("Edit information", "แก้ไขข้อมูล")}</DialogPrimitive.Title>
                 <div className="mt-[3px] text-[13px] text-muted-foreground">{presentation ? [presentation.name || (creating ? tr("Not created yet", "ยังไม่ได้สร้าง") : companyName), presentation.view].filter(Boolean).join(" · ") : subtitle}</div>
              </div>
              <div className="edit-info-switches">
                <TextLangSwitch />
                <div ref={setTabsSlot} className="edit-info-tabs-slot shrink-0 empty:hidden" />
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label={tr("Close", "ปิด")} onClick={requestClose}
                className="h-9 w-9 shrink-0 text-muted-foreground hover:bg-muted">
                <X className="h-[18px] w-[18px]" />
              </Button>
            </div>
            <div ref={setBody} data-edit-info-body
              className="min-h-0 shrink overflow-y-auto overscroll-contain transition-[height] duration-200 ease-out motion-reduce:transition-none max-sm:!h-auto max-sm:flex-1"
              style={h != null ? { height: h } : undefined}>
              <div ref={inner} className="edit-info-fields px-6 pb-[26px] pt-0">{children}</div>
            </div>
            <div ref={setFooter} className="flex shrink-0 items-center justify-end gap-2 border-t border-[#EEF0F3] px-6 py-[14px] dark:border-border" />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
      <AlertDialog open={!!confirm} onOpenChange={(o) => { if (!o) { confirm?.stay(); setConfirm(null); } }}>
        <AlertDialogContent className="z-[60]">
          <AlertDialogHeader>
            <AlertDialogTitle>{creating ? tr(`Discard this new ${creating}?`, "ยกเลิกข้อมูลใหม่หรือไม่") : tr("Discard your changes?", "ยกเลิกการแก้ไขหรือไม่")}</AlertDialogTitle>
            <AlertDialogDescription>
              {creating ? tr("It hasn’t been created yet. What you’ve typed will be lost.", "ยังไม่ได้สร้างข้อมูล สิ่งที่ท่านกรอกจะหายไป") : tr(`Your changes to ${companyName || "this company"} aren't saved yet.`, `การแก้ไขข้อมูลของ ${companyName || "บริษัท"} ยังไม่ได้บันทึก`)}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <Button autoFocus variant="outline" onClick={() => { confirm?.stay(); setConfirm(null); }}>{tr("Keep editing", "แก้ไขต่อ")}</Button>
            <Button variant="destructive" onClick={() => { const c = confirm; setConfirm(null); c?.go(); }}>{tr("Discard", "ไม่บันทึก")}</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </EditInfoCtx.Provider>
    </TextLangProvider>
  );
}

/* ------------------------------ tabs pieces ------------------------------- */

export function MissingCount({ n, className }: { n: number; className?: string }) {
  const tr = useTr();
  if (!n) return null;
  return (
    <span aria-label={tr(`${n} missing`, `ขาด ${n} รายการ`)}
      className={cn("inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#FEE2E2] px-[5px] text-[11px] font-bold leading-none text-[#B91C1C]", className)}>
      <span aria-hidden>{n}</span>
    </span>
  );
}

/** Arrow / Home / End keys for a tablist; each tab opens as focus moves. */
function onTabKeys<T extends string>(e: RKeyboardEvent, keys: T[], cur: T, open: (k: T) => void) {
  const i = keys.indexOf(cur);
  let n = -1;
  if (e.key === "ArrowRight") n = (i + 1) % keys.length;
  else if (e.key === "ArrowLeft") n = (i - 1 + keys.length) % keys.length;
  else if (e.key === "Home") n = 0;
  else if (e.key === "End") n = keys.length - 1;
  if (n < 0) return;
  e.preventDefault();
  open(keys[n]);
  const list = e.currentTarget as HTMLElement;
  requestAnimationFrame(() => list.querySelector<HTMLElement>(`[data-tab="${keys[n]}"]`)?.focus());
}

export function MainTabs<T extends string>({ tabs, value, onChange, tone, idBase }: {
  tabs: { key: T; label: string; icon: ReactNode; count: number }[];
  value: T; onChange: (k: T) => void; tone: RoleTone; idBase: string;
}) {
  const tr = useTr();
  return (
    <div role="tablist" aria-label={tr("Views", "มุมมอง")} onKeyDown={(e) => onTabKeys(e, tabs.map((t) => t.key), value, onChange)}
      className="flex gap-1 rounded-[12px] bg-[#F1F2F5] p-1 dark:bg-muted">
      {tabs.map((t) => {
        const on = t.key === value;
        return (
          <button key={t.key} type="button" role="tab" data-tab={t.key} id={`${idBase}-main-${t.key}`} aria-selected={on} tabIndex={on ? 0 : -1}
            aria-controls={`${idBase}-main-panel`} onClick={() => onChange(t.key)}
            className={cn("inline-flex h-9 items-center justify-center rounded-[9px] px-[14px] text-[14px] font-semibold max-sm:flex-1 max-sm:px-2 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:stroke-[2]",
              on ? ROLE_FILL[tone] : "text-[#6A7181] hover:text-[#151A28] dark:text-muted-foreground dark:hover:text-foreground")}>
            {t.icon}<span className="ml-[7px] whitespace-nowrap">{t.label}</span>
            {t.count > 0 && <MissingCount n={t.count} className="ml-[9px]" />}
          </button>
        );
      })}
    </div>
  );
}

export function TabRow<T extends string>({ tabs, value, onChange, label, idBase, extra }: {
   tabs: { key: T; label: string; count?: number; icon?: ReactNode; error?: boolean; after?: ReactNode }[];
  value: T; onChange: (k: T) => void; label: string; idBase: string; extra?: ReactNode;
}) {
  const edit = useEditInfo();
  const change = (next: T) => {
    onChange(next);
    requestAnimationFrame(() => edit?.body?.scrollTo({ top: 0 }));
  };
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = listRef.current, el = list?.querySelector<HTMLElement>(`[data-tab="${value}"]`);
    if (!list || !el) return;
    const l = el.offsetLeft - list.offsetLeft, r = l + el.offsetWidth;
    if (l < list.scrollLeft) list.scrollLeft = l - 8;
    else if (r > list.scrollLeft + list.clientWidth) list.scrollLeft = r - list.clientWidth + 8;
  }, [value]);
  return (
    <div data-sticky-tabs className="edit-folder-row sticky top-0 z-10 -mx-6 mb-5">
      <div ref={listRef} role="tablist" aria-label={label} onKeyDown={(e) => onTabKeys(e, tabs.map((t) => t.key), value, change)}
        className="edit-folder-list">
        {tabs.map((t) => {
          const on = t.key === value;
          return (
            <button key={t.key} type="button" role="tab" data-tab={t.key} id={`${idBase}-tab-${t.key}`} aria-selected={on} tabIndex={on ? 0 : -1}
              aria-controls={`${idBase}-panel`} onClick={() => change(t.key)}
              className="edit-folder-tab">
               {t.icon}{t.label}
               {t.error && <span aria-label="Required field missing" className="h-[7px] w-[7px] rounded-full bg-destructive" />}
              {!!t.count && <MissingCount n={t.count} />}
              {t.after}
            </button>
          );
        })}
        {extra}
      </div>
    </div>
  );
}

/** Each tab's first row: its heading on the left, the view's button on the right. */
export function TabHead({ title, children, line }: { title: string; children?: ReactNode; line?: ReactNode }) {
  return (
    <div className="mb-[10px]">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-[10px]">
        <h3 className="text-[15px] font-semibold text-[#151A28] dark:text-foreground">{title}</h3>
        {children}
      </div>
      {line}
    </div>
  );
}

/** Equal-width fields shared by all profile editors; stack without empty tracks on phones. */
export function CompactFields({ children, two = false, className }: { children: ReactNode; two?: boolean; className?: string }) {
  return <AlignedRow data-compact-fields className={cn("grid min-w-0 items-start gap-4 [&>*]:min-w-0", two ? "sm:grid-cols-2" : "sm:grid-cols-3", className)}>{children}</AlignedRow>;
}

/**
 * Shared row rule for any custom field grid: fields that sit side by side start their
 * boxes level, labels wrap naturally, and hints/errors below one box never move another.
 * Fields are grouped by their rendered top, so stacked (phone) layouts keep natural heights.
 */
export function AlignedRow({ children, className, ...rest }: { children: ReactNode; className?: string; "data-compact-fields"?: boolean }) {
  const root = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    let frame = 0;
    const align = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const fields = Array.from(el.children).filter((field): field is HTMLElement => field instanceof HTMLElement);
        const rows: { area: HTMLElement; field: HTMLElement; control: HTMLElement }[] = [];
        for (const field of fields) {
          const label = field.querySelector<HTMLElement>("label, [data-row-label]");
          const control = field.querySelector<HTMLElement>("[data-row-control], input:not([type=hidden]):not(.sr-only), select, textarea, [role=combobox]");
          if (!label || !control || label.contains(control)) continue;
          let area: HTMLElement = label;
          while (area.parentElement && area.parentElement !== field && !area.parentElement.contains(control)) area = area.parentElement;
          if (getComputedStyle(area).display === "inline") area.style.display = "block";
          area.dataset.compactLabelArea = "true";
          area.style.minBlockSize = "";
          rows.push({ area, field, control });
        }
        const groups = new Map<number, typeof rows>();
        for (const row of rows) {
          const top = Math.round(row.field.getBoundingClientRect().top);
          const key = [...groups.keys()].find((k) => Math.abs(k - top) <= 1) ?? top;
          groups.set(key, [...(groups.get(key) ?? []), row]);
        }
        for (const group of groups.values()) {
          if (group.length < 2) continue;
          const heights = alignedLabelAreaHeights(group.map(({ area, field, control }) => ({
            controlOffset: control.getBoundingClientRect().top - field.getBoundingClientRect().top,
            labelAreaOffset: area.getBoundingClientRect().top - field.getBoundingClientRect().top,
            labelAreaHeight: area.getBoundingClientRect().height,
          })));
          group.forEach(({ area }, index) => {
            const height = heights[index];
            if (height != null) area.style.minBlockSize = `${height}px`;
          });
        }
      });
    };
    const observer = new ResizeObserver(align);
    observer.observe(el);
    Array.from(el.children).forEach((field) => observer.observe(field));
    const mutations = new MutationObserver(align);
    mutations.observe(el, { subtree: true, childList: true, characterData: true });
    void document.fonts?.ready.then(align);
    align();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
      el.querySelectorAll<HTMLElement>("[data-compact-label-area]").forEach((area) => {
        area.style.minBlockSize = "";
        delete area.dataset.compactLabelArea;
      });
    };
  }, []);

  return <div ref={root} {...rest} className={className}>{children}</div>;
}
