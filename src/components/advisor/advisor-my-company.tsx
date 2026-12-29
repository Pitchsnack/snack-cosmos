import { ProfilePanelHead } from "@/components/my-business/profile-panel-head";
import { POPUP_HEAD, POPUP_LEFT, POPUP_ACTS, PopupClose } from "@/components/marketplace/popup-close";
import { CompanyScrollLayout } from "@/components/my-business/company-scroll-layout";
import { DraftFooterText, PendingFooterText, POST_TEXT, PostOnlineBox, PostOnlineButton } from "@/components/my-business/post-online-banner";
import { SetupRequestNotice } from "@/components/my-business/setup-request-notice";
import { CARD_COLUMN_GRID } from "@/components/my-business/card-column";
import { licenceName } from "@/lib/advisor-licences";
import { setupText, useTranslation } from "@/i18n/language";
import { FirmServices } from "@/components/advisor/firm-services";
import { IntroFold } from "@/components/advisor/intro-fold";
import { FirmPhotosBox } from "@/components/advisor/firm-photos-box";
import { sectorChips } from "@/lib/business-types";
import { OwnerHandoverBox } from "@/components/handover/owner-check";
import { useManagedIds } from "@/hooks/use-managed-ids";
import { ManagedBadge } from "@/components/common/managed-badge";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBrowseCardOpener, useWideScreen } from "@/hooks/use-browse-card-opener";
import { SignupWelcome } from "@/components/my-business/signup-welcome";
import { useOpenProfileEdit } from "@/components/my-business/profile-edit-popup";
import { useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Building2, Check, ChevronDown, ExternalLink, FileText, Info, LayoutList, MapPin, MoreVertical, Navigation, Pencil,
  Flag, Loader2, Plus, RefreshCw, Search, Send, ShieldCheck, Star, X,
} from "lucide-react";
import { registerAdvisorFirm } from "@/lib/approvals-one-step.functions";
import { ReviewCompanyDialog, type ReviewCompanyData } from "@/components/approval/review-company-dialog";
import { SentForApprovalDialog } from "@/components/approval/sent-for-approval";
import { WithdrawDialog } from "@/components/approval/withdraw-dialog";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ViewToggle, type ViewMode } from "@/components/shared/view-toggle";
import { useHasSession } from "@/hooks/use-has-session";
import { Group, Ring, Row } from "@/components/my-business/my-business-profiles";
import { FirmCard, FirmLogo, ServiceChip, Stars, VerifiedAdvisorChip } from "@/components/advisor/advisor-firm-card";
import { myFirmViews } from "@/lib/advisor-enquiries.functions";
import { applyAddCheck } from "@/lib/add-company-check.functions";
import { AddCompanyCheck, type AddCheckYes } from "@/components/setup/add-company-check";
import { finishAddYes } from "@/lib/add-company-finish";
import { createAdvisorDraft, getMapsEmbedKey, listMyAdvisorFirms, saveAdvisorServices, setAdvisorFirmStatus } from "@/lib/advisor-firm.functions";
import { startProfileEnrichment } from "@/lib/website-enrichment.functions";
import {
  ADVISOR_SERVICES, dealBandLabels, firmChecklist, fullAddress, mapQuery, mergeServiceOrder, reviewStats, advisorSetupProgress, advisorSkipsFor,
  type AdvisorFirm, type EditSection,
} from "@/lib/advisor-firm";
import { cn } from "@/lib/utils";
import { tr } from "@/i18n/language";
import { CompanyMenu } from "@/components/common/company-menu";
import { useSessionContext } from "@/hooks/use-session-context";
import { FirmNotice } from "@/components/advisor/advisor-verification";
import { OwnerFirmListView } from "@/components/marketplace/owner-list-rows";
import { advisorOwnerStatus } from "@/lib/owner-status";
const DECLINED_TIP = "PitchSnack declined this firm. Write to support@pitchsnack.com.";

export const ADVISOR_FIRMS_KEY = ["advisor-firms", "mine"] as const;

export function useMyAdvisorFirms() {
  const fn = useServerFn(listMyAdvisorFirms);
  const enabled = useHasSession();
  return useQuery({ queryKey: ADVISOR_FIRMS_KEY, queryFn: () => fn(), enabled, staleTime: 30_000 });
}

const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const fmtMonth = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "");

function useOpenEdit() {
  const navigate = useNavigate();
  const openPopup = useOpenProfileEdit();
  return (firm: string | null, section?: EditSection) =>
    firm ? openPopup({ firm, ...(section && section !== "firm" ? { section } : {}) })
      : navigate({ to: "/marketplace/my-company/edit", search: { new: "1" } as never });
}

/* ------------------------------- Page ------------------------------------ */

function useAddFirm() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const create = useServerFn(createAdvisorDraft);
  const apply = useServerFn(applyAddCheck);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  // The firm is made only after "Yes, this is my company".
  const onYes = async (y: AddCheckYes) => {
    if (busy) return;
    setBusy(true);
    try {
      await finishAddYes("advisor", {
        create: () => create(),
        apply: (id) => apply({ data: { attemptId: y.attemptId, kind: "advisor", profileId: id, session: y.session, answers: y.answers } }),
        refresh: (key) => qc.invalidateQueries({ queryKey: [...key] }),
        close: () => setOpen(false),
        go: (to, search) => navigate({ to: to as "/marketplace/my-company", search: search as never }),
      });
    } finally { setBusy(false); }
  };
  const add = () => setOpen(true);
  const dialog = open ? <AddCompanyCheck kind="advisor" open={open} onClose={() => setOpen(false)} onYes={onYes} /> : null;
  return { add, busy, dialog };
}

export function AdvisorMyCompany({ initialOpen }: { initialOpen?: string } = {}) {
  useTranslation(); // re-render every text at once on language change
  const viewsFn = useServerFn(myFirmViews);
  const { data: views } = useQuery({ queryKey: ["advisor-firm-views"], queryFn: () => viewsFn(), staleTime: 60_000 });
  const { data, isLoading, refetch, isFetching } = useMyAdvisorFirms();
  const { add, busy: adding, dialog: addDialog } = useAddFirm();
  const [mode, setMode] = useState<"profiles" | ViewMode>("profiles");
  const [q, setQ] = useState("");
  const [svc, setSvc] = useState("all");
  const [status, setStatus] = useState("all");
  const [sector, setSector] = useState("all");
  const [hq, setHq] = useState("all");
  const [sort, setSort] = useState<"updated" | "name">("updated");
  const [savedOnly, setSavedOnly] = useState(false);
  const [openId, setOpenId] = useState<string | null>(initialOpen ?? null);
  const wide = useWideScreen();
  // Grid and List open the pop-up; Profiles and Split show the panel. A click never changes the view.
  const opener = useBrowseCardOpener<string>({ view: mode, wide, onSelect: setOpenId });

  const managedIds = useManagedIds("firm", (data ?? []).map((f) => f.id));
  const firms = useMemo(() => (data ?? []).map((f) => ({ ...f, managed: managedIds.has(f.id) })), [data, managedIds.size]);
  const sectors = useMemo(() => [...new Set(firms.flatMap((f) => f.sectors))].sort(), [firms]);
  const hqs = useMemo(() => [...new Set(firms.map((f) => f.city).filter(Boolean) as string[])].sort(), [firms]);
  const list = useMemo(() => {
    const t = q.trim().toLowerCase();
    return firms
      .filter((f) => !t || [f.name, f.city, f.country, f.firmType, ...f.services].some((x) => x?.toLowerCase().includes(t)))
      .filter((f) => svc === "all" || f.services.includes(svc))
      .filter((f) => status === "all" || f.status === status)
      .filter((f) => sector === "all" || !!f.sectorAgnostic || f.sectors.includes(sector))
      .filter((f) => hq === "all" || f.city === hq)
      .filter(() => !savedOnly)
      .sort((a, b) => (sort === "name" ? (a.name || "~").localeCompare(b.name || "~") : b.updatedAt.localeCompare(a.updatedAt)));
  }, [firms, q, svc, status, sector, hq, sort, savedOnly]);
  const resetKey = JSON.stringify([q, svc, status, sector, hq, sort, savedOnly]);
  useEffect(() => { setOpenId(null); }, [resetKey]);
  const open = list.find((f) => f.id === openId) ?? list[0] ?? null;
  const popFirm = opener.popupId ? firms.find((f) => f.id === opener.popupId) ?? null : null;
  const { data: session } = useSessionContext();
  const role = session?.user?.accountRole ?? null;
  const oneCompany = role === "seller" || role === "buyer" || role === "advisor";

  if (oneCompany) {
    const sel = firms.find((f) => f.id === openId) ?? firms[0] ?? null;
    return (
      <div className="space-y-5">
        {addDialog}
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">{setupText("My Company")}</h1>
        <SetupRequestNotice />
        {isLoading ? (
          <div className={`grid ${CARD_COLUMN_GRID}`}><Skeleton className="h-[420px]" /><Skeleton className="h-[620px]" /></div>
        ) : firms.length === 0 ? (
          <Button onClick={add} disabled={adding} className="bg-accent text-accent-foreground hover:bg-accent/90">
            {adding ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}{setupText("Add Firm Profile")}
          </Button>
        ) : (
          <CompanyScrollLayout listLabel={tr("Your firm profiles")} panelLabel={sel?.name || tr("My Company")} selectedKey={sel?.id} listClassName="space-y-4"
            list={firms.map(f => <div key={f.id} data-company-selected={sel?.id === f.id}><FirmCard f={f} ownerStatus={advisorOwnerStatus(f)} selected={sel?.id === f.id} onClick={() => setOpenId(f.id)} /></div>)}
            panel={sel && <FirmPanel f={sel} views={views?.[sel.id] ?? 0} onDeletedDraft={() => setOpenId(null)} />} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {addDialog}
      <SignupWelcome role="advisor" setupDone={!!open?.setupDoneAt} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">{setupText("My Company")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{setupText(`${firms.length} firm profile${firms.length === 1 ? "" : "s"} you own or manage`)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" className={cn("h-9 gap-1.5", savedOnly && "border-accent text-accent")} onClick={() => setSavedOnly((v) => !v)} aria-pressed={savedOnly} title={setupText("Saved")}>
            <Star className="h-4 w-4" /> 0
          </Button>
          <button
            type="button"
            onClick={() => setMode("profiles")}
            aria-pressed={mode === "profiles"}
            className={cn("inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-semibold",
              mode === "profiles" ? "border-[#1E2A4A] bg-[#1E2A4A] text-white" : "border-input bg-background text-muted-foreground hover:text-foreground")}
          >
            <LayoutList className="h-3.5 w-3.5" />{setupText("Profiles")}
          </button>
          <ViewToggle value={mode === "profiles" ? ("none" as ViewMode) : mode} onChange={(v) => setMode(v)} />
          <Button onClick={add} disabled={adding} className="h-9 bg-accent text-accent-foreground hover:bg-accent/90">
            {adding ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <Plus className="mr-1.5 h-4 w-4" />}{setupText("Add Firm Profile")}
          </Button>
        </div>
      </div>

      <SetupRequestNotice />
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[16rem] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={setupText("Search my firm profiles by name, service, city…")} className="h-9 pl-9" />
        </div>
        <FilterSelect value={svc} onChange={setSvc} all={setupText("All services")} options={ADVISOR_SERVICES.map((s) => s.name)} />
        <FilterSelect value={status} onChange={setStatus} all={setupText("All statuses")} options={["draft", "live", "paused"]} labels={{ draft: "Draft", live: "Live", paused: "Paused" }} />
        <FilterSelect value={sector} onChange={setSector} all={setupText("Sector")} options={sectors} />
        <FilterSelect value={hq} onChange={setHq} all={setupText("HQ")} options={hqs} />
        <Select value={sort} onValueChange={(v) => setSort(v as "updated" | "name")}>
          <SelectTrigger className="h-9 w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="updated">{setupText("Recently updated")}</SelectItem>
            <SelectItem value="name">{setupText("Name A–Z")}</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" className="h-9 gap-2" onClick={() => refetch()} disabled={isFetching}>
          <RefreshCw className={cn("h-4 w-4", isFetching && "animate-spin")} />{setupText("Refresh")}
        </Button>
      </div>

      {isLoading ? (
        <div className={`grid ${CARD_COLUMN_GRID}`}><Skeleton className="h-[420px]" /><Skeleton className="h-[620px]" /></div>
      ) : firms.length === 0 ? (
        <div className="rounded-[14px] border-2 border-dashed border-border p-10 text-center">
          <Building2 className="mx-auto h-8 w-8 text-muted-foreground" />
          <div className="mt-3 text-[16px] font-semibold">{setupText("No firm profile yet")}</div>
          <p className="mt-1 text-sm text-muted-foreground">{setupText("Add your firm so sellers and buyers can see your services, fees and team.")}</p>
          <Button onClick={add} disabled={adding} className="mt-4 bg-accent text-accent-foreground hover:bg-accent/90"><Plus className="mr-1.5 h-4 w-4" />{setupText("Add Firm Profile")}</Button>
        </div>
      ) : list.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">{setupText("No firm profiles match these filters.")}</p>
      ) : mode === "profiles" || mode === "split" ? (
        <CompanyScrollLayout mode={mode} resetKey={resetKey} selectedKey={open?.id} listLabel={tr("Your firm profiles")} panelLabel={open?.name || tr("My Company")}
          listClassName="space-y-4"
          list={list.map(f => <div key={f.id} data-company-selected={open?.id === f.id}><FirmCard f={f} ownerStatus={advisorOwnerStatus(f)} selected={open?.id === f.id} onClick={() => opener.open(f.id)} /></div>)}
          panel={open && <FirmPanel f={open} views={views?.[open.id] ?? 0} onDeletedDraft={() => setOpenId(null)} />} />
      ) : mode === "grid" ? (
        <div className="standard-card-grid">
          {list.map((f) => <FirmCard key={f.id} f={f} ownerStatus={advisorOwnerStatus(f)} onClick={() => opener.open(f.id)} />)}
        </div>
      ) : (
        <OwnerFirmListView items={list} ratings={Object.fromEntries(list.map((f) => [f.id, reviewStats(f.reviews)]))}
          status={advisorOwnerStatus} onOpen={opener.open} />
      )}
      <Dialog open={!!popFirm} onOpenChange={(o) => !o && opener.close()}>
        <DialogContent data-card-popup className="max-h-[88vh] overflow-y-auto sm:max-w-[820px] [&>button.absolute]:hidden">
          <DialogTitle className="sr-only">{popFirm?.name || setupText("My Company")}</DialogTitle>
          {popFirm && <FirmPanel f={popFirm} views={views?.[popFirm.id] ?? 0} onDeletedDraft={opener.close} close={<PopupClose />} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FilterSelect({ value, onChange, all, options, labels }: { value: string; onChange: (v: string) => void; all: string; options: string[]; labels?: Record<string, string> }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9 w-auto min-w-[8rem]"><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value="all">{setupText(all)}</SelectItem>
        {options.map((o) => <SelectItem key={o} value={o}>{setupText(labels?.[o] ?? o)}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}

/* ------------------------------ Checklist --------------------------------- */

function ChecklistPill({ f, onItem }: { f: AdvisorFirm; onItem: (s: EditSection) => void }) {
  const items = firmChecklist(f);
  const doneN = items.filter((i) => i.done).length;
  const pct = Math.round((doneN / items.length) * 100);
  const full = pct >= 100;
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  const todo = items.filter((i) => !i.done);
  const done = items.filter((i) => i.done);
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" onClick={() => setOpen((v) => !v)}
        className={cn("inline-flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[13px] font-bold",
          full ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-profile-line bg-profile-soft text-profile")}>
        {full ? <span className="grid h-[26px] w-[26px] place-items-center rounded-full bg-emerald-600 text-primary-foreground"><Check className="h-3.5 w-3.5" /></span> : <Ring pct={pct} size={26} stroke={4} />}
        {pct}% <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-[340px] max-w-[calc(100vw-2rem)] rounded-[14px] border border-border bg-card p-4 text-left shadow-xl">
          <div className="flex items-center justify-between text-[14px] font-bold"><span>{setupText("Profile setup")}</span><span className="text-profile">{pct}%</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn("h-full rounded-full", full ? "bg-emerald-600" : "bg-profile")} style={{ width: `${pct}%` }} /></div>
          {!full && <p className="mt-1.5 text-[12px] text-muted-foreground">{setupText(`${todo.length} item${todo.length === 1 ? "" : "s"} left before you can publish`)}</p>}
          {todo.length > 0 && (
            <Group title={setupText("To do")}>
              {todo.map((i) => <Row key={i.key} label={i.label} link="Add →" circle="solid" onClick={() => { setOpen(false); onItem(i.section); }} />)}
            </Group>
          )}
          {done.length > 0 && (
            <Group title={setupText("Done")}>
              {done.map((i) => (
                <button key={i.key} type="button" onClick={() => { setOpen(false); onItem(i.section); }} className="flex w-full items-center gap-2 py-1 text-left text-[12.5px] text-muted-foreground">
                  <Check className="h-4 w-4 text-emerald-600" />{i.label}
                </button>
              ))}
            </Group>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Panel ----------------------------------- */

function Box({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode }) {
  return (
    <div className="advisor-info-box advisor-hover-box">
      <div className="advisor-caption">
        <div className="text-[11px] font-bold uppercase tracking-[.08em] text-[#6B7280]">{setupText(title)}</div>
        {action && <Button variant="unstyled" onClick={onAction} className="advisor-text-action">{setupText(action)}</Button>}
      </div>
      {children}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="advisor-fact">
      <span className="shrink-0 text-[#6A7181]">{setupText(label)}</span>
      <span className="min-w-0 text-right font-semibold text-[#111827] dark:text-foreground">{children || <span className="font-normal text-[#6F7B88]">{setupText("Not set")}</span>}</span>
    </div>
  );
}

function RowTile({ icon, title, sub, right }: { icon: React.ReactNode; title: string; sub?: string | null; right?: React.ReactNode }) {
  return (
    <div className="advisor-detail-row">
      {icon}
      <div className="min-w-0 flex-1">
        <div className="break-words text-[13px] font-semibold">{title}</div>
        {sub && <div className="break-words text-[12px] text-muted-foreground">{sub}</div>}
      </div>
      {right}
    </div>
  );
}

/** A seller's or buyer's view of the panel (Browse advisors): no owner parts. */
export type ClientView = { headerRight: React.ReactNode; top?: React.ReactNode; tileAction: (service: string) => React.ReactNode };

export function FirmPanel({ f, client, views, onDeletedDraft, close, viewTabs, panelView = "public" }: { f: AdvisorFirm; client?: ClientView; views?: number; onDeletedDraft?: () => void; close?: React.ReactNode; viewTabs?: React.ReactNode; panelView?: "public" | "private" }) {
  const { language } = useTranslation();
  const qc = useQueryClient();
  const openEdit = useOpenEdit();
  const setStatusFn = useServerFn(setAdvisorFirmStatus);
  const startEnrichment = useServerFn(startProfileEnrichment);
  const [svcOpen, setSvcOpen] = useState(false);
  const [addrOpen, setAddrOpen] = useState(false);
  const svcBtn = useRef<HTMLButtonElement>(null);
  const addrBtn = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  // One-step approval: Post your profile online opens the review pop-up.
  const registerFn = useServerFn(registerAdvisorFirm);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [sentOpen, setSentOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [failures, setFailures] = useState<string[]>([]);
  const reg = useMutation({
    mutationFn: () => registerFn({ data: { firmId: f.id } }),
    onSuccess: () => { setReviewOpen(false); setFailures([]); setSentOpen(true); toast.success(POST_TEXT[language === "th" ? "th" : "en"].toast); void qc.invalidateQueries({ queryKey: ADVISOR_FIRMS_KEY }); void qc.invalidateQueries({ queryKey: ["approval-notice"] }); },
    onError: (e: Error) => setFailures([e.message]),
  });
  const reviewData: ReviewCompanyData = {
    suggestedName: null,
    suggestedHeadline: null,
    listingRows: [
      ["Company name", f.name],
      ["Reference", [f.refNo,f.firmType,f.city ?? f.country].filter(Boolean).join(" · ")],
      ["Firm type", f.firmType || ""], ["Team size", f.teamSize ? String(f.teamSize) : ""],
      ["Typical deal size", dealBandLabels(f.dealBand)?.thb ?? ""],
      ["Services", f.services.join(" · ")], ["Languages", f.languages.join(" · ")], ["Description", f.description ?? ""],
    ], identityWords: [], identityApplies: false,
    exclusiveRows: [
      { label: "Firm name", value: f.name ?? "", note: "PitchSnack checks your registration." },
      { label: "Registration no.", value: f.registrationNo ?? "", note: null },
      { label: "Address", value: fullAddress(f), note: "PitchSnack checks your registered address." },
      { label: "Year founded", value: f.yearFounded ? String(f.yearFounded) : "", note: null },
      { label: "Your name", value: f.ownerReviewName ?? "", note: "Checked against your firm's list of directors." },
      { label: "Website", value: f.website ?? "", note: "PitchSnack checks that the link opens." },
      { label: "Email", value: f.email ?? "", note: "PitchSnack checks for corporate email." },
      { label: "Phone", value: f.phone ?? "", note: "Sellers and buyers see your website, email and phone on your profile." },
    ],
  };
  const checklist = firmChecklist(f);
  const complete = checklist.every((i) => i.done);
  const declined = f.verification?.state === "declined";
  const addr = fullAddress(f);
  
  const edit = (s: EditSection) => openEdit(f.id, s);
  const navigate = useNavigate();
  const inSetup = !f.setupDoneAt;
  const openSetup = () => {
    if (f.website) void startEnrichment({ data: { role: "advisor", id: f.id, website: f.website } }).catch(() => {});
    void navigate({ to: "/advisor/company/$id/setup", params: { id: f.id } });
  };

  async function changeStatus(status: "live" | "paused") {
    setBusy(true);
    try {
      await setStatusFn({ data: { id: f.id, status } });
      await qc.invalidateQueries({ queryKey: ADVISOR_FIRMS_KEY });
      toast.success(status === "paused" ? "Listing paused. Your profile is hidden from Browse advisors." : f.status === "paused" ? "Your profile is live in Browse advisors again." : "Your profile is live in Browse advisors.");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }

  const statusLine = f.status === "live" ? "Live · in Browse advisors" : f.status === "draft" ? "Draft · not published" : "Paused · hidden from Browse advisors";

  return (
    <div data-company-panel-shell className="overflow-hidden rounded-[14px] border border-border bg-card shadow-card">
      {viewTabs && <div className="px-5 pt-5">{viewTabs}</div>}
      {!client && !viewTabs && <div className="px-5 pt-5 empty:hidden"><OwnerHandoverBox kind="firm" id={f.id} onEdit={(x) => edit((x.edit.section ?? "firm") as EditSection)} /></div>}
      {/* Header */}
      {viewTabs ? <div className="px-5"><ProfilePanelHead view={panelView} audience={setupText("Open to sellers and buyers")} title={f.name || setupText("New firm profile")}
        meta={[f.refNo, f.firmType, f.city].filter(Boolean).join(" · ")}
        status={<HeaderStatusPill status={f.status} label={setupText(statusLine)} />}
        thumb={<FirmLogo f={f} size={56} radius={10} ring={false} />}
        tools={<>{!inSetup && <ChecklistPill f={f} onItem={edit} />}<CompanyMenu name={f.name || setupText("New firm profile")} onEdit={() => edit("firm")} deleteDraft={{ kind: "advisor_firm", id: f.id, invalidate: [ADVISOR_FIRMS_KEY], onDeleted: onDeletedDraft }} /></>} /></div> : (
      <div data-company-panel-header="flush" className={close ? POPUP_HEAD : cn("flex flex-wrap items-start gap-4 border-b border-border p-5", client && "advisor-client-header")}>
        <div className={close ? cn("flex items-start gap-4", POPUP_LEFT) : "contents"}>
        <FirmLogo f={f} size={client ? 48 : 52} radius={client ? 11 : 13} ring={false} />
        <div className={cn("min-w-0 flex-1", !client && !close && "max-sm:min-w-[180px]")}>
          {client ? <>
            <div className="advisor-client-name"><h2>{f.name || tr("New firm profile")}</h2>{f.verifiedAt ? <VerifiedAdvisorChip small /> : <span className="inline-flex h-5 items-center rounded-full border border-border bg-muted px-2 text-[11px] font-semibold text-muted-foreground">{tr("Not verified yet")}</span>}{f.managed && <ManagedBadge size="sm" shadow align="left" />}</div>
            <div className="advisor-client-meta">{[f.refNo, tr(f.firmType), f.city].filter(Boolean).join(" · ")}{f.yearFounded ? ` · ${tr("since")} ${f.yearFounded}` : ""}</div>
          </> : <>          <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            {!client && <span className="inline-flex min-h-5 items-center rounded-[6px] bg-[#E0F5F2] px-2 py-0.5 text-[10.5px] font-bold uppercase leading-normal tracking-[.06em] text-[#0F766E]">{setupText("Open to sellers and buyers")}</span>}
            {!client && <HeaderStatusPill status={f.status} label={setupText(statusLine)} />}
            {f.verifiedAt ? <VerifiedAdvisorChip small /> : client && <span className="inline-flex h-5 items-center rounded-full border border-border bg-muted px-2 text-[11px] font-semibold text-muted-foreground">{tr("Not verified yet")}</span>}{client && f.managed && <ManagedBadge size="sm" shadow align="left" />}
          </div>
          <h2 className="mt-1 text-[21px] font-bold leading-tight">{f.name || "New firm profile"}</h2>
          <div className="text-[13px] text-[#6A7181]">{[f.refNo, f.firmType, f.city].filter(Boolean).join(" · ")}</div></>}
        </div>
        </div>
        {client ? <div className={close ? POPUP_ACTS : "advisor-client-header-action"}>{client.headerRight}</div> : <div className={close ? POPUP_ACTS : "flex items-center"}>
          {!inSetup && <ChecklistPill f={f} onItem={edit} />}
          <CompanyMenu name={f.name || "New firm profile"} onEdit={() => edit("firm")}
            deleteDraft={{ kind: "advisor_firm", id: f.id, invalidate: [ADVISOR_FIRMS_KEY], onDeleted: onDeletedDraft }}>
            {!inSetup && (f.status === "live"
              ? <DropdownMenuItem onClick={() => changeStatus("paused")}>{setupText("Pause listing")}</DropdownMenuItem>
              : <DropdownMenuItem disabled={!complete || declined || busy} title={declined ? DECLINED_TIP : undefined} onClick={() => changeStatus("live")}>{setupText("Publish")}</DropdownMenuItem>)}
          </CompanyMenu>
        </div>}
        {close}
      </div>) }

      {inSetup && !client ? (
        <div className="p-5">
          <SetupBanner f={f} onOpen={openSetup} />
        </div>
      ) : <>

      <div className={cn("advisor-panel-body", client && "advisor-client-body")}>
        {client?.top}
        {client && <FirmPhotosBox photos={f.media} firm={f.name} canEdit={false} />}
        {client && f.description && <AboutSection f={f} />}
        {client && <ClientFacts f={f} />}
        {!client && <>
        {f.status !== "live" && f.status !== "paused" && f.verification?.state === "pending" && <PostOnlineBox role="advisor" state="sent" sentAt={f.verificationRequestedAt} />}
        {f.status === "draft" && !["pending", "re_check", "more_info", "declined"].includes(f.verification?.state ?? "") && <PostOnlineBox role="advisor" state="ready" disabled={!complete} onPost={() => { setFailures([]); setReviewOpen(true); }} />}
        {f.verification?.state === "more_info" && <FirmNotice state="more_info" note={f.verification.note} fields={f.verification.fields} />}
        {f.verification?.state === "declined" && <FirmNotice state="declined" note={f.verification.declineNote} fields={[]} reason={f.verification.reason} />}
        <IntroFold
          tag={setupText("Who see your profile")}
          sentence={<>{setupText("Everything on your profile is")} <strong>{setupText("open to sellers and buyers")}</strong>{setupText("in Browse advisors, so they can compare firms and choose one: your services and fees, team and contacts, licences and documents.")}</>}
        />

        </>}

        {!client && <FirmPhotosBox photos={f.media} firm={f.name} canEdit onEdit={() => edit("logo")} />}

        {!client && <AboutSection f={f} onEdit={() => edit("firm")} />}
        {!client && <ClientFacts f={f} />}

        {/* Services and fees */}
        <section>
          <div className="mb-2.5 flex items-center justify-between">
            <div className="text-[11px] font-bold uppercase tracking-[.08em] text-[#6B7280]">{setupText("Services and fees ·")} {f.services.length}</div>
            {!client && <Button ref={svcBtn} variant="outline" size="sm" className="h-8 gap-1.5" onClick={() => setSvcOpen(true)}><Pencil className="h-3.5 w-3.5" />{setupText("Edit services")}</Button>}
          </div>
          {f.services.length === 0 ? (
            <p className="text-[13px] text-muted-foreground">{setupText("No services yet.")}</p>
          ) : (
            <FirmServices services={f.services} fee={s => f.fees[s]} detail={s => f.feeDetails[s]} action={client?.tileAction} onAddFee={client ? undefined : () => edit("services")} />
          )}
        </section>

        <div className="grid gap-3.5 md:grid-cols-2">
          <Box title={setupText("Company")} action={client ? undefined : "Edit"} onAction={() => edit("company")}>
            <Fact label={setupText("Founded")}>{f.yearFounded ? String(f.yearFounded) : null}</Fact>
            <Fact label={setupText("Legal name")}>{f.name}</Fact>
            <Fact label={setupText("Thai name")}>{f.thaiName}</Fact>
            <Fact label={setupText("Registration no.")}>{f.registrationNo}</Fact>
            <Fact label={setupText("Address")}>
              {addr ? (
                <button ref={addrBtn} type="button" onClick={() => setAddrOpen(true)} className="inline text-left font-semibold text-[#0F766E] underline decoration-[#9ED8CF] underline-offset-2 hover:decoration-[#0F766E]">
                  <MapPin className="mr-1 inline h-3.5 w-3.5 align-[-2px]" />{addr}
                </button>
              ) : null}
            </Fact>
            <Fact label={setupText("Website")}>{f.website}</Fact>
            <Fact label={setupText("Email")}>{f.email}</Fact>
            <Fact label={setupText("Phone")}>{f.phone}</Fact>
          </Box>
          <Box title={`Team · ${f.team.length}`} action={client ? undefined : "Edit"} onAction={() => edit("team")}>
            {f.team.length === 0 ? <p className="py-2 text-[13px] text-muted-foreground">{setupText("No one added yet.")}</p> : f.team.map((t, i) => (
              <RowTile key={t.id ?? i}
                icon={<span className="advisor-team-avatar">{t.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>}
                title={t.name} sub={[t.role, t.email].filter(Boolean).join(" · ")} />
            ))}
          </Box>
          <Box title={setupText("Licences and credentials")} action={client ? undefined : "Edit"} onAction={() => edit("credentials")}>
            {f.credentials.length === 0 ? <p className="py-2 text-[13px] text-muted-foreground">{setupText("No licences or credentials yet. Admin checks each one you add.")}</p> : f.credentials.map((c, i) => (
              <RowTile key={c.id ?? i}
                icon={<span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[#F3F4F6] text-muted-foreground"><ShieldCheck className="h-4 w-4" /></span>}
                title={licenceName(c, language === "th")} sub={c.note || (c.status === "pending" ? "Waiting for a check by PitchSnack" : null)}
                right={c.status === "verified"
                  ? <span className="shrink-0 rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2 py-0.5 text-[11.5px] font-semibold text-[#15803D]">{setupText("✓ Verified")}</span>
                  : c.status === "rejected" ? <span className="shrink-0 rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2 py-0.5 text-[11.5px] font-semibold text-[#B91C1C]">{setupText("Can't verify")}</span>
                  : <span className="shrink-0 rounded-full border border-[#F3D9A6] bg-[#FFF4E0] px-2 py-0.5 text-[11.5px] font-semibold text-[#8A5A06]">{setupText("Pending check")}</span>} />
            ))}
          </Box>
          <Box title={setupText("Documents")} action={client ? undefined : "Upload"} onAction={() => edit("documents")}>
            {f.documents.length === 0 ? <p className="py-2 text-[13px] text-muted-foreground">{setupText("No documents yet. Upload your company certificate and licences.")}</p> : f.documents.map((d, i) => (
              <RowTile key={d.id ?? i}
                icon={<span className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] bg-[#F3F4F6] text-muted-foreground"><FileText className="h-4 w-4" /></span>}
                title={d.name}
                sub={[d.type, d.checkedAt ? `checked ${fmtDate(d.checkedAt)}` : d.validUntil ? `valid until ${fmtMonth(d.validUntil)}` : null].filter(Boolean).join(" · ")}
                right={client ? (
                  <span className="flex shrink-0 items-center gap-2">
                    {d.checkedAt ? <span className="rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2 py-0.5 text-[11.5px] font-semibold text-[#15803D]">✓ {tr("Checked")}</span> : <span className="text-[11.5px] text-muted-foreground">{tr("Not checked yet")}</span>}
                    {d.url && <a href={d.url} target="_blank" rel="noopener noreferrer" className="text-[12.5px] font-semibold text-[#2563EB] hover:underline">{tr("View")}</a>}
                  </span>
                ) : d.checkedAt ? <span className="shrink-0 rounded-full border border-[#BBF7D0] bg-[#ECFDF3] px-2 py-0.5 text-[11.5px] font-semibold text-[#15803D]">{setupText("✓ Checked")}</span> : undefined} />
            ))}
          </Box>
        </div>

        <ClientFeedback f={f} client={!!client} />
      </div>
      </>}

      {/* Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3.5 text-[13.5px]">
        {client ? (
          <>
            {f.verifiedAt ? <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]"><ShieldCheck className="h-4 w-4" />{tr("Verified by PitchSnack on {date}").replace("{date}", fmtDate(f.verifiedAt))}</span>
              : <span className="inline-flex items-center gap-1.5 text-muted-foreground"><Info className="h-4 w-4" />{tr("PitchSnack hasn't verified this firm yet.")}</span>}
            <span className="text-muted-foreground">{tr("On PitchSnack since {date}").replace("{date}", fmtDate(f.liveSince))}</span>
          </>
        ) : inSetup ? (
          <>
            <span>{setupText("Draft · not visible in Browse advisors")}</span>
            <Button size="sm" onClick={openSetup} className="bg-[#1E2A4A] text-white hover:bg-[#1E2A4A]/90">{setupText("Finish setup to publish")}</Button>
          </>
        ) : f.status === "live" ? (
          <>
            <span>{setupText("Live in Browse advisors since")} {fmtDate(f.liveSince)}{views != null && ` · ${views} profile ${views === 1 ? "view" : "views"} this week`}</span>
            <span className="flex flex-col items-end gap-1">
              <Button variant="outline" size="sm" onClick={() => setWithdrawOpen(true)}>{setupText("Remove your company profile from listing")}</Button>
            </span>
          </>
        ) : f.verification?.state === "pending" ? (
          <>
            <PendingFooterText sentAt={f.verificationRequestedAt} />
          </>
        ) : f.verification?.state === "more_info" || f.verification?.state === "declined" ? (
          <>
            <span>{setupText("Fix what PitchSnack asked with Edit information, then register again.")}</span>
            <Button size="sm" className="bg-[#1E2A4A] text-white hover:bg-[#1E2A4A]/90" onClick={() => { setFailures([]); setReviewOpen(true); }}><Send className="mr-1.5 h-4 w-4" />{setupText("Post your profile online")}</Button>
          </>
        ) : f.status === "paused" ? (
          <>
            <span>{setupText("Hidden from Browse advisors since")} {fmtDate(f.updatedAt)}.</span>
            <Button size="sm" className="whitespace-normal bg-[#1E2A4A] text-center text-white hover:bg-[#1E2A4A]/90" disabled={busy} onClick={() => changeStatus("live")}>{setupText("List my company so that sellers and buyers can contact me")}</Button>
          </>
        ) : (
          <>
            <span className="inline-flex flex-wrap items-center gap-x-2"><DraftFooterText />{!complete && <span className="text-muted-foreground">{setupText("Finish the checklist first.")}</span>}</span>
            <PostOnlineButton size="md" disabled={!complete} title={complete ? undefined : "Complete the checklist first"} onClick={() => { setFailures([]); setReviewOpen(true); }} />
          </>
        )}
      </div>

      <ServicesDialog f={f} open={svcOpen} onOpenChange={(o) => { setSvcOpen(o); if (!o) setTimeout(() => svcBtn.current?.focus(), 0); }} />
      <AddressDialog f={f} open={addrOpen} onOpenChange={(o) => { setAddrOpen(o); if (!o) setTimeout(() => addrBtn.current?.focus(), 0); }} />
      {!client && <>
        <ReviewCompanyDialog open={reviewOpen} role="advisor" data={reviewData} failures={failures} submitting={reg.isPending}
          onEdit={(section) => { setReviewOpen(false); edit(section === "company" ? "company" : "firm"); }} onSubmit={() => reg.mutate()} onClose={() => setReviewOpen(false)} />
        <SentForApprovalDialog open={sentOpen} role="advisor" onClose={() => setSentOpen(false)} />
        <WithdrawDialog profile={{kind:"advisor",id:f.id}} open={withdrawOpen} role="advisor" busy={busy} onClose={() => setWithdrawOpen(false)}
          onConfirm={() => { setWithdrawOpen(false); void changeStatus("paused"); }} />
      </>}
    </div>
  );
}

function SetupBanner({ f, onOpen }: { f: AdvisorFirm; onOpen: () => void }) {
  const { n, N } = advisorSetupProgress(f);
  return (
    <div data-tour-banner data-tour-n={N} data-tour-m={4} className="flex flex-wrap items-center gap-4 rounded-[14px] border border-[#B9E6DF] bg-[#EFFAF8] px-[18px] py-4 dark:border-[#1F5A52] dark:bg-[#10302C]">
      <span className="hidden h-10 w-10 shrink-0 place-items-center rounded-[11px] bg-white text-[#0F766E] min-[860px]:grid dark:bg-background dark:text-[#5EEAD4]"><Flag className="h-5 w-5" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[14.5px] font-bold text-[#151A28] dark:text-foreground">{setupText(n === 0 ? "Set up your business profile" : "Finish setting up your firm profile")}</div>
        <p className="mt-0.5 text-[13px] text-[#434A5C] dark:text-muted-foreground">
          {setupText(n >= N ? `All ${N} questions are answered. Check your profile and save it, then publish it to Browse advisors.` : `Sellers and buyers can't find this firm yet. Answer ${N} short questions. It takes about 4 minutes and saves as you go.`)}
        </p>
        <div className="mt-2 flex items-center gap-2.5">
          <div className="h-1.5 w-[180px] overflow-hidden rounded-full border border-[#B9E6DF] bg-white dark:border-[#1F5A52] dark:bg-background"><div className="h-full bg-[#0F766E] dark:bg-[#5EEAD4]" style={{ width: `${(n / Math.max(1, N)) * 100}%` }} /></div>
          <span className="text-[12px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">{setupText(`${n} of ${N} answered`)}</span>
        </div>
      </div>
      <Button data-tour-btn data-setup-start onClick={onOpen} className="bg-[#1E2A4A] text-white hover:bg-[#1E2A4A]/90 max-[860px]:w-full">{setupText(n === 0 ? "Create business profile" : "Continue setup →")}</Button>
    </div>
  );
}

/* --------------------------- Edit services -------------------------------- */

export function ServiceTiles({ picked, onToggle }: { picked: string[]; onToggle: (s: string) => void }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {ADVISOR_SERVICES.map((s, i) => {
        const on = picked.includes(s.name);
        return (
          <label key={s.name} className={cn("flex cursor-pointer items-start gap-3 rounded-[12px] border p-3 transition-colors",
            on ? "border-[#0F766E] bg-[#F4FBFA] shadow-[inset_0_0_0_1px_#0F766E] dark:bg-muted/40" : "border-border hover:bg-muted/30")}>
            <input type="checkbox" checked={on} onChange={() => onToggle(s.name)} data-first={i === 0 || undefined} className="mt-2 h-[18px] w-[18px] shrink-0 accent-[#0F766E]" />
            <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[9px] bg-[#E0F5F2] text-[#0F766E]"><s.icon className="h-4 w-4" /></span>
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold">{tr(s.name)}</span>
              <span className="block text-[12.5px] text-[#6A7181]">{setupText(s.line)}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}

function ServicesDialog({ f, open, onOpenChange }: { f: AdvisorFirm; open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const save = useServerFn(saveAdvisorServices);
  const [picked, setPicked] = useState<string[]>(f.services);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setPicked(f.services); }, [open, f.services]);
  const toggle = (s: string) => setPicked((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  async function submit() {
    setBusy(true);
    try {
      await save({ data: { id: f.id, services: mergeServiceOrder(f.services, picked) } });
      await qc.invalidateQueries({ queryKey: ADVISOR_FIRMS_KEY });
      toast.success("Services saved.");
      onOpenChange(false);
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="top-[8vh] max-h-[84vh] max-w-[720px] translate-y-0 gap-0 overflow-hidden p-0"
        onOpenAutoFocus={(e) => { e.preventDefault(); (document.querySelector("[data-first]") as HTMLElement | null)?.focus(); }}
      >
        <div className="border-b border-border p-5 pr-12">
          <DialogTitle className="text-[18px]">{setupText("Your services")}</DialogTitle>
          <DialogDescription className="mt-1 text-[13.5px]">{setupText("Pick what")} {f.name}{setupText("offers. Sellers and buyers filter Browse advisors by these, and see each one with its fee on your profile.")}</DialogDescription>
        </div>
        <div className="max-h-[56vh] overflow-y-auto p-5"><ServiceTiles picked={picked} onToggle={toggle} /></div>
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3.5">
          {picked.length ? <span className="text-[13.5px] font-semibold text-[#0F766E]">{setupText(`${picked.length} selected`)}</span> : <span className="text-[13.5px] font-semibold text-[#B45309]">{setupText("Pick at least one service.")}</span>}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>{setupText("Cancel")}</Button>
            <Button disabled={!picked.length || busy} onClick={submit} className="bg-[#1E2A4A] text-white hover:bg-[#1E2A4A]/90">{setupText("Save services")}</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ----------------------------- Address box -------------------------------- */

function AddressDialog({ f, open, onOpenChange }: { f: AdvisorFirm; open: boolean; onOpenChange: (o: boolean) => void }) {
  const keyFn = useServerFn(getMapsEmbedKey);
  const { data } = useQuery({ queryKey: ["maps-embed-key"], queryFn: () => keyFn(), enabled: open, staleTime: Infinity });
  const q = encodeURIComponent(mapQuery(f));
  const site = f.website ? (/^https?:\/\//i.test(f.website) ? f.website : `https://${f.website}`) : null;
  const closeRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[640px] gap-0 p-0 [&>button.absolute]:hidden" onOpenAutoFocus={(e) => { e.preventDefault(); closeRef.current?.focus(); }}>
        <div className="flex items-center gap-3 border-b border-border p-5">
          <FirmLogo f={f} size={40} radius={10} ring={false} />
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-[17px]">{f.name}</DialogTitle>
            <DialogDescription className="text-[13px]">{setupText("Address and contact")}</DialogDescription>
          </div>
          <button ref={closeRef} type="button" onClick={() => onOpenChange(false)} aria-label={setupText("Close")} className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        <div className="space-y-4 p-5">
          <div className="rounded-[12px] border border-border px-4 py-1">
            <Fact label={setupText("Company name")}>{f.name}</Fact>
            <Fact label={setupText("Address")}>{fullAddress(f)}</Fact>
            <Fact label={setupText("Website")}>{site ? <a href={site} target="_blank" rel="noopener noreferrer" className="text-[#0F766E] hover:underline">{f.website}</a> : null}</Fact>
            <Fact label={setupText("Phone")}>{f.phone ? <a href={`tel:${f.phone.replace(/\s+/g, "")}`} className="hover:underline">{f.phone}</a> : null}</Fact>
          </div>
          {data?.key && (
            <iframe
              title={`Map of ${f.name}`}
              loading="lazy"
              className="aspect-[52/22] w-full rounded-[10px] border border-[#DCE0E5]"
              src={`https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(data.key)}&q=${q}`}
            />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" asChild><a href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noopener noreferrer"><Navigation className="mr-1.5 h-4 w-4" />{setupText("Directions")}</a></Button>
            <Button asChild className="bg-[#1E2A4A] text-white hover:bg-[#1E2A4A]/90"><a href={`https://www.google.com/maps/search/?api=1&query=${q}`} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1.5 h-4 w-4" />{setupText("Open in Google Maps")}</a></Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------- Client feedback ----------------------------- */

/** Header status pill: follows the profile's status and changes at once with it. */
function HeaderStatusPill({ status, label }: { status: AdvisorFirm["status"]; label: string }) {
  return (
    <span className="advisor-status-pill" data-status={status}>
      <span className="advisor-status-dot" aria-hidden />
      {label}
    </span>
  );
}

/** About: the firm's description, shared by Browse advisors' panel and My Company (which adds Edit). */
function AboutSection({ f, onEdit }: { f: AdvisorFirm; onEdit?: () => void }) {
  return (
    <section>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <div className="text-[11px] font-bold uppercase tracking-[.08em] text-[#6B7280]">{tr("About")}</div>
        {onEdit && <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={onEdit}><Pencil className="h-3.5 w-3.5" />{setupText("Edit")}</Button>}
      </div>
      {f.longDescription || f.description
        ? <p className="whitespace-pre-line text-[14px] leading-relaxed text-[#374151] dark:text-foreground/80">{f.longDescription || f.description}</p>
        : <p className="text-[14px] text-[#9CA3AF]">{tr("No description yet.")}</p>}
    </section>
  );
}

function ClientFacts({ f }: { f: AdvisorFirm }) {
  const band = dealBandLabels(f.dealBand);
  const sectors = f.sectorAgnostic || !f.sectors.length ? [tr("Sector agnostic")] : f.sectors.map(tr);
  const cell = (label: string, value: React.ReactNode, className = "") => <div className={className}><span>{tr(label)}</span><strong>{value || "—"}</strong></div>;
  return <div className="advisor-client-facts advisor-hover-box">
    {cell("Typical deal size", band ? <>{band.usd}<small>({band.thb})</small></> : null)}
    {cell("Team size", f.teamSize ? `${f.teamSize} ${tr("people")}` : null)}
    {cell("Languages", f.languages.map(tr).join(", "), "advisor-facts-languages")}
    {cell("Sectors", sectors.join(", "), "advisor-facts-sectors")}
  </div>;
}

export function ClientFeedback({ f, client }: { f: Pick<AdvisorFirm, "reviews">; client?: boolean }) {
  const { language } = useTranslation();
  const [all, setAll] = useState(false);
  const { n, avg, counts } = reviewStats(f.reviews);
  const shown = all ? f.reviews : f.reviews.slice(0, 3);
  return (
    <section>
      <div className="mb-2.5 flex items-center justify-between">
        <div className="text-[11px] font-bold uppercase tracking-[.08em] text-[#6B7280]">{setupText("Client feedback")}</div>
        {n > 3 && <Button variant="unstyled" onClick={() => setAll(v => !v)} className="advisor-text-action">{all ? tr("Show the latest 3") : tr("Show all {n} reviews").replace("{n}", String(n))}</Button>}
      </div>
      {n === 0 ? (
        <p className="text-[13.5px] text-muted-foreground"><strong className="text-foreground">{tr("No reviews yet.")}</strong> {client ? tr("Only sellers and buyers who engaged this firm through PitchSnack can rate it, once the work is done.") : tr("Sellers and buyers who engage you through PitchSnack can rate you once the work is done.")}</p>
      ) : (
        <>
          <div className="advisor-feedback-score advisor-hover-box">
            <div>
              <div><span className="text-[22px] font-bold">{avg.toFixed(1)}</span> <span className="text-[14px] text-[#6A7181]">{setupText("out of 5")}</span></div>
              <div className="mt-[5px]"><Stars value={avg} size={14} gap={1} /></div>
              <div className="advisor-review-count">{tr("{n} reviews from PitchSnack clients").replace("{n}", String(n))}</div>
            </div>
            <div className="space-y-0.5">
              {[5, 4, 3, 2, 1].map((lvl) => (
                <div key={lvl} className="advisor-review-bar">
                  <span className="w-7 shrink-0">{lvl} <span className="text-[#F59E0B]">★</span></span>
                  <div className="advisor-review-track"><div className="advisor-review-fill" style={{ width: `${(counts[lvl - 1] / n) * 100}%` }} /></div>
                  <span className="w-6 shrink-0 text-right">{counts[lvl - 1]}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2">
            {shown.map((r) => (
              <div key={r.id} className="advisor-review-row">
                {r.comment && <p>“{r.comment}”</p>}
                <div className="advisor-review-by"><Stars value={r.stars} size={12} gap={1} />
                  <span>{new Date(r.at).toLocaleDateString(language === "th" ? "th-TH" : "en-GB", { month: "short", year: "numeric" })} · {tr(r.role === "seller" ? "Seller" : "Buyer")}{r.detail ? ` · ${r.detail}` : ""}{r.service ? ` · ${tr(r.service)}` : ""}</span>
                  <span className="advisor-review-client"><Check size={12} />{tr("PitchSnack client")}</span>
                </div>
              </div>
            ))}
          </div>
          <p className="advisor-review-note">{setupText("Only sellers and buyers who engaged you through PitchSnack can rate you, once the work is done. Reviews show the client's role and sector, never their name, and you can't edit them.")}</p>
        </>
      )}
    </section>
  );
}
