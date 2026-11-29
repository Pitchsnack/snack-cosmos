/**
 * The setup wizards' sector question: 16 business-type tiles, kind chips for
 * Manufacturing / Construction, the result box, and the SET picker under Other.
 * Seller = one (radio group); buyer / advisor = up to 5 types (toggle buttons).
 */
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  Bed, Briefcase, Building2, Car, Check, CircleAlert, CircleEllipsis, CookingPot, Factory, GraduationCap, HardHat,
  ChevronRight, Laptop, Package, ShoppingBag, Sprout, Stethoscope, TriangleAlert, Truck, Utensils, type LucideIcon,
} from "lucide-react";
import { SetSectorPicker } from "@/components/common/set-sector-picker";
import { useTranslation, tr } from "@/i18n/language";
import { sectorGroupOf } from "@/lib/sectors";
import {
  BIZ_TYPES, KINDS, hasKinds, pickSector, pickTags, type SectorPick, type SectorPicks, type TypeKey,
} from "@/lib/business-types";
import { cn } from "@/lib/utils";
import {
  OWN_KIND, OWN_MAX, PENCIL_ART, answerComplete, answerSector, answerTags, kindsTable, normAnswer, withoutSectorTag, type SectorAnswer, type TagLists,
} from "@/lib/sector-answer";

const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, bed: Bed, factory: Factory, "shopping-bag": ShoppingBag, package: Package, "hard-hat": HardHat,
  sprout: Sprout, "cooking-pot": CookingPot, truck: Truck, stethoscope: Stethoscope, briefcase: Briefcase, laptop: Laptop,
  "building-2": Building2, "graduation-cap": GraduationCap, car: Car, "circle-ellipsis": CircleEllipsis,
};

/** The type's tile icon (used by the locked Sector tag chip). */
export function TypeIcon({ type, className }: { type: string; className?: string }) {
  const t = BIZ_TYPES.find((x) => x.key === type);
  const Icon = t ? ICONS[t.icon] : undefined;
  return Icon ? <Icon aria-hidden className={className} /> : null;
}

const ring = "outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]";
const tileCls = (on: boolean) => cn("flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[12px] px-2 py-3 text-center", ring,
  on ? "border-[1.5px] border-[#1E2A4A] bg-[#F3F5F9] text-[#1E2A4A] dark:border-[#4A5CA6] dark:bg-[#1B2238] dark:text-[#C9D5F0]"
    : "border border-[#DCDFE5] bg-white text-[#374151] hover:bg-[#F6F7F9] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted");
const chipCls = (on: boolean) => cn("inline-flex h-[38px] items-center gap-1.5 rounded-full px-[14px] text-[14px]", ring,
  on ? "border-[1.5px] border-[#1E2A4A] bg-[#F3F5F9] font-semibold text-[#1E2A4A] dark:border-[#4A5CA6] dark:bg-[#1B2238] dark:text-[#C9D5F0]"
    : "border border-[#DCDFE5] bg-white text-[#151A28] hover:bg-[#F6F7F9] dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted");
const boxCls = "mt-[22px] rounded-[12px] border border-[#D6E7FC] bg-[#F4F9FF] px-4 py-[14px] dark:border-[#2B4763] dark:bg-[#16283A]";
const linkCls = "text-[13.5px] font-semibold text-[#1E2A4A] underline underline-offset-2 dark:text-[#C9D5F0]";

function useL() {
  const { language } = useTranslation();
  return (en: string, th: string) => (language === "th" ? th : en);
}

function Tile({ t, on, kind, more, ...rest }: { t: (typeof BIZ_TYPES)[number]; on: boolean; kind?: string | null; more?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const L = useL();
  const Icon = ICONS[t.icon]!;
  return (
    <button type="button" {...rest} className={cn(tileCls(on), more && "relative")}>
      <Icon aria-hidden className="h-6 w-6" strokeWidth={1.8} />
      <span className={cn("text-[13.5px] leading-[1.3]", on ? "font-semibold" : "font-medium")}>{L(t.label, t.th)}</span>
      {kind && <span className="-mt-1 text-[11.5px] font-medium text-[#1D4ED8] opacity-90">{kind}</span>}
      {more && <ChevronRight aria-hidden className="absolute bottom-[6px] right-[7px] h-3 w-3 text-[#9CA3AF]" strokeWidth={2.4} />}
    </button>
  );
}

function Err({ m }: { m: string | null }) {
  if (!m) return null;
  return <p className="mt-2 flex items-center gap-1.5 text-[13px] text-[#B42318]"><CircleAlert className="h-[15px] w-[15px]" />{m}</p>;
}

/** Arrow keys move and pick inside a radio group of buttons. */
function radioKeys(e: KeyboardEvent, i: number, n: number, pick: (j: number) => void, root: HTMLElement | null) {
  const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  const j = (i + d + n) % n;
  pick(j);
  root?.querySelectorAll<HTMLElement>("[role=radio]")[j]?.focus();
}

/* ================================ Seller ================================ */

/** Shared counts for the box's two tag rows: the seller's other tags in each list. */
export type SellerTagContext = { lists?: TagLists; where: "setup" | "edit" };

const tagChip = "inline-flex h-[26px] items-center rounded-full border border-[#BFD7F7] bg-white px-[10px] text-[12.5px] font-semibold text-[#1E3A8A] dark:border-[#2B4763] dark:bg-card dark:text-[#C9D5F0]";

export function SellerTypeQuestion({ pick, sector, onChange, error, tags }: {
  pick: SectorPick | null; sector: string | null; onChange: (pick: SectorPick | null, sector: string | null) => void; error?: string | null;
  /** The seller's current tag lists (for "{n} of 5 tags") and where the question shows. */
  tags?: SellerTagContext;
}) {
  const L = useL();
  const given = pickSector(pick);
  const [all, setAll] = useState(() => !!pick && (pick.type === "other" || (!!sector && given !== sector)) || (!pick && !!sector));
  const effPick: SectorPick | null = pick ?? (sector ? { type: "other" } : null);
  const tilesRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<TypeKey | null>(null);
  const answer = normAnswer(effPick);
  const ans = answerTags(answer);

  const pickType = (t: TypeKey) => {
    if (t !== "other") { setOpen(t); return; }
    const p: SectorPick = { type: t };
    setAll(true);
    onChange(p, pickSector(p));
  };
  const choose = (p: SectorPick) => { setAll(false); setOpen(null); onChange(p, answerSector(p) ?? pickSector(p)); };
  const tIdx = Math.max(0, BIZ_TYPES.findIndex((t) => t.key === effPick?.type));
  const count = (field: "product" | "market") => {
    const l = tags?.lists; if (!l) return 1;
    const en = field === "product" ? l.p : l.m, th = field === "product" ? l.pTh : l.mTh;
    return Math.max(withoutSectorTag(en, answer, field).length, withoutSectorTag(th, answer, field).length) + 1;
  };
  const more = tags?.where === "edit" ? "" : L(" · add more on the Website step", " · เพิ่มได้อีกในขั้นตอนเว็บไซต์");

  return (
    <div>
      <div ref={tilesRef} role="radiogroup" aria-label={L("What your business does", "ธุรกิจของท่านทำอะไร")} className="grid grid-cols-4 gap-[10px] max-[599px]:grid-cols-2">
        {BIZ_TYPES.map((t, i) => {
          const on = effPick?.type === t.key && (t.key === "other" || answerComplete(answer) || !!given);
          const kindTxt = on && effPick?.type === t.key && ans ? L(ans.product[0], ans.product[1]) : null;
          return <Tile key={t.key} t={t} on={on} role="radio" aria-checked={on} tabIndex={i === tIdx ? 0 : -1} data-type={t.key}
            kind={kindTxt} more={t.key !== "other"}
            onClick={() => pickType(t.key)} onKeyDown={(e) => radioKeys(e, i, BIZ_TYPES.length, () => {}, tilesRef.current)} />;
        })}
      </div>
      <Err m={error ?? null} />

      {all && (
        <div className="mt-[22px]">
          <div className="mb-[10px] flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-[#151A28] dark:text-foreground">{L("Pick from all sectors", "เลือกจากทุกกลุ่มอุตสาหกรรม")}</span>
            {effPick?.type !== "other" && (
              <button type="button" className={linkCls} onClick={() => { setAll(false); onChange(effPick, answerSector(normAnswer(effPick)) ?? pickSector(effPick)); }}>
                {L("Back to the short list", "กลับไปที่รายการสั้น")}
              </button>
            )}
          </div>
          <SetSectorPicker mode="single" focusOnMount value={sector ? [sector] : []} onChange={(v) => onChange(effPick, v[0] ?? null)} />
        </div>
      )}

      {sector && (
        <div role="status" className="btq-box mt-[22px] overflow-hidden rounded-[12px] border border-[#D6E7FC] bg-[#F4F9FF] dark:border-[#2B4763] dark:bg-[#16283A]">
          <div className="flex items-start gap-3 px-4 py-[14px]">
            <span className="btq-ok grid h-5 w-5 flex-none place-items-center rounded-full bg-[#15803D] text-white"><Check className="h-3 w-3" strokeWidth={3.2} /></span>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="btq-title text-[13px] font-semibold text-[#434A5C] dark:text-muted-foreground">{L("Industry Sector", "ธุรกิจของท่านอยู่ในกลุ่มอุตสาหกรรม")}</div>
              <div className="btq-sector text-[14px] font-bold text-[#151A28] dark:text-foreground">
                {tr(sectorGroupOf(sector) ?? "")} <span className="inline-block">({tr(sector)})</span>
              </div>
              {ans && !all && (
                <div className="!mt-[10px] space-y-[6px] border-t border-[#DCE8F8] pt-[10px] text-[12.5px] text-[#4B5563] dark:border-[#2B4763] dark:text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">{L("Added to your Product & Service tags:", "เพิ่มในแท็กสินค้าและบริการแล้ว:")}<span className={tagChip}>{L(ans.product[0], ans.product[1])}</span>
                    <span className="text-[#6B7280]">{L(`${count("product")} of 5 tags`, `${count("product")} จาก 5 แท็ก`)}{more}</span></div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">{L("Added to your Market Tags:", "เพิ่มในแท็กตลาดแล้ว:")}<span className={tagChip}>{L(ans.market[0], ans.market[1])}</span>
                    <span className="text-[#6B7280]">{L(`${count("market")} of 5 tags`, `${count("market")} จาก 5 แท็ก`)}{more}</span></div>
                </div>
              )}
            </div>
            {ans && !all && (
              <button type="button" onClick={() => setOpen(effPick!.type)} className="flex-none text-[13px] font-semibold text-[#2563EB] outline-none hover:underline focus-visible:underline">{L("Change", "เปลี่ยน")}</button>
            )}
          </div>
          {!all && (
            <button type="button" onClick={() => setAll(true)}
              className="btq-row flex min-h-[46px] w-full items-center justify-between gap-3 rounded-b-[11px] border-t border-[#D6E7FC] bg-white px-4 text-left text-[13.5px] font-semibold text-[#1E2A4A] outline-none hover:bg-[#F6F7F9] focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-[#2563EB] dark:border-[#2B4763] dark:bg-card dark:text-[#C9D5F0] dark:hover:bg-muted">
              {L("Not right? Pick from all sectors", "ไม่ตรง? เลือกจากทุกกลุ่มอุตสาหกรรม")}
              <ChevronRight aria-hidden className="h-[18px] w-[18px] flex-none" />
            </button>
          )}
        </div>
      )}

      {open && <KindsDialog type={open} current={effPick?.type === open ? answer : null} onClose={() => setOpen(null)} onPick={choose} />}
    </div>
  );
}

/** The kinds pop-up for one of the 15 types: illustrated tiles, one pick, and the last tile's own words. */
export function KindsDialog({ type, current, onClose, onPick }: {
  type: TypeKey; current: SectorAnswer | null; onClose: () => void; onPick: (p: SectorPick) => void;
}) {
  const L = useL();
  const table = kindsTable(type)!;
  const t = BIZ_TYPES.find((x) => x.key === type)!;
  const Icon = ICONS[t.icon]!;
  const [sel, setSel] = useState<string | null>(current?.kind ?? null);
  const [ownOpen, setOwnOpen] = useState(current?.kind === OWN_KIND);
  const [words, setWords] = useState(current?.own ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const firstRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  useEffect(() => { if (ownOpen) inputRef.current?.focus(); }, [ownOpen]);
  const fixed = answerSector({ type }) ;
  const footer = type === "manufacturing" ? L("Not listed? Pick Other on the list.", "ไม่มีในรายการ? เลือก “อื่น ๆ” ในรายการประเภทธุรกิจ")
    : type === "construction" ? L("Not listed? Pick Others and describe it.", "ไม่มีในรายการ? เลือก “อื่น ๆ” แล้วอธิบายสั้น ๆ")
    : fixed ? L(`The sector for buyers stays ${sectorGroupOf(fixed) ?? ""} › ${fixed}.`, `กลุ่มอุตสาหกรรมที่ผู้ซื้อเห็นยังคงเป็น ${tr(sectorGroupOf(fixed) ?? "")} › ${tr(fixed)}`) : "";
  const pickKind = (k: string) => {
    setSel(k); setOwnOpen(false);
    timer.current = window.setTimeout(() => onPick({ type, kind: k }), 220);
  };
  const addOwn = () => {
    const w = words.trim().slice(0, OWN_MAX);
    if (!w) { toast(L("Type a few words first.", "กรุณาพิมพ์ข้อความสั้น ๆ ก่อน")); inputRef.current?.focus(); return; }
    onPick({ type, kind: OWN_KIND, own: w });
  };
  const tile = (on: boolean) => cn("kd-tile relative flex min-h-[116px] flex-col items-center rounded-[14px] border px-2 pb-[10px] pt-3 text-center outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]",
    on ? "border-[#93C5FD] bg-[#F4F9FF] text-[#1D4ED8] ring-[3px] ring-[rgba(147,197,253,.35)]" : "border-[#E3E6EC] bg-white text-[#151A28] hover:border-[#C9CED8] hover:bg-[#FBFCFE] dark:border-border dark:bg-card dark:text-foreground");
  const badge = <span aria-hidden className="absolute right-[7px] top-[7px] grid h-4 w-4 place-items-center rounded-full bg-[#2563EB] text-white"><Check className="h-[10px] w-[10px]" strokeWidth={3.2} /></span>;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent aria-describedby={undefined}
        onOpenAutoFocus={(e) => { e.preventDefault(); (document.querySelector<HTMLElement>(".kd-grid [aria-pressed=true]") ?? firstRef.current)?.focus(); }}
        className="kd-box flex max-h-[calc(100vh-32px)] w-[min(600px,calc(100%-32px))] max-w-none flex-col gap-0 overflow-y-auto rounded-[16px] border-0 bg-white px-[22px] pb-[18px] pt-[22px] shadow-[0_24px_60px_-16px_rgba(15,23,42,.45)] dark:bg-card max-[560px]:bottom-2 max-[560px]:left-2 max-[560px]:right-2 max-[560px]:top-auto max-[560px]:w-auto max-[560px]:translate-x-0 max-[560px]:translate-y-0 max-[560px]:max-h-[calc(100vh-16px)] max-[560px]:rounded-[16px_16px_12px_12px]">
        <div className="flex items-center gap-2 pr-8">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[8px] border border-[#D6E7FC] bg-[#F4F9FF] text-[#1D4ED8]"><Icon aria-hidden className="h-4 w-4" /></span>
          <span className="text-[12.5px] font-semibold text-[#6B7280]">{L(table.header[0], table.header[1])}</span>
        </div>
        <DialogTitle className="mt-[10px] font-['Noto_Serif_Thai',serif] text-[22px] font-semibold leading-[1.3] tracking-normal text-[#151A28] dark:text-foreground">{L(table.q[0], table.q[1])}</DialogTitle>
        <p className="mb-[14px] mt-[2px] text-[13.5px] text-[#4B5563] dark:text-muted-foreground">{L("Pick the closest match. It's added to your Product & Service tags.", "เลือกข้อที่ใกล้เคียงที่สุด ระบบจะเพิ่มเป็นแท็กสินค้าและบริการของท่าน")}</p>
        <div className="kd-grid grid grid-cols-3 gap-[10px] max-[560px]:grid-cols-2" data-kinds={type}>
          {table.kinds.map((k, i) => {
            const on = sel === k.key;
            return <button key={k.key} ref={i === 0 ? firstRef : undefined} type="button" aria-pressed={on} data-kind={k.key} className={tile(on)} onClick={() => pickKind(k.key)}>
              {on && badge}
              <span aria-hidden className="h-16 w-16 [&>svg]:h-16 [&>svg]:w-16" dangerouslySetInnerHTML={{ __html: k.art }} />
              <span className="mt-2 text-[13px] font-semibold leading-[1.25]">{L(k.label, k.th)}</span>
            </button>;
          })}
          {table.own && (() => {
            const on = sel === OWN_KIND;
            return <button type="button" aria-pressed={on} aria-expanded={ownOpen} data-kind="own" className={tile(on)} onClick={() => setOwnOpen((v) => !v)}>
              {on && badge}
              <span aria-hidden className="h-16 w-16 [&>svg]:h-16 [&>svg]:w-16" dangerouslySetInnerHTML={{ __html: PENCIL_ART }} />
              <span className="mt-2 text-[13px] font-semibold leading-[1.25]">{on && current?.own ? current.own : L(table.own.label[0], table.own.label[1])}</span>
            </button>;
          })()}
        </div>
        {table.own && ownOpen && (
          <div className="mt-3 rounded-[12px] border border-[#D6E7FC] bg-[#F8FBFF] p-3 dark:border-[#2B4763] dark:bg-[#16283A]">
            <label htmlFor="kd-own" className="text-[13px] font-semibold text-[#151A28] dark:text-foreground">{L(table.own.ask[0], table.own.ask[1])}</label>
            <div className="mt-[6px] flex gap-2">
              <input id="kd-own" ref={inputRef} value={words} maxLength={OWN_MAX} placeholder={L(table.own.ph[0], table.own.ph[1])}
                onChange={(e) => setWords(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addOwn(); } }}
                className="h-10 min-w-0 flex-1 rounded-[10px] border border-[#CBD5E1] bg-white px-3 text-[14px] outline-none focus-visible:border-[#2563EB] dark:bg-background" />
              <button type="button" onClick={addOwn} className="h-10 rounded-[10px] bg-[#16202C] px-4 font-semibold text-white">{L("Add", "เพิ่ม")}</button>
            </div>
            <p className="mt-[6px] text-[12px] text-[#6B7280]">{L("Up to 40 characters. It's saved as one of your Product & Service tags.", "ไม่เกิน 40 ตัวอักษร ระบบจะบันทึกเป็นแท็กสินค้าและบริการหนึ่งรายการ")}</p>
          </div>
        )}
        <div className="mt-[14px] flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-[#EEF0F3] pt-3 dark:border-border">
          <span className="text-[12.5px] text-[#6B7280]">{footer}</span>
          <button type="button" onClick={onClose} className="text-[13px] font-semibold text-[#2563EB] hover:underline">{L("Back to the list", "กลับไปที่รายการ")}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ============================ Buyer / advisor ============================ */

export type ManyWords = {
  agnosticLine: string; note?: string; above: string; kindsNone: string; boxTitle: string;
};

export function buyerWords(L: (en: string, th: string) => string): ManyWords {
  return {
    agnosticLine: L("We look at every industry", "เราพิจารณาทุกอุตสาหกรรม"),
    note: L("Sellers may avoid sector-agnostic investors because there's no clear focus. Picking up to 5 types of business helps the right sellers find you.",
      "ผู้ขายอาจหลีกเลี่ยงนักลงทุนที่ไม่จำกัดกลุ่มอุตสาหกรรม เพราะไม่มีจุดเน้นที่ชัดเจน การเลือกประเภทธุรกิจได้สูงสุด 5 ประเภทช่วยให้ผู้ขายที่ใช่พบท่าน"),
    above: L("Or pick the types of business you invest in", "หรือเลือกประเภทธุรกิจที่ท่านลงทุน"),
    kindsNone: L("Optional. With none picked, we match you with every kind.", "ไม่บังคับ หากไม่เลือก เราจะจับคู่ท่านกับทุกประเภท"),
    boxTitle: L("Sectors we'll match you with", "กลุ่มอุตสาหกรรมที่เราจะจับคู่ให้ท่าน"),
  };
}
export function advisorWords(L: (en: string, th: string) => string): ManyWords {
  return {
    agnosticLine: L("We work across every industry", "เราทำงานในทุกอุตสาหกรรม"),
    above: L("Or pick the types of business you know best", "หรือเลือกประเภทธุรกิจที่ท่านเชี่ยวชาญ"),
    kindsNone: L("Optional. With none picked, your card shows every kind.", "ไม่บังคับ หากไม่เลือก การ์ดของท่านจะแสดงทุกประเภท"),
    boxTitle: L("Sectors on your card", "กลุ่มอุตสาหกรรมบนการ์ดของท่าน"),
  };
}
export { useL };

/** Continue's rule for buyer / advisor: null = valid. */
export function manyError(picks: SectorPicks, agnostic: boolean, L: (en: string, th: string) => string): string | null {
  if (agnostic) return null;
  if (!picks.types.length) return L("Pick at least one type of business, or Sector agnostic.", "เลือกประเภทธุรกิจอย่างน้อย 1 ประเภท หรือไม่จำกัดกลุ่มอุตสาหกรรม");
  if (picks.types.includes("other") && !picks.other.length) return L("Tick at least one sector under Other.", "เลือกอย่างน้อย 1 กลุ่มอุตสาหกรรมใต้ อื่น ๆ");
  return null;
}

export function ManyTypeQuestion({ picks, agnostic, onChange, words, error, max = 5 }: {
  picks: SectorPicks; agnostic: boolean; onChange: (picks: SectorPicks, agnostic: boolean) => void; words: ManyWords; error?: string | null; max?: number;
}) {
  const L = useL();
  const n = picks.types.length;
  const toggleType = (t: TypeKey) => {
    if (picks.types.includes(t)) {
      const kinds = { ...picks.kinds };
      if (hasKinds(t)) delete kinds[t];
      onChange({ types: picks.types.filter((x) => x !== t), kinds, other: t === "other" ? [] : picks.other }, false);
      return;
    }
    if (n >= max) return;
    onChange({ ...picks, types: [...picks.types, t] }, false);
  };
  const toggleKind = (t: "manufacturing" | "construction", k: string) => {
    const cur = picks.kinds[t] ?? [];
    onChange({ ...picks, kinds: { ...picks.kinds, [t]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } }, false);
  };
  const tags = pickTags(picks);

  return (
    <div>
      <button type="button" aria-pressed={agnostic} onClick={() => onChange(agnostic ? picks : { types: [], kinds: {}, other: [] }, !agnostic)}
        className={cn("flex min-h-[54px] w-full items-center gap-3 rounded-[12px] px-4 py-2 text-left", ring,
          agnostic ? "border-[1.5px] border-[#1E2A4A] bg-[#F3F5F9] dark:border-[#4A5CA6] dark:bg-[#1B2238]" : "border border-[#DCDFE5] bg-white dark:border-border dark:bg-card")}>
        <span className={cn("grid h-[18px] w-[18px] flex-none place-items-center rounded-[5px] text-white",
          agnostic ? "bg-[#1E2A4A] dark:bg-[#4A5CA6]" : "border-[1.5px] border-[#B8BEC9] dark:border-[#3A4158]")}>{agnostic && <Check className="h-3 w-3" strokeWidth={3} />}</span>
        <span>
          <span className={cn("block text-[16px] text-[#151A28] dark:text-foreground", agnostic ? "font-semibold" : "font-medium")}>{tr("Sector agnostic")}</span>
          <span className="text-[13px] text-[#6B7280] dark:text-muted-foreground">{words.agnosticLine}</span>
        </span>
      </button>
      {agnostic && words.note && (
        <p className="mt-[10px] flex items-start gap-2 rounded-[10px] border border-[#F3D9A6] bg-[#FFF4E0] px-3 py-[10px] text-[13px] text-[#8A5A06] dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <TriangleAlert className="mt-0.5 h-[15px] w-[15px] flex-none" />{words.note}
        </p>
      )}

      <div className="mt-[18px] text-[13px] font-semibold text-[#6B7280] dark:text-muted-foreground">{words.above}</div>
      <div role="group" aria-label={L("Types of business", "ประเภทธุรกิจ")} className="mt-[10px] grid grid-cols-4 gap-[10px] max-[599px]:grid-cols-2">
        {BIZ_TYPES.map((t) => <Tile key={t.key} t={t} on={picks.types.includes(t.key)} aria-pressed={picks.types.includes(t.key)} onClick={() => toggleType(t.key)} />)}
      </div>
      <p className={cn("mt-[10px] text-[13px]", !agnostic && n >= max ? "text-[#B45309]" : "text-[#6B7280] dark:text-muted-foreground")}>
        {agnostic ? L("Sector agnostic: every industry.", "ไม่จำกัดกลุ่มอุตสาหกรรม: ทุกอุตสาหกรรม")
          : n >= max ? L(`${max} of ${max} picked. Untick one to pick another.`, `เลือกแล้ว ${max} จาก ${max} ยกเลิกหนึ่งรายการเพื่อเลือกรายการอื่น`)
          : L(`${n} of ${max} picked`, `เลือกแล้ว ${n} จาก ${max}`)}
      </p>
      <Err m={error ?? null} />

      {picks.types.filter(hasKinds).map((t) => {
        const ks = picks.kinds[t] ?? [];
        return (
          <div key={t} className="mt-5">
            <div className="text-[15px] font-semibold text-[#151A28] dark:text-foreground">
              {t === "manufacturing" ? L("Which kinds of manufacturing?", "การผลิตประเภทใดบ้าง?") : L("Which kinds of construction business?", "ธุรกิจก่อสร้างประเภทใดบ้าง?")}
            </div>
            <div className="mt-[2px] text-[13px] text-[#6B7280] dark:text-muted-foreground">{ks.length ? L("Pick all that apply.", "เลือกทั้งหมดที่ตรงกัน") : words.kindsNone}</div>
            <div className="mt-[10px] flex flex-wrap gap-2">
              {KINDS[t].map((k) => {
                const on = ks.includes(k.key);
                return <button key={k.key} type="button" aria-pressed={on} className={chipCls(on)} onClick={() => toggleKind(t, k.key)}>
                  {on && <Check aria-hidden className="h-[13px] w-[13px]" strokeWidth={3} />}{L(k.label, k.th)}
                </button>;
              })}
            </div>
          </div>
        );
      })}

      {picks.types.includes("other") && (
        <div className="mt-5">
          <div className="mb-[10px] text-[15px] font-semibold text-[#151A28] dark:text-foreground">{L("Pick from all sectors", "เลือกจากทุกกลุ่มอุตสาหกรรม")}</div>
          <div className="[&>div>div:last-child]:hidden">
            <SetSectorPicker mode="multi" max={999} value={picks.other} onChange={(v) => onChange({ ...picks, other: v }, false)} />
          </div>
        </div>
      )}

      {(agnostic || tags.length > 0) && (
        <div role="status" className={boxCls}>
          <div className="text-[13px] font-semibold text-[#434A5C] dark:text-muted-foreground">{words.boxTitle}</div>
          {agnostic ? <div className="mt-1 text-[16px] font-bold text-[#151A28] dark:text-foreground">{L("Every sector", "ทุกกลุ่มอุตสาหกรรม")}</div> : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <span key={t.label} className="inline-flex min-h-7 items-center rounded-full border border-[#D6E7FC] bg-white px-[10px] py-[3px] text-[13px] font-semibold leading-[1.35] text-[#151A28] dark:border-[#2B4763] dark:bg-card dark:text-foreground">
                  {t.broad ? (t.broad === "manufacturing" ? L(`All manufacturing · ${t.sectors.length} sectors`, `การผลิตทั้งหมด · ${t.sectors.length} กลุ่ม`) : L(`All construction · ${t.sectors.length} sectors`, `ก่อสร้างทั้งหมด · ${t.sectors.length} กลุ่ม`))
                    : `${tr(sectorGroupOf(t.sectors[0]) ?? "")} › ${tr(t.sectors[0]!)}`}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
