import { useEligibilityMark } from "@/components/eligibility/eligibility-ui";
import { ProfileViewTabs } from "@/components/my-business/profile-view-tabs";
import { ProfilePanelHead, ProfilePanelIdentity } from "@/components/my-business/profile-panel-head";
import { ShareStartupDialog } from "@/components/startups/share-startup-dialog";
import { FavoriteToggle } from "@/components/startups/favorite-toggle";
import { setupText } from "@/i18n/language";
import { tr } from "@/i18n/language";
import { OwnerHandoverBox } from "@/components/handover/owner-check";
import { useStartup } from "@/hooks/use-startup";
import { LogoPhotoAlert } from "@/components/my-business/missing-info";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Check, ChevronDown, Eye, EyeOff, Lock, MoreVertical, Pencil, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { StartupListItem } from "@/lib/startups.functions";
import { StartupDetailPanel } from "@/components/startups/startup-detail-panel";
import { StartupCard } from "@/components/startups/startup-card";
import { HiddenProfileTab } from "@/components/hidden-profile/hidden-profile-tab";
import { SellerEditPopup, useOpenSellerEdit } from "@/components/my-business/seller-edit-popup";
import { useEntryFacts, useHiddenProfile, useHiddenProfileActions } from "@/hooks/use-hidden-profiles";
import { useHasFinancials } from "@/hooks/use-has-financials";
import type { HiddenProfileRow } from "@/lib/hidden-profile";
import { provinceOnly, type ListingSource } from "@/lib/public-listing";
import { useIsMobile } from "@/hooks/use-mobile";
import { ApprovalFooter, ApprovedChip } from "@/components/my-business/approval-bits";
import { PostOnlineBox, requestPostOnline } from "@/components/my-business/post-online-banner";
import { cn } from "@/lib/utils";
import { SectionEditLink } from "@/components/common/edit-section";
import { useAdminReview } from "@/components/my-business/admin-review-context";
import { SellerOwnerCardData } from "@/components/my-business/seller-owner-card";
import { DropdownMenuCheckboxItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { CompanyMenu, DraftCompanyPanel } from "@/components/common/company-menu";
import { DeleteDraftDialog, DeleteDraftMenuItem, useDraftDeleteState } from "@/components/common/delete-draft";
import { SellerSetupBanner, useSellerSetup } from "@/components/my-business/signup-welcome";
import { ReportOffers, ReportHeaderAction } from "@/components/my-business/report-offers";
import {useReportPrices} from '@/hooks/use-report-prices';

import { CompanyScrollLayout } from "./company-scroll-layout";
import { sellerDescriptionTagsDone, sellerHeadlineDone } from "@/lib/profile-completeness";

type View = "public" | "private";

/* ------------------------------ Completeness ------------------------------ */

type ItemKey = "desc" | "logo" | "fin" | "valuation" | "terms" | "hidden" | "people";
type Item = { key: ItemKey; label: string; weight: number; required: boolean; done: boolean };

function useCompleteness(s: StartupListItem) {
  const reportPrice=useReportPrices();
  const row = s.setup_profile;
  const { hasData } = useHasFinancials(s.id);
  const items: Item[] = [
    { key: "desc", label: "Description & tags", weight: 20, required: false, done: sellerDescriptionTagsDone(s) },
    { key: "logo", label: "Logo & photos", weight: 20, required: false, done: !!s.logo_signed_url && !!s.tile_image_signed_url },
    { key: "fin", label: `Verified financial report ${reportPrice("financials")}`, weight: 0, required: false, done: false },
    { key: "valuation", label: `Estimated valuation ${reportPrice("valuation")}`, weight: 0, required: false, done: false },
    { key: "terms", label: "Deal terms", weight: 20, required: true, done: !!row && !!row.deal_type && !!row.owner_stays },
    { key: "hidden", label: "Public headline", weight: 25, required: true, done: sellerHeadlineDone(row) },
    { key: "people", label: "Founders", weight: 15, required: false, done: s.founder_names.length > 0 },
  ];
  const pct = items.reduce((a, i) => a + (i.done ? i.weight : 0), 0);
  return { items, pct, missingRequired: items.filter((i) => i.required && !i.done).length, hasData };
}

export function Ring({ pct, size, stroke = 5, done }: { pct: number; size: number; stroke?: number; done?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round"
          className={done ? "stroke-emerald-600" : "stroke-profile"} strokeDasharray={c} strokeDashoffset={c * (1 - pct / 100)} />
      </svg>
      {size > 30 && <span className="absolute inset-0 grid place-items-center text-[10.5px] font-bold text-profile">{pct}%</span>}
    </div>
  );
}

const HELP: Record<ItemKey, { cta: string; link: string; help: string }> = {
  fin: { cta: "Verified financial report", link: "View →", help: "Optional analyst-verified FY23–25 report, available to buyers after the NDA." },
  valuation: { cta: "Estimated valuation", link: "View →", help: "Optional independent valuation, after the verified financial report." },
  terms: { cta: "Set deal terms", link: "Set →", help: "Stake, deal type and asking price shown in your public view." },
  hidden: { cta: "Write public headline", link: "Write →", help: "One line buyers read first. No company or product names." },
  desc: { cta: "Add description", link: "Add →", help: "A short description and tags for your company." },
  logo: { cta: "Add logo & photos", link: "Add →", help: "Shown only after you approve an NDA." },
  people: { cta: "Add founders", link: "Add →", help: "Founder names, shown after the NDA." },
};

function ProgressPill({ s, onItem }: { s: StartupListItem; onItem: (k: ItemKey) => void }) {
  const { items, pct, missingRequired, hasData } = useCompleteness(s);
  const [open, setOpen] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const full = pct >= 100;
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  const req = items.filter((i) => i.required && !i.done);
  const next = req[0] ?? items.find((i) => !i.done && i.key !== "fin" && i.key !== "valuation");
  const restReq = req.filter((i) => i !== next);
  const recommended = items.filter((i) => i.key === "fin" || i.key === "valuation");
  const opt = items.filter((i) => !i.required && !i.done && i !== next && !recommended.includes(i));
  const done = items.filter((i) => i.done && !recommended.includes(i));
  const go = (k: ItemKey) => { setOpen(false); onItem(k); };

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={`Profile setup: ${missingRequired} required item${missingRequired === 1 ? "" : "s"} left`}
        className={cn(
          "inline-flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[13px] font-bold transition-shadow",
          full ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400"
            : "border-profile-line bg-profile-soft text-profile",
          open && !full && "border-profile/60 shadow-[0_0_0_3px_var(--profile-line)]",
        )}
      >
        {full ? <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-emerald-600 text-primary-foreground"><Check className="h-3.5 w-3.5" /></span> : <Ring pct={pct} size={26} stroke={4} />}
        {pct}%
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[360px] max-w-[calc(100vw-2rem)] rounded-[14px] border border-border bg-card p-4 text-left shadow-xl">
          <div className="flex items-center justify-between text-[14px] font-bold"><span>{setupText("Profile setup")}</span><span className="text-profile">{pct}%</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", full ? "bg-emerald-600" : "bg-profile")} style={{ width: `${pct}%` }} /></div>
          {!full && <p className="mt-1.5 text-[12px] text-muted-foreground">{setupText(`${missingRequired} required item${missingRequired === 1 ? "" : "s"} before you can submit`)}</p>}

          {!full && next && (
            <div className="mt-3 rounded-[10px] border border-profile-line bg-profile-soft p-3">
              <div className="text-[10.5px] font-bold uppercase tracking-wider text-profile">{setupText("Next step")}</div>
              <div className="mt-1 text-[13.5px] font-bold">{setupText(HELP[next.key].cta)}</div>
              <p className="mt-0.5 text-[12px] text-muted-foreground">{setupText(HELP[next.key].help)}</p>
              <button type="button" onClick={() => go(next.key)} className="mt-2 inline-flex h-8 items-center rounded-lg bg-profile px-3 text-[12.5px] font-semibold text-primary-foreground hover:opacity-90">{setupText(HELP[next.key].cta)}</button>
            </div>
          )}

          {!full && restReq.length > 0 && (
            <Group title={setupText("Required")}>
              {restReq.map((i) => <Row key={i.key} label={i.label} link={HELP[i.key].link} onClick={() => go(i.key)} circle="solid" />)}
            </Group>
          )}
          <Group title={setupText("Recommended")}>
            {recommended.map((i) => <Row key={i.key} label={i.label} link="View →" onClick={() => go(i.key)} circle="dashed" />)}
          </Group>
          {hasData && <p className="mt-1 text-[11px] text-muted-foreground">{setupText("Your own figures: Provided by seller, not verified.")}</p>}
          {!full && opt.length > 0 && (
            <Group title={setupText("Optional")}>
              {opt.map((i) => <Row key={i.key} label={i.label} link={HELP[i.key].link} onClick={() => go(i.key)} circle="dashed" />)}
            </Group>
          )}
          {done.length > 0 && (
            <div className="mt-3">
              {!full && (
                <button type="button" onClick={() => setShowDone((v) => !v)} className="inline-flex items-center gap-1 text-[12px] font-semibold text-muted-foreground">
                  {setupText(`${done.length} completed`)} <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showDone && "rotate-180")} />
                </button>
              )}
              {(showDone || full) && (
                <div className="mt-1.5 space-y-1">
                  {done.map((i) => (
                    <button key={i.key} type="button" onClick={() => go(i.key)} className="flex w-full items-center gap-2 py-1 text-left text-[12.5px] text-muted-foreground">
                      <Check className="h-4 w-4 text-emerald-600" />{i.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          <p className="mt-3 border-t border-border pt-2 text-[11.5px] text-muted-foreground">{setupText("Complete profiles get more NDA requests.")}</p>
        </div>
      )}
    </div>
  );
}

export function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-3">
      <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground">{setupText(title)}</div>
      {children}
    </div>
  );
}

export function Row({ label, link, onClick, circle }: { label: string; link: string; onClick: () => void; circle: "solid" | "dashed" }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-2 py-1.5 text-left text-[13px]">
      <span className={cn("h-4 w-4 shrink-0 rounded-full border-2 border-muted-foreground/40", circle === "dashed" && "border-dashed")} />
      <span className="flex-1">{setupText(label)}</span>
      <span className="text-[12.5px] font-semibold text-profile">{setupText(link)}</span>
    </button>
  );
}

/* --------------------------- Left: tabbed card ---------------------------- */

export function FolderTab({ active, open, side, icon, title, sub, tone, onClick, controls, tabRef, compactNarrow, locked }: {
  active: boolean; open?: boolean; side: "left" | "right"; icon: React.ReactNode; title: string; sub: string; tone: "indigo" | "green"; onClick: () => void;
  /** Optional a11y wiring (Favourites): the panel id, and roving focus. */
  controls?: string; tabRef?: (el: HTMLButtonElement | null) => void;
  /** Tighter front-tab padding inside an @container narrower than 340px. */
  compactNarrow?: boolean;
  /** Greyed-out, inert tab (Exclusive view before an approved NDA): shows its sub line behind. */
  locked?: boolean;
}) {
  return (
    <button
      type="button"
      role="tab"
      ref={tabRef}
      aria-selected={active}
      aria-controls={controls}
      tabIndex={controls ? (active ? 0 : -1) : undefined}
      aria-disabled={locked || undefined}
      data-locked={locked || undefined}
      title={locked ? sub : undefined}
      onClick={locked ? (e) => { e.preventDefault(); e.stopPropagation(); } : onClick}
      onKeyDown={locked ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); } } : undefined}
      className={cn(
        "absolute flex items-center overflow-hidden rounded-t-[12px] border border-b-0 text-left transition-[width,height,background-color] duration-200 ease-in-out",
        side === "left" ? "left-0" : "right-0",
        active
          ? cn("bottom-[-1px] z-[2] h-[59px] w-[56%] gap-2.5 bg-card px-4 text-foreground",
              compactNarrow && "@max-[340px]:gap-2 @max-[340px]:px-3",
              open ? "border-accent" : "border-border",
              side === "left" ? "shadow-[7px_0_8px_-7px_rgba(16,24,40,.16)]" : "shadow-[-7px_0_8px_-7px_rgba(16,24,40,.16)]")
          : cn("bottom-0 z-[1] h-[52px] w-[50%] gap-2 border-[#E1E4EA] bg-[#ECEEF2] text-[#6B7385] hover:bg-[#E4E7EC] dark:border-border dark:bg-muted dark:text-muted-foreground",
              side === "right" ? "pl-[calc(6%+12px)] pr-[14px]" : "pl-[14px] pr-[calc(6%+12px)]"),
      )}
    >
      {icon}
      <span className="min-w-0">
        <span className={cn("block truncate whitespace-nowrap text-[14px] leading-tight", active ? "font-bold" : "font-semibold")}>{setupText(title)}</span>
        {(active || locked) && (
          <span className={cn("mt-px block truncate whitespace-nowrap text-[11.5px] leading-snug",
            tone === "indigo" ? "text-indigo-700 dark:text-indigo-300" : "text-green-800 dark:text-green-400")}>{sub}</span>
        )}
      </span>
    </button>
  );
}

export function RowLine({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-t border-border py-1.5 text-[12.5px]">
      <span className="text-muted-foreground">{setupText(label)}</span>
      <span className="min-w-0 truncate text-right font-medium">{children}</span>
    </div>
  );
}

export function BusinessCard({ s, view, onView, onSelect }: { s: StartupListItem; view: View | null; onView: (v: View) => void; onSelect?: () => void }) {
  const { row } = useHiddenProfile(s.id);
  const [local, setLocal] = useState<View>("public");
  const v = view ?? local;
  const pick = (x: View) => { setLocal(x); onView(x); };
  const selected = view != null;
  const tier1 = !!useEligibilityMark(row?.ref_no);
  return (
    <div className={cn("standard-card-frame", tier1 && "er-tier1-tabs")}>
      <div role="tablist" data-card-tabs className="standard-card-tabs relative z-10">
        <FolderTab side="left" active={v === "public"} icon={<Eye className="h-4 w-4 shrink-0" />} title={tr("Listing view")} sub={tr("Buyer preview")} open={selected} tone="indigo" onClick={() => pick("public")} />
        <FolderTab side="right" active={v === "private"} icon={<Lock className="h-4 w-4 shrink-0" />} title={tr("Exclusive view")} sub={tr("Shared after NDA")} open={selected} tone="green" onClick={() => pick("private")} />
      </div>
      {v === "public" ? (
        <SellerOwnerCardData s={s} row={row} selected={selected} onSelect={onSelect ?? (() => pick("public"))} className="rounded-b-[14px] rounded-t-none" />
      ) : (
        <SellerOwnerCardData s={s} row={row} selected={selected} onSelect={onSelect ?? (() => pick("private"))} className="rounded-b-[14px] rounded-t-none" exclusive />
      )}
    </div>
  );
}

export function Intro({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-2.5 rounded-[10px] bg-muted px-3 py-2.5 text-[13px] leading-relaxed text-foreground/80">
      <span className="mt-0.5 shrink-0">{icon}</span>
      <span>{children}</span>
    </div>
  );
}



function KindPill({ kind, row }: { kind: View; row?: HiddenProfileRow | null }) {
  return <span className="inline-flex flex-wrap items-center gap-2"><KindLabel kind={kind} /><ApprovedChip row={row} /></span>;
}

function KindLabel({ kind }: { kind: View }) {
  return kind === "public" ? (
    <span className="inline-flex rounded-full bg-indigo-50 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">{tr("Listing view · Buyer preview")}</span>
  ) : (
    <span className="inline-flex rounded-full bg-green-50 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-green-800 dark:bg-green-950/50 dark:text-green-400">{tr("Exclusive view · Shared after NDA")}</span>
  );
}

function PublicPanel({ s, pill, onDeleted, hideHeader = false }: { s: StartupListItem; pill: React.ReactNode; onDeleted?: () => void; hideHeader?: boolean }) {
  const { row } = useHiddenProfile(s.id);
  const { data: facts } = useEntryFacts(s.id);
  const { missingRequired } = useCompleteness(s);
  const { hasData: hasFinancials } = useHasFinancials(s.id);
  const actions = useHiddenProfileActions();
  const industry = s.sector || "—";
  const adminReview = useAdminReview();
  const navigate = useNavigate();
  const openEdit = useOpenSellerEdit();
  const [delOpen, setDelOpen] = useState(false);
  const delState = useDraftDeleteState("startup", s.id);
  void navigate;

  // Create public view and Edit public view open Edit my startup › Listing view › Listing Identity.
  const create = async () => { openEdit(s.id, "public", "identity"); };
  const deleteDraft = { kind: "startup" as const, id: s.id, invalidate: [["startups"]] as const, onDeleted };

  return (
    <div>
      {!hideHeader && <div data-company-panel-header="padded" className="mb-4 flex items-center gap-3.5 border-b border-border pb-4">
        <div className={cn("grid shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-accent to-accent-dark text-accent-foreground", adminReview ? "h-14 w-14" : "h-[76px] w-[76px]")}><EyeOff className="h-5 w-5" /></div>
        {adminReview ? <div className="min-w-0 flex-1">
          <KindPill kind="public" row={row} />
          <h2 className="mt-0.5 truncate text-[21px] font-bold leading-tight">{row?.code_name || row?.ref_no || "Listing view"}</h2>
          <div className="truncate text-[13px] text-muted-foreground">{[row?.ref_no, industry, provinceOnly(s.city, s.headquarters)].filter(Boolean).join(" · ")}</div>
        </div> : <ProfilePanelIdentity title={row?.code_name || row?.ref_no || tr("Listing view")}
          meta={[industry, provinceOnly(s.city, s.headquarters)].filter(Boolean).join(" · ")} reference={row?.ref_no} />}
        <div className="flex shrink-0 items-center gap-1.5">
          {adminReview ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline"><Pencil className="mr-1.5 h-3.5 w-3.5" />{setupText("Edit as Admin")}<ChevronDown className="ml-1 h-3.5 w-3.5" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuItem onClick={() => void create()}>{setupText("Edit public view")} <span className="ml-auto text-[11px] text-muted-foreground">{setupText("headline, description, chips")}</span></DropdownMenuItem>
                <DropdownMenuItem onClick={adminReview.onEditPrivate}>{setupText("Edit private view")} <span className="ml-auto text-[11px] text-muted-foreground">{setupText("NDA details")}</span></DropdownMenuItem>
                <DropdownMenuItem onClick={adminReview.onSetImage}>{setupText("Set public image")} <span className="ml-auto text-[11px] text-muted-foreground">{setupText("admin only")}</span></DropdownMenuItem>
                <DropdownMenuItem onClick={adminReview.onEditMedia}>{setupText("Change logo & private photos")}</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuCheckboxItem checked={adminReview.notify} onCheckedChange={(v) => adminReview.onToggleNotify(!!v)} onSelect={(e) => e.preventDefault()}>{setupText("Notify seller of admin changes")}</DropdownMenuCheckboxItem>
                <DropdownMenuLabel className="cursor-pointer text-[12px] font-medium text-muted-foreground" onClick={adminReview.onShowEdits}>
                  {adminReview.editsCount}{setupText("admin edit")}{adminReview.editsCount === 1 ? "" : "s"}{setupText("on this version · view / undo")}
                </DropdownMenuLabel>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
          {adminReview && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon" variant="ghost" className="h-9 w-9" aria-label={setupText("More")}><MoreVertical className="h-4 w-4" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-[280px]">
                <DropdownMenuItem asChild><Link to="/marketplace">{setupText("View Marketplace")}</Link></DropdownMenuItem>
                <DropdownMenuSeparator />
                <DeleteDraftMenuItem state={delState.data} onPick={() => setDelOpen(true)} />
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {adminReview && (
            <DeleteDraftDialog
              target={delOpen ? { ...deleteDraft, name: row?.code_name || s.startup_name || "" } : null}
              onClose={() => setDelOpen(false)}
            />
          )}
          {pill}
          {!adminReview && (
            <CompanyMenu name={row?.code_name || s.startup_name || tr("New business")} onEdit={() => void create()} deleteDraft={deleteDraft} extraKey={s.id}>
              <DropdownMenuItem asChild><Link to="/marketplace">{setupText("View Marketplace")}</Link></DropdownMenuItem>
            </CompanyMenu>
          )}
        </div>
      </div>}
      {!adminReview && <SellerPostBox id={s.id} className="mb-4" />}
      {!adminReview && <OwnerHandoverBox kind="startup" id={s.id} onEdit={(p) => openEdit(s.id, p.edit.view ?? "public", p.edit.tab ?? "identity", p.edit.section)} />}
      {!adminReview && <PublicMediaAlert id={s.id} onAdd={() => openEdit(s.id, "private", "images", "media")} />}
      <HiddenProfileTab
        name={s.startup_name || tr("New business")}
        companyType={s.company_type}
        row={row}
        facts={facts}
        industry={industry}
        showMarkers
        source={s as ListingSource}
        hasFinancials={hasFinancials}
        onPart={(k) => {
          if (k === "description") openEdit(s.id, "public", "description", "description");
          else if (k === "highlights") openEdit(s.id, "public", "identity", "highlights");
          else if (k === "customers") openEdit(s.id, "public", "identity", "customers");
          else if (k === "terms") openEdit(s.id, "public", "deal", "deal");
          else if (k === "chips") openEdit(s.id, "private", "market", "product-tags");
          else if (k === "markets") openEdit(s.id, "private", "market", "market-tags");
          else openEdit(s.id, "private", "about", k === "employees" ? "size" : "revenue");
        }}
        creating={actions.create.isPending}
        onCreate={create}
        onEdit={() => openEdit(s.id, "public", "identity")}
        onPublish={() => openEdit(s.id, "public", "identity")}
        publishBlocked={missingRequired > 0 ? `Finish ${missingRequired} required item${missingRequired === 1 ? "" : "s"} first` : null}
      />
    </div>
  );
}

/* --------------------------------- Layout --------------------------------- */

/** Panel section key → Edit information main tab and tab. */
function sectionTab(k: string): ["public" | "private", string] {
  if (k === "photos" || k === "media" || k === "logo") return ["private", "images"];
  if (k === "tags" || k === "product-tags" || k === "market-tags" || k === "sector") return ["private", "market"];
  if (k === "address" || k === "registered-name") return ["private", "address"];
  if (k === "licenses") return ["private", "licenses"];
  if (k === "founders" || k === "founders-add") return ["private", "owner"];
  return ["private", "about"];
}

export function MyBusinessProfiles({ items: allItems, openId, resetKey = "" }: { items: StartupListItem[]; openId?: string; resetKey?: string }) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const [gone, setGone] = useState<string[]>([]);
  const items = allItems.filter((i) => !gone.includes(i.id));
  const [sel, setSel] = useState<{ id: string; view: View } | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const openEdit = useOpenSellerEdit();

  useEffect(() => {
    if (!items.length) { if (sel) setSel(null); return; }
    if (!sel || !items.some((i) => i.id === sel.id)) setSel({ id: openId && items.some((i) => i.id === openId) ? openId : items[0].id, view: "public" });
  }, [items, sel]);

  const priorReset = useRef(resetKey);
  useEffect(() => {
    if (priorReset.current !== resetKey && items[0]) setSel({ id: items[0].id, view: "public" });
    priorReset.current = resetKey;
  }, [resetKey]);

  const current = items.find((i) => i.id === sel?.id) ?? null;
  const { row: currentProfile } = useHiddenProfile(current?.id);
  const pick = (id: string, view: View) => {
    setSel({ id, view }); setMobileOpen(true);
    if (!adminReview) void navigate({ from: "/my-startups/", to: "/my-startups", search: (prev) => ({ ...prev, selected: id }), replace: true });
  };
  const closeDeleted = (id: string) => { setGone((g) => [...g, id]); setSel(null); setMobileOpen(false); };

  const onItem = (k: ItemKey) => {
    if (!current) return;
    if (k === "fin" || k === "valuation") { setSel({ id: current.id, view: "private" }); requestAnimationFrame(() => document.getElementById(`reports-${current.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" })); }
    else if (k === "terms") openEdit(current.id, "public", "deal", "deal");
    else if (k === "hidden") openEdit(current.id, "public", "description", "headline");
    else if (k === "logo") openEdit(current.id, "private", "images", "media");
    else if (k === "people") openEdit(current.id, "private", "owner", "founders");
    else openEdit(current.id, "private", "about", "description");
  };

  const adminReview = useAdminReview();
  const pill = current ? <ProgressPill s={current} onItem={onItem} /> : null;

  const currentSetup = useSellerSetup(adminReview ? null : current?.id);
  const draftSetup = currentSetup.data && !currentSetup.data.setupDoneAt ? currentSetup.data : null;

  const right = current && draftSetup ? (
    <DraftCompanyPanel role="seller" name={current.startup_name || tr("New business")} banner={<SellerSetupBanner setup={draftSetup} />}
      onEdit={() => openEdit(current.id, "private", "images")}
      onFinish={() => void navigate({ to: "/my-startups/setup/$id", params: { id: current.id } })}
      deleteDraft={{ kind: "startup", id: current.id, invalidate: [["startups"]], onDeleted: () => closeDeleted(current.id) }} />
  ) : current && sel ? (
    <div className="min-w-0 rounded-[14px] border border-border bg-card p-5 shadow-sm" style={{ overflow: "visible" }}>
      {sel.view === "public" ? (
        <PublicPanel key={current.id} s={current} pill={pill} onDeleted={() => closeDeleted(current.id)} />
      ) : (
        <>
          {adminReview && <div className="mb-2 flex items-center justify-between gap-3"><PrivateKindPill id={current.id} />{pill}</div>}

          <StartupDetailPanel
            key={current.id}
            id={current.id}
            ownerIdentity={adminReview ? undefined : { reference: currentProfile?.ref_no, meta: [current.sector, provinceOnly(current.city, current.headquarters)].filter(Boolean).join(" · ") }}
            workspace="my-startups"
            headerPill={adminReview ? undefined : pill}
            companyMenuEdit={adminReview ? undefined : () => openEdit(current.id, "private", "images")}
            companyMenuDeleteDraft={adminReview ? undefined : { kind: "startup", id: current.id, invalidate: [["startups"]], onDeleted: () => closeDeleted(current.id) }}
            ownerMedia={adminReview ? undefined : () => openEdit(current.id, "private", "images", "media")}
             afterFounders={!adminReview && <ReportOffers id={current.id} />}
             sectionEdit={adminReview ? undefined : (k) => (
               <SectionEditLink tone="seller" label={k === "founders-add" ? "Add founder" : "Edit"}
                 onClick={() => { const [v, t] = sectionTab(k); openEdit(current.id, v, t, k === "photos" ? "media" : k); }} />
             )}
             financialsHeaderAction={!adminReview ? <ReportHeaderAction id={current.id} /> : undefined}
            onClose={() => closeDeleted(current.id)}
            belowHeader={
              <div className="mt-3">
                {!adminReview && <SellerPostBox id={current.id} className="mb-4" />}
                <Intro icon={<Lock className="h-4 w-4" />}>{setupText("Your full company details. Only buyers whose NDA you approve can see this.")}</Intro>
              </div>
            }
          />
        </>
      )}
      {!adminReview && <PanelFooter s={current} />}
    </div>
  ) : null;

  const popup = adminReview ? null : <SellerEditPopup fallbackView={sel?.view ?? "public"} />;

  if (isMobile && mobileOpen && right) {
    return (
      <div className="space-y-3">
        {popup}
        <Button variant="ghost" size="sm" onClick={() => setMobileOpen(false)} className="gap-1.5"><ArrowLeft className="h-4 w-4" />{setupText("Back to My Business")}</Button>
        {right}
      </div>
    );
  }

  return (
    <>
      {popup}
      <CompanyScrollLayout listLabel={tr("Your businesses")} panelLabel={current?.startup_name || tr("My Company")}
        selectedKey={`${sel?.id ?? ""}:${sel?.view ?? ""}`} resetKey={resetKey}
        listClassName="space-y-5 standard-card-list"
        list={items.map((s) => <div key={s.id} data-company-selected={sel?.id === s.id}>
          <SellerCardSlot s={s} skipDraft={!!adminReview} view={sel?.id === s.id ? sel.view : null} onView={(v) => pick(s.id, v)} />
        </div>)} panel={!isMobile ? right : null} />
    </>
  );
}

function PanelFooter({ s }: { s: StartupListItem }) {
  const { row } = useHiddenProfile(s.id);
  if (!row) return null;
  return <ApprovalFooter profile={row} />;
}

/** Setup finished: amber "not posted yet" box until sent, then the blue "sent" box until Admin decides. */
function SellerPostBox({ id, className }: { id: string; className?: string }) {
  const { row } = useHiddenProfile(id);
  const setup = useSellerSetup(id);
  if (!row || !setup.data?.setupDoneAt) return null;
  const a = row.approval_status ?? "draft";
  if (row.status === "live" || (a !== "draft" && a !== "in_review")) return null;
  return a === "in_review"
    ? <PostOnlineBox role="seller" state="sent" sentAt={row.submitted_at} className={className} />
    : <PostOnlineBox role="seller" state="ready" onPost={() => requestPostOnline(row.startup_id)} className={className} />;
}

function PrivateKindPill({ id }: { id: string }) {
  const { row } = useHiddenProfile(id);
  return <KindPill kind="private" row={row} />;
}

function SellerCardSlot({ s, view, onView, skipDraft }: { s: StartupListItem; view: View | null; onView: (v: View) => void; skipDraft: boolean }) {
  const { data } = useSellerSetup(skipDraft ? null : s.id);
  const { row } = useHiddenProfile(s.id);
  if (data && !data.setupDoneAt) {
    return <SellerOwnerCardData s={s} row={row} selected={view != null} onSelect={() => onView("public")} />;
  }
  return <BusinessCard s={s} view={view} onView={onView} />;
}

function PublicMediaAlert({ id, onAdd }: { id: string; onAdd: () => void }) {
  const { data } = useStartup(id);
  if (!data) return null;
  const d = data as unknown as { logo_signed_url?: string | null; media?: { image_signed_url?: string | null }[] };
  return <LogoPhotoAlert className="-mt-[2px] mb-[14px]" hasLogo={!!d.logo_signed_url} hasPhoto={(d.media ?? []).some((m) => !!m.image_signed_url)} onAdd={onAdd} />;
}

/** Control grouping reuses the existing right panel without duplicating its left-hand cards. */
export function SellerCompanyPanel({ s, view: controlledView, onView }: {
  s: StartupListItem; view?: View; onView?: (view: View) => void;
}) {
  const [localView, setLocalView] = useState<View>("public");
  const [shareOpen, setShareOpen] = useState(false);
  const { row } = useHiddenProfile(s.id);
  const view = controlledView ?? localView;
  const setView = onView ?? setLocalView;
  const setup = useSellerSetup(s.id);
  const navigate = useNavigate();
  const edit = useOpenSellerEdit();
  const pill = <ProgressPill s={s} onItem={k => {
    const next = k === "desc" || k === "hidden" ? "public" : "private";
    setView(next);
    edit(s.id, next, k === "desc" || k === "hidden" ? "identity" : "images");
  }} />;
  if (setup.data && !setup.data.setupDoneAt) return <DraftCompanyPanel role="seller"
    name={s.startup_name || tr("New business")} banner={<SellerSetupBanner setup={setup.data} />}
    onEdit={() => edit(s.id, "private", "images")}
    onFinish={() => void navigate({ to: "/my-startups/setup/$id", params: { id: s.id } })}
    deleteDraft={{ kind: "startup", id: s.id, invalidate: [["startups"]] }} />;
  const title = view === "public" ? row?.code_name || row?.ref_no || tr("Listing view") : s.startup_name || tr("New business");
  return <div data-company-panel-shell className="rounded-xl border border-border bg-card p-5">
    <div className="control-panel-tab-row">
      <ProfileViewTabs view={view} onView={setView} />
      <div className="control-panel-tab-actions">
        <Button size="sm" variant="ghost" onClick={() => setShareOpen(true)}><Share2 className="h-4 w-4" />{setupText("Share Info")}</Button>
        <Button size="sm" variant="ghost" onClick={() => { setView("private"); requestAnimationFrame(() => document.getElementById(`reports-${s.id}`)?.scrollIntoView({ block: "center", behavior: "smooth" })); }}>{setupText("Add financials")}</Button>
        <FavoriteToggle id={s.id} size="md" />
      </div>
    </div>
    <ProfilePanelHead view={view} audience={setupText("Buyer preview")} title={title}
      meta={[s.sector, provinceOnly(s.city, s.headquarters)].filter(Boolean).join(" · ")} reference={row?.ref_no}
      thumb={s.logo_signed_url ? <img src={s.logo_signed_url} alt="" width={56} height={56} className="h-full w-full object-contain" /> : <EyeOff className="h-5 w-5" />}
      tools={<>{pill}<CompanyMenu name={title} onEdit={() => edit(s.id, view, view === "public" ? "identity" : "images")} deleteDraft={{ kind: "startup", id: s.id, invalidate: [["startups"]] }} extraKey={s.id} /></>} />
    {view === "public" ? <PublicPanel s={s} pill={pill} hideHeader /> : <>
      <StartupDetailPanel id={s.id} workspace="my-startups" hideHeader headerPill={pill}
        companyMenuEdit={() => edit(s.id, "private", "images")}
        companyMenuDeleteDraft={{ kind: "startup", id: s.id, invalidate: [["startups"]] }}
        ownerMedia={() => edit(s.id, "private", "images", "media")}
        afterFounders={<ReportOffers id={s.id} />} financialsHeaderAction={<ReportHeaderAction id={s.id} />}
        sectionEdit={k => <SectionEditLink tone="seller" label={k === "founders-add" ? "Add founder" : "Edit"}
          onClick={() => { const [v, t] = sectionTab(k); edit(s.id, v, t, k === "photos" ? "media" : k); }} />} />
    </>}
    <ShareStartupDialog open={shareOpen} onOpenChange={setShareOpen} startup={{ name: s.startup_name, tagline: s.short_description, location: s.headquarters, website: s.website_url, logoUrl: s.logo_signed_url }} />
  </div>;
}
