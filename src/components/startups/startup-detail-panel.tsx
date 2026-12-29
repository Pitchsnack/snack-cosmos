import { ProfilePanelIdentity } from "@/components/my-business/profile-panel-head";
import { RegisterJobStatus } from "@/components/approvals/register-job-status";
import { useDbdJobs } from "@/components/approvals/use-dbd-jobs";
import { activeDbdJob } from "@/lib/dbd-job";
import { bizName } from "@/lib/biz-name";
import { AdminReportsControls, ReportsHubWindow } from "@/components/reports/reports-hub";
import { OwnershipPanelSlot, OwnershipMenuItem } from "@/components/handover/ownership";
import {
  DeleteDraftDialog,
  DeleteDraftMenuItem,
  useDraftDeleteState,
  type DeleteDraftTarget,
} from "@/components/common/delete-draft";
import { useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useIsMutating, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { autoEnrichFinancials, saveStartupFinancials } from "@/lib/financials-edit.functions";
import { updateStartup } from "@/lib/startups.functions";
import { Input } from "@/components/ui/input";
import { LogoPhotoAlert, EmptyLogoTile, MediaSpaces } from "@/components/my-business/missing-info";
import {
  MapPin,
  Calendar,
  Rocket,
  Pencil,
  Building2,
  Users,
  FileText,
  MoreVertical,
  Copy,
  Activity,
  Archive,
  Trash2,
  X,
  Check,
  Share2,
  BarChart3,
  Clock,
  Plus,
  Hash,
  Info,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { FavoriteToggle } from "@/components/startups/favorite-toggle";
import { useStartup } from "@/hooks/use-startup";
import { usePermissions } from "@/hooks/use-session-context";
import { GlobalStartupLineageBadge } from "@/components/global-startups/global-startup-lineage-badge";
import { PreviewNeedsReassignmentBadge } from "@/components/intake/needs-reassignment-badge";
import { ConnectionAction, ConnectionStateCard } from "@/components/startups/connection-action";
import { useConnectionState } from "@/hooks/use-connection-state";

import { ShareStartupDialog } from "@/components/startups/share-startup-dialog";
import { cn } from "@/lib/utils";
import { CompanyEntityPill } from "@/components/relationships/company-entity-pill";
import { StartupInfoBody } from "@/components/startups/startup-info-body";
import { useHasFinancials } from "@/hooks/use-has-financials";
import { useDeleteControlRecords } from "@/hooks/use-entity-control";

function monogram(name: string | null | undefined) {
  if (!name) return "";
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Financials shortcut. Colour-coded: solid emerald when Auto Enrich has already
 * produced data for the startup, muted outline when there is nothing yet.
 * The muted state first shows an information box with the company name and
 * Registered Number, so the user sees which record is about to be extracted.
 */
function FinancialsAction({
  id,
  isMyWorkspace,
  onClose,
  startupName,
  registeredName,
  registeredNumber,
}: {
  id: string;
  isMyWorkspace: boolean;
  onClose?: () => void;
  /** Identity shown in the pre-import information box. */
  startupName: string;
  registeredName?: string | null;
  registeredNumber?: string | null;
}) {
  const { hasData, prefetch } = useHasFinancials(id);
  const queryClient = useQueryClient();
  const enrichFinancials = useServerFn(autoEnrichFinancials);
  const saveFinancials = useServerFn(saveStartupFinancials);

  const saveStartup = useServerFn(updateStartup);

  const [queuedReg, setQueuedReg] = useState<string | null>(null);
  const jobs = useDbdJobs([queuedReg]);
  const jobBusy = activeDbdJob(queuedReg ? jobs.latest.get(queuedReg) : undefined);
  const mutationCount = useIsMutating({ mutationKey: ["financials-import", id] });
  const importing = jobBusy || mutationCount > 0;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  /** Editable Registered Number inside the import box. */
  const [numberDraft, setNumberDraft] = useState("");

  const runImport = useMutation({
    mutationKey: ["financials-import", id],
    mutationFn: async () => {
      const typed = numberDraft.trim();
      if (typed !== (registeredNumber?.trim() ?? "")) {
        await saveStartup({ data: { id, registeredNumber: typed || null } });
        await queryClient.invalidateQueries({ queryKey: ["startup", id] });
      }
      const result = await enrichFinancials({ data: { startupId: id } });
      if (result.status === "queued") {
        setQueuedReg(typed);
        void jobs.refreshJobs();
        void queryClient.invalidateQueries({ queryKey: ["dbd-jobs"] });
        return null;
      }
      if (result.status !== "ok" || !result.years?.length) {
        throw new Error(result.message ?? "Auto extraction returned no financial data.");
      }
      await saveFinancials({
        data: {
          startupId: id,
          years: result.years,
          ...(result.profile ? { profile: result.profile } : {}),
          provenance: {
            source: "DBD_DATA_WAREHOUSE",
            sourceReference: result.sourceReference ?? null,
            matchedRegisteredNumber: result.matchedRegisteredNumber ?? null,
            matchedRegisteredName: result.matchedRegisteredName ?? null,
            retrievedAt: result.retrievedAt ?? null,
          },
        },
      });
      return result.years.length;
    },
    onMutate: () => setImportError(null),
    onSuccess: async (count) => {
      if (count === null) {
        toast.info("Company register extraction queued. You can close this and come back.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["startup-financials", id] });
      await queryClient.invalidateQueries({ queryKey: ["company-info-th", id] });
      toast.success(`Imported ${count} fiscal year(s) from DBD.`);
      setConfirmOpen(false);
    },
    onError: (e) => {
      const message = e instanceof Error ? e.message : "Financial import failed.";
      setImportError(message);
      toast.error(message);
    },
  });

  const base =
    "h-10 gap-2 rounded-[9px] border-[1.5px] border-transparent bg-transparent px-3 text-[13.5px] font-semibold shadow-none";

  /** Registered name when the startup has one, otherwise the directory name. */
  const displayName = registeredName?.trim() || startupName;

  const content = (
    <>
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#15803D]" />
      <BarChart3 className="h-4 w-4" /> Financials
    </>
  );

  const trigger = importing ? (
    <Button
      size="sm"
      variant="ghost"
      disabled
      title="Importing financial data"
      aria-label="Importing financial data"
      className={cn(base, "!bg-[#FEF3E7] text-[#B45309] disabled:opacity-100")}
    >
      <Clock className="h-4 w-4 animate-pulse" /> Importing…
    </Button>
  ) : hasData ? (
    <Button
      asChild
      size="sm"
      variant="ghost"
      title="Financials available"
      aria-label="Financials available"
      onMouseEnter={prefetch}
      onFocus={prefetch}
      onPointerDown={prefetch}
      className={cn(
        base,
        "text-[#15803D] hover:bg-[#E9F5EE] hover:text-[#15803D] active:bg-[#D6EDDF]",
      )}
    >
      {isMyWorkspace ? (
        <Link to="/my-startups/$id/financials" params={{ id }} onClick={() => onClose?.()}>
          {content}
        </Link>
      ) : (
        <Link to="/startups/$id/financials" params={{ id }} onClick={() => onClose?.()}>
          {content}
        </Link>
      )}
    </Button>
  ) : (
    <Button
      size="sm"
      variant="ghost"
      title="No financials on record — import from DBD"
      aria-label="Add financials"
      onClick={() => {
        setImportError(null);
        setNumberDraft(registeredNumber?.trim() ?? "");
        setConfirmOpen(true);
      }}
      className={cn(
        base,
        "text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#6B7280] active:bg-[#E7E9ED]",
      )}
    >
      <Plus className="h-4 w-4" /> Add financials
    </Button>
  );

  return (
    <>
      {trigger}

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (importing) return;
          setConfirmOpen(open);
          if (!open) setImportError(null);
        }}
      >
        <DialogContent className="sm:max-w-[460px]">
          <DialogHeader>
            <DialogTitle>Import financial data</DialogTitle>
            <DialogDescription>
              Financial figures will be retrieved from the DBD Data Warehouse using the company
              details below. Nothing is saved until the extraction returns data.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-[10px] border border-border/70 bg-muted/40 p-3">
            <dl className="space-y-2.5">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Company name
                </dt>
                <dd className="mt-0.5 text-[14px] font-semibold leading-snug text-foreground">
                  {displayName}
                </dd>
                {registeredName?.trim() && registeredName.trim() !== startupName && (
                  <dd className="text-[12px] text-muted-foreground">
                    Listed in SnackPortal2 as {startupName}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Registered number
                </dt>
                <dd className="mt-1 flex items-center gap-1.5">
                  <Hash className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <Input
                    value={numberDraft}
                    onChange={(e) => setNumberDraft(e.target.value)}
                    disabled={importing}
                    maxLength={64}
                    inputMode="numeric"
                    aria-label="Registered number"
                    placeholder="e.g. 0105555078063"
                    className="h-9 bg-background text-[14px] font-semibold tabular-nums"
                  />
                </dd>
                <p className="mt-1 pl-5 text-[11.5px] text-muted-foreground">
                  Saved to the startup record when you start the extraction.
                </p>
              </div>
            </dl>
          </div>

          {!numberDraft.trim() && (
            <p className="flex items-start gap-2 rounded-[10px] border border-amber-300/60 bg-amber-50 px-3 py-2 text-[12.5px] text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Without a Registered Number the lookup matches on company name, which can return
              several companies or none.
            </p>
          )}

          {importError && (
            <p className="rounded-[10px] border border-destructive/40 bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
              {queuedReg && <RegisterJobStatus reg={queuedReg} />}
              {importError}
            </p>
          )}

          <DialogFooter className="gap-2 sm:gap-2">
            <Button variant="outline" disabled={importing} onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button disabled={importing} onClick={() => runImport.mutate()}>
              {importing ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Importing…
                </>
              ) : (
                <>
                  <BarChart3 className="mr-2 h-4 w-4" /> Start extraction
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function StartupDetailPanel({
  id,
  showEdit: _showEdit = true,
  compact = false,
  showPublication = false,
  workspace = "startups",
  onClose,
  myStartupsReturnSearch,
  returnSearch,
  onSelectInvestor,
  belowHeader,
  afterFounders,
  sectionEdit,
  financialsHeaderAction,
  replaceBody,
  extraMenuItems,
  headerPill,
  companyMenuEdit,
  companyMenuDeleteDraft,
  ownerMedia,
  hideHeader = false,
  ownerIdentity,
}: {
  id: string;
  /** Control supplies its stable shared identity row; owner pages keep this header. */
  hideHeader?: boolean;
  /** My Company identity only; retains the existing Share Info and report actions. */
  ownerIdentity?: { reference?: string | null; meta: string };
  /** Seller › My Company only: missing logo/photo alert, empty tiles; opens Images & Logo. */
  ownerMedia?: () => void;
  /** My Company only: completeness pill, placed before the ⋮ menu. */
  headerPill?: ReactNode;
  /** My Company only: turns ⋮ into the company menu with Edit information first. */
  companyMenuEdit?: () => void;
  /** My Company only: adds Delete draft under Edit information in the ⋮ menu. */
  companyMenuDeleteDraft?: Omit<DeleteDraftTarget, "name">;
  /** Rendered right under the header (profile tabs). */
  belowHeader?: ReactNode;
  /** Seller-only reports, placed after the canonical founder section. */
  afterFounders?: ReactNode;
  /** Seller › My Company only: Edit links on sections. */
  sectionEdit?: (
    key: "photos" | "description" | "facts" | "product" | "tags" | "founders" | "founders-add",
  ) => ReactNode;
  /** Seller-only replacement for the financials shortcut. */
  financialsHeaderAction?: ReactNode;
  /** When set, replaces the live panel body (Hidden profile / Compare / editor). */
  replaceBody?: ReactNode;
  /** Extra ⋮ menu items, shown after Edit. */
  extraMenuItems?: ReactNode;
  showEdit?: boolean;
  compact?: boolean;
  /** My Startups surfaces only: shows Publish / Unpublish to Startup Directory. */
  showPublication?: boolean;
  /** Which module owns this surface — keeps edit navigation inside that module. */
  workspace?: "startups" | "my-startups";
  onClose?: () => void;
  /** List state restored after editing from the My Startups information panel. */
  myStartupsReturnSearch?: {
    q?: string;
    stage?: string;
    sector?: string;
    hq?: string;
    ct?: string;
    ptag?: string;
    mtag?: string;
    sort?: "updated_desc" | "created_desc" | "name_asc" | "name_desc";
    view?: "grid" | "split" | "list";
    selected?: string;
    page?: number;
    fav?: boolean;
  };
  /** List state restored after editing from the Startup Directory panel. */
  returnSearch?: {
    q?: string;
    stage?: string;
    sector?: string;
    hq?: string;
    ct?: string;
    ptag?: string;
    mtag?: string;
    sort?: "updated_desc" | "created_desc" | "name_asc" | "name_desc";
    view?: "grid" | "split" | "list";
    selected?: string;
    page?: number;
    fav?: boolean;
  };
  /** When provided, investor chips open an in-place investor panel instead of navigating. */
  onSelectInvestor?: (id: string) => void;
}) {
  const isMyWorkspace = workspace === "my-startups";
  const directoryReturnSearch = returnSearch;

  const { data, error } = useStartup(id);
  const connectionState = useConnectionState(id);
  const { has, isControl } = usePermissions();
  const canManage = isControl || has("startups.write");
  const [confirm, setConfirm] = useState<null | "archive" | "delete">(null);
  const deleteStartup = useDeleteControlRecords();
  const qc = useQueryClient();
  const [draftDelOpen, setDraftDelOpen] = useState(false);
  const draftDelState = useDraftDeleteState("startup", id, !!companyMenuDeleteDraft);
  const [shareOpen, setShareOpen] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [reportsOpen, setReportsOpen] = useState(false);

  const handleCopyLink = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard?.writeText(`${window.location.origin}/startups/${id}`);
    }
  };

  if (error) {
    return (
      <div className="p-8 text-center text-sm text-destructive">
        Failed to load: {(error as Error)?.message ?? "Not found"}
      </div>
    );
  }
  // Still checking the session or loading: stay blank (no error before the query has failed).
  if (!data) return <div className="min-h-[40vh]" aria-hidden="true" />;

  const s = data;

  // Relationship counterpart: primary founder when available, else the startup.
  const primaryFounder = s.founders?.[0];
  const counterpartName = primaryFounder?.full_name || s.startup_name;
  const counterpartRole = primaryFounder
    ? [primaryFounder.position, s.startup_name].filter(Boolean).join(" · ")
    : (s.company_type ?? null);

  const mediaSlots = s.media.filter((m) => m.image_signed_url);

  return (
    <div className="space-y-[14px] text-foreground">
      {/* Header — follows the panel width (container query): under 600px the actions take their own row. */}
      {!hideHeader && <div data-company-panel-header="padded" className="@container">
        <header
          className={cn(
            "flex flex-col gap-3 @[600px]:flex-row @[600px]:items-start @[600px]:justify-between @[600px]:gap-4",
            compact && "pt-1",
            ownerIdentity && "@[600px]:items-center",
          )}
        >
          <div className={cn("flex min-w-0 gap-4", ownerIdentity ? "flex-1 items-center" : "items-start")}>
            <div
              className={cn(
                "flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
                ownerIdentity ? "h-[76px] w-[76px]" : "h-12 w-36",
                !(ownerMedia && !s.logo_signed_url) && "border border-border/60 bg-muted/30",
              )}
            >
              {s.logo_signed_url ? (
                <img src={s.logo_signed_url} alt="" className="h-full w-full object-contain" />
              ) : ownerMedia ? (
                <EmptyLogoTile onClick={ownerMedia} />
              ) : (
                <span className="text-sm font-semibold text-muted-foreground">
                  {monogram(s.startup_name)}
                </span>
              )}
            </div>
            {ownerIdentity ? <ProfilePanelIdentity title={bizName(s.startup_name)} meta={ownerIdentity.meta} reference={ownerIdentity.reference} weight="semibold" /> : (
            <div className="min-w-0 flex-1">
              <OwnershipPanelSlot id={s.id} />
              <h2
                className="line-clamp-2 text-2xl font-semibold tracking-tight leading-tight"
                title={bizName(s.startup_name)}
              >
                {bizName(s.startup_name)}
                {connectionState === "connected" && (
                  <span
                    className="ml-2 inline-flex items-center align-middle text-emerald-600 dark:text-emerald-400"
                    title="Connected"
                    aria-label="Connected"
                  >
                    <Check className="h-5 w-5" strokeWidth={2.5} />
                  </span>
                )}
                <PreviewNeedsReassignmentBadge
                  name={bizName(s.startup_name)}
                  domain="startup"
                  className="ml-2 align-middle"
                />
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-muted-foreground">
                {s.headquarters && <span>{s.headquarters}</span>}
                {s.headquarters && s.sector ? <span aria-hidden>·</span> : null}
                {s.sector ? <span>{s.sector}</span> : null}
              </div>
              <div className="mt-2">
                <GlobalStartupLineageBadge
                  sourceGlobalId={
                    (s as unknown as { source_global_id: string | null }).source_global_id
                  }
                  importedAt={(s as unknown as { imported_at: string | null }).imported_at}
                />
              </div>
            </div>
            )}
          </div>

          <div className="flex w-full min-w-0 flex-col gap-2 @[600px]:w-auto @[600px]:shrink-0 @[600px]:items-end">
            <div className="flex w-full flex-wrap items-center gap-x-[2px] gap-y-2 @[600px]:w-auto @[600px]:flex-nowrap">
              <div className="flex flex-wrap items-center gap-x-[2px] gap-y-2">
                {isMyWorkspace ? (
                  <Button
                    size="sm"
                    onClick={() => setShareOpen(true)}
                    className="gap-1.5 rounded-full bg-[hsl(263_70%_42%)] text-white hover:bg-[hsl(263_70%_36%)]"
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share Info
                  </Button>
                ) : (
                  <ConnectionAction startupRef={id} onShare={() => setShareOpen(true)} />
                )}
                {isControl && !isMyWorkspace ? (
                  <AdminReportsControls companyId={id} />
                ) : (
                  (financialsHeaderAction ?? (
                    <FinancialsAction
                      id={id}
                      isMyWorkspace={isMyWorkspace}
                      onClose={onClose}
                      startupName={bizName(s.startup_name)}
                      registeredName={
                        (s as unknown as { registered_name?: string | null }).registered_name
                      }
                      registeredNumber={
                        (s as unknown as { registered_number?: string | null }).registered_number
                      }
                    />
                  ))
                )}
              </div>
              <div className="ml-auto flex shrink-0 items-center">
                <FavoriteToggle id={id} size="md" className="ml-2 h-8 w-8" />

                {headerPill && <span className="ml-2">{headerPill}</span>}
                <DropdownMenu modal={companyMenuEdit ? false : undefined}>
                  <DropdownMenuTrigger asChild>
                    {companyMenuEdit ? (
                      <button
                        type="button"
                        aria-label={`${s.startup_name || "Company"} menu`}
                        aria-haspopup="menu"
                        className="ml-2 grid h-9 w-9 shrink-0 place-items-center rounded-[9px] border border-[#DCDFE5] bg-card text-[#434A5C] hover:bg-[#F2F4F7] hover:text-[#151A28] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:bg-[#F2F4F7] data-[state=open]:text-[#151A28] dark:border-border dark:text-muted-foreground dark:hover:bg-muted dark:data-[state=open]:bg-muted"
                      >
                        <MoreVertical className="h-[18px] w-[18px]" strokeWidth={2.2} />
                      </button>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground hover:text-foreground"
                        aria-label="More actions"
                      >
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    )}
                  </DropdownMenuTrigger>
                  <DropdownMenuContent
                    align="end"
                    sideOffset={companyMenuEdit ? 6 : undefined}
                    aria-label={companyMenuEdit ? s.startup_name || "Company" : undefined}
                    className={
                      companyMenuEdit
                        ? "min-w-[220px] rounded-[12px] border-[#E5E7EB] p-1.5 shadow-[0_12px_32px_rgba(16,24,40,.14),0_2px_6px_rgba(16,24,40,.06)] dark:border-border [&_[role=menuitem]]:h-10 [&_[role=menuitem]]:rounded-[8px] [&_[role=menuitem]]:px-3 [&_[role=menuitem]]:text-[14px] [&_[role=menuitem]]:font-medium"
                        : "w-52"
                    }
                  >
                    {companyMenuEdit && (
                      <>
                        <DropdownMenuItem onSelect={companyMenuEdit}>
                          <Pencil className="mr-2.5 h-4 w-4 text-[#5B6576]" /> Edit information
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-[#EEF0F3] dark:bg-border" />
                        {companyMenuDeleteDraft && (
                          <DeleteDraftMenuItem
                            state={draftDelState.data}
                            onPick={() => setDraftDelOpen(true)}
                          />
                        )}
                      </>
                    )}
                    <DropdownMenuItem onSelect={handleCopyLink}>
                      <Copy className="mr-2 h-4 w-4" /> Copy Link
                    </DropdownMenuItem>
                    {isControl && !isMyWorkspace ? (
                      <DropdownMenuItem onSelect={() => setReportsOpen(true)}>
                        <BarChart3 className="mr-2 h-4 w-4" />
                        Financials
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem asChild>
                        {isMyWorkspace ? (
                          <Link
                            to="/my-startups/$id/financials"
                            params={{ id }}
                            onClick={() => onClose?.()}
                          >
                            <BarChart3 className="mr-2 h-4 w-4" /> Financials
                          </Link>
                        ) : (
                          <Link
                            to="/startups/$id/financials"
                            params={{ id }}
                            onClick={() => onClose?.()}
                          >
                            <BarChart3 className="mr-2 h-4 w-4" /> Financials
                          </Link>
                        )}
                      </DropdownMenuItem>
                    )}

                    {companyMenuEdit ? null : canManage ? (
                      <DropdownMenuItem asChild>
                        {isMyWorkspace ? (
                          <Link
                            to="/my-startups"
                            search={{
                              ...myStartupsReturnSearch,
                              panel: id,
                              edit: "startup",
                              view: "private",
                              tab: "images",
                            }}
                          >
                            <Pencil className="mr-2 h-4 w-4" /> Edit
                          </Link>
                        ) : (
                          <Link
                            to="/startups"
                            search={{ ...directoryReturnSearch, editor: id, selected: id }}
                          >
                            <Pencil className="mr-2 h-4 w-4" /> Edit
                          </Link>
                        )}
                      </DropdownMenuItem>
                    ) : (
                      <DropdownMenuItem disabled>
                        <Pencil className="mr-2 h-4 w-4" /> Edit
                      </DropdownMenuItem>
                    )}
                    {extraMenuItems}
                    <OwnershipMenuItem id={s.id} />
                    <DropdownMenuItem disabled>
                      <Activity className="mr-2 h-4 w-4" /> View Activity / Audit
                      <span className="ml-auto text-[10px] text-muted-foreground">Soon</span>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={(e) => {
                        e.preventDefault();
                        setConfirm("archive");
                      }}
                      className="text-amber-600 focus:bg-amber-50 focus:text-amber-700 dark:focus:bg-amber-950/40"
                    >
                      <Archive className="mr-2 h-4 w-4" /> Archive
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={(e) => {
                        e.preventDefault();
                        setConfirm("delete");
                      }}
                      className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                      <Trash2 className="mr-2 h-4 w-4" /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </div>
          </div>
        </header>
      </div>}

      {ownerMedia && (
        <LogoPhotoAlert
          className="mt-[18px]"
          hasLogo={!!s.logo_signed_url}
          hasPhoto={mediaSlots.length > 0}
          onAdd={ownerMedia}
        />
      )}
      {belowHeader}
      {isControl && !isMyWorkspace && <AdminReportsControls companyId={id} strip />}
      {reportsOpen && (
        <ReportsHubWindow
          mode="admin"
          companyId={id}
          initialReport="statements"
          onClose={() => setReportsOpen(false)}
        />
      )}

      {/* Steps 2 & 4 — relationship state (Connect → Requested → Share) */}
      {!isMyWorkspace && !replaceBody && (
        <ConnectionStateCard
          startupRef={id}
          counterpartName={counterpartName}
          counterpartRole={counterpartRole}
        />
      )}

      <ShareStartupDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        startup={{
          name: s.startup_name,
          tagline: s.short_description,
          location: s.headquarters,
          website: s.website_url,
          logoUrl: s.logo_signed_url,
        }}
      />

      {companyMenuDeleteDraft && (
        <DeleteDraftDialog
          target={draftDelOpen ? { ...companyMenuDeleteDraft, name: s.startup_name || "" } : null}
          onClose={() => setDraftDelOpen(false)}
        />
      )}
      <AlertDialog open={confirm === "archive"} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive startup?</AlertDialogTitle>
            <AlertDialogDescription>
              This startup will be archived and removed from the active startup view. You can
              restore it later if archive restoration is supported.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled
              className="bg-amber-600 text-white hover:bg-amber-600/90"
              title="Backend integration pending"
            >
              Archive
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirm === "delete"} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete startup?</AlertDialogTitle>
            <AlertDialogDescription>
              This action may permanently remove the startup record. This cannot be undone unless
              recovery is supported.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteStartup.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleteStartup.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async (e) => {
                e.preventDefault();
                try {
                  const n = await deleteStartup.mutateAsync({ entity: "startup", ids: [id] });
                  if (!n) throw new Error("You don't have permission to delete this startup.");
                  toast.success("Startup deleted.");
                  setConfirm(null);
                  onClose?.();
                  // Drop cached data for the deleted startup so nothing refetches it.
                  const hasId = (k: readonly unknown[]) => JSON.stringify(k).includes(id);
                  qc.removeQueries({ predicate: (q) => hasId(q.queryKey) });
                  qc.invalidateQueries({ predicate: (q) => !hasId(q.queryKey) });
                } catch (err) {
                  toast.error(err instanceof Error ? err.message : "Delete failed.");
                }
              }}
            >
              {deleteStartup.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {replaceBody ? (
        replaceBody
      ) : !isMyWorkspace && connectionState === "requested" ? null : (
        <>
          {/* Media */}
          {ownerMedia && (
            <MediaSpaces
              photos={mediaSlots.map((m) => m.image_signed_url ?? "")}
              onAdd={ownerMedia}
              edit={sectionEdit?.("photos")}
            />
          )}
          {!ownerMedia && sectionEdit && mediaSlots.length > 0 && (
            <div className="-mb-1 flex justify-end">{sectionEdit("photos")}</div>
          )}
          {!ownerMedia && mediaSlots.length > 0 && (
            <div
              className={cn(
                "grid gap-3",
                mediaSlots.length === 1 ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3",
              )}
            >
              {mediaSlots.map((m) => {
                const single = mediaSlots.length === 1;
                return (
                  <button
                    key={m.slot}
                    type="button"
                    onClick={() => m.image_signed_url && setLightbox(m.image_signed_url)}
                    className={cn(
                      "block overflow-hidden rounded-lg bg-muted/40 text-left",
                      single ? "w-[48%] max-w-[50%]" : "aspect-video",
                    )}
                    style={single ? { aspectRatio: "64 / 25" } : undefined}
                  >
                    <img
                      src={m.image_signed_url ?? ""}
                      alt={m.caption ?? ""}
                      className={cn(
                        "h-full w-full transition duration-300 hover:scale-105",
                        single ? "object-cover object-center" : "object-cover",
                      )}
                    />
                  </button>
                );
              })}
            </div>
          )}

          {lightbox &&
            typeof document !== "undefined" &&
            createPortal(
              <LightboxOverlay url={lightbox} onClose={() => setLightbox(null)} />,
              document.body,
            )}

          {!ownerMedia && mediaSlots.length === 0 && (
            <Section icon={FileText} title="Media" right={sectionEdit?.("photos")}>
              <span className="text-sm text-muted-foreground">Not available</span>
            </Section>
          )}

          {/* Canonical Startup Information Panel body — identical on every surface */}
          <StartupInfoBody
            data={{
              name: s.startup_name,
              registeredName: s.registered_name,
              companyType: s.company_type,
              yearFounded: s.year_founded,
              investmentStage: s.investment_stage,
              companySize: s.company_size,
              revenue: s.last_year_revenue,
              headquarters: s.headquarters,
              region: s.region,
              city: s.city,
              website: s.website_url,
              email: s.email,
              linkedinUrl: s.linkedin_url,
              shortDescription: s.short_description,
              longDescription: s.long_description,
              sector: s.sector ?? null,
              businessModel: s.business_model ?? null,
              productTags: s.product_tags,
              marketTags: s.market_tags,
              regulatoryLicenses: s.regulatory_licenses ?? [],
              isoStandards: s.iso_standards ?? [],
              founders: s.founders.map((f) => ({
                id: f.id,
                fullName: f.full_name,
                position: f.position,
                bio: f.bio,
                linkedinUrl: f.linkedin_url,
              })),
            }}
            afterFounders={afterFounders}
            sectionEdit={sectionEdit}
          />

          {/* Investors */}
          {s.investors.length > 0 && (
            <Section
              icon={Users}
              title={`INVESTORS (${s.investors.length})`}
              right={
                <Link
                  to="/startups/$id/investors"
                  params={{ id }}
                  className="text-xs font-medium text-blue-900 hover:underline"
                >
                  View Investors →
                </Link>
              }
            >
              <div className="flex flex-wrap gap-2">
                {s.investors.map((i) => (
                  <CompanyEntityPill
                    key={i.id}
                    to={onSelectInvestor ? undefined : "/investors/$id"}
                    id={i.investor_id}
                    name={i.investor_name}
                    logoUrl={i.logo_signed_url}
                    onSelect={onSelectInvestor}
                  />
                ))}
              </div>
            </Section>
          )}
        </>
      )}
    </div>
  );
}

export function StartupDetailEmpty() {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/40 p-10 text-center">
      <Rocket className="mb-2 h-8 w-8 text-muted-foreground/60" />
      <p className="text-sm font-medium">Select a startup</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Pick a card on the left to see its intelligence here.
      </p>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
  right,
}: {
  icon: typeof Calendar;
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <section className="border-t border-border/50 pt-[11.2px]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
          {title}
        </h3>
        {right && <div className="shrink-0">{right}</div>}
      </div>
      <div>{children}</div>
    </section>
  );
}

function LightboxOverlay({ url, onClose }: { url: string; onClose: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const visible = hovered || focused;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-6"
      style={{ pointerEvents: "auto" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative inline-block"
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        data-testid="lightbox-hover-area"
      >
        <img
          src={url}
          alt=""
          className="block max-h-[67vh] max-w-[67vw] rounded-lg object-contain"
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          aria-label="Close image"
          className={cn(
            "absolute right-2 top-2 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-background/95 text-foreground shadow-md transition-opacity duration-150 hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            visible ? "opacity-100" : "opacity-0 pointer-events-none",
          )}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
