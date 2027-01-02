import { ProfileViewTabs } from "@/components/my-business/profile-view-tabs";
import { POPUP_HEAD, PopupClose } from "@/components/marketplace/popup-close";
import { useFavoriteStartups } from "@/hooks/use-favorites";
import { Search, RefreshCw, Eye, Lock } from "lucide-react";
import { ProfileFavoriteSwitch, ProfileSwitcher } from "@/components/my-business/profile-toolbar";
import { useState, useEffect, useRef } from "react";
import { StandardCardOwnerExtras } from "@/components/marketplace/standard-card-owner-extras";
import { markEditPushed } from "@/components/common/edit-info-popup";
import { SellerEditPopup } from "@/components/my-business/seller-edit-popup";
import { useNavigate } from "@tanstack/react-router";
import { useControlClients, useRefreshControlClients } from "@/hooks/use-control-clients";
import { useHiddenProfiles } from "@/hooks/use-hidden-profiles";
import { usePersona } from "@/hooks/use-marketplace";
import { useTranslation } from "@/i18n/language";
import {
  selectedProfiles,
  companySections,
  rootKey,
  isClientRoot,
  profileKey,
  type ClientKind,
  type ClientProfile,
  type ClientGroup,
} from "@/lib/control-client-groups";
import { SellerOwnerCardData } from "@/components/my-business/seller-owner-card";
import { AdminInvestorProfiles } from "@/components/my-business/admin-investor-profiles";
import { FirmPanel } from "@/components/advisor/advisor-my-company";
import { BuyerDetailLoader } from "@/components/my-business/buyer-detail-loader";
import { useControlProfileDetails } from "./control-profile-details";
import { ProfilePending } from "./profile-pending";
import { FirmCard } from "@/components/advisor/advisor-firm-card";
import { OwnerFirmListView, OwnerListHead } from "@/components/marketplace/owner-list-rows";
import { advisorOwnerStatus } from "@/lib/owner-status";
import {
  BusinessCard,
  FolderTab,
  SellerCompanyPanel,
} from "@/components/my-business/my-business-profiles";
import { useBrowseCardOpener } from "@/hooks/use-browse-card-opener";
import { CompanyScrollLayout } from "@/components/my-business/company-scroll-layout";
import { ViewToggle } from "@/components/shared/view-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { ClientContact } from "./client-contact";
import { ControlAddProfile } from "./control-add-profile";
import { ClientLeadDialog, ClientMoveDialog } from "./client-dialogs";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ShieldCheck } from "lucide-react";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { CompanyMenuExtra, CompanyProfileExtras } from "@/components/common/company-menu-extra";
import { EligibilityMarks, EligibilityPill } from "@/components/eligibility/eligibility-ui";
import { getControlEligibility } from "@/lib/eligibility-review.functions";
import {
  CONTROL_ELIGIBILITY_KEY,
  EligibilityCriteriaDialog,
  EligibilityToggleDialog,
} from "./eligibility-review-dialogs";
export function ControlCompany({ kind }: { kind: ClientKind }) {
  const namedOpened = useRef(false);
  const favoriteStartups = useFavoriteStartups();
  const refresh = useRefreshControlClients();
  const q = useControlClients(true),
    { language } = useTranslation(),
    { setPersona } = usePersona();
  const navigate = useNavigate();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const [mode, setMode] = useState<"profiles" | "grid" | "split" | "list">("profiles"),
    [favOnly, setFavOnly] = useState(false),
    [type, setType] = useState("all"),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [sector, setSector] = useState("all"),
    [hq, setHq] = useState("all"),
    [sort, setSort] = useState("group"),
    [openGroups, setOpenGroups] = useState<string[]>([]),
    [selected, setSelected] = useState<string | null>(null),
    [cardViews, setCardViews] = useState<Record<string, "public" | "private">>({}),
    [move, setMove] = useState<ClientProfile | null>(null),
    [lead, setLead] = useState<ClientGroup | null>(null),
    [details, setDetails] = useState(false);
  const visible = q.data
    ? selectedProfiles(q.data.profiles, q.data.groups, q.data.choice).filter((p) => p.kind === kind)
    : [];
  const first = [...visible].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  const section = first && companySections(visible, q.data?.groups ?? [], kind);
  const initialGroup =
    !first || !rootKey(first)
      ? "none"
      : (section?.many.find((g) => g.profiles.some((p) => p.id === first.id))?.key ?? "other");
  const clientsLoaded = !!q.data;
  useEffect(() => {
    setOpenGroups([initialGroup]);
    setSelected(null);
    setCardViews({});
    setDetails(false);
  }, [
    kind,
    q.data?.choice.clientMode,
    q.data?.choice.clientId,
    q.data?.choice.memberMode,
    q.data?.choice.memberId,
    clientsLoaded,
    initialGroup,
  ]);
  useEffect(() => {
    if (namedOpened.current || !q.data) return;
    namedOpened.current = true;
    const id = new URLSearchParams(window.location.search).get("open");
    if (
      id &&
      selectedProfiles(q.data.profiles, q.data.groups, q.data.choice).some(
        (p) => p.id === id && p.kind === kind,
      )
    )
      setSelected(id);
  }, [kind, q.data]);
  const hidden = useHiddenProfiles(kind === "seller");
  // Eligibility review by PitchSnack: Control only, seller businesses Managed by PitchSnack only.
  const eligibilityFn = useServerFn(getControlEligibility);
  const eligibility = useQuery({
    queryKey: CONTROL_ELIGIBILITY_KEY,
    queryFn: () => eligibilityFn(),
    enabled: kind === "seller",
    staleTime: 30_000,
    retry: false,
  });
  const [reviewFor, setReviewFor] = useState<ClientProfile | null>(null),
    [criteriaFor, setCriteriaFor] = useState<ClientGroup | null>(null);
  const reviewOn = (id: string) => !!eligibility.data?.on.includes(id);
  const reviewManaged = (id: string) =>
    kind === "seller" && !!eligibility.data?.managed.includes(id);
  const reviewClient = (p: ClientProfile) =>
    (q.data?.groups ?? []).find((g) => g.key === rootKey(p)) ?? null;
  const reviewMarks = Object.fromEntries(
    (kind === "seller" ? (eligibility.data?.refs ?? []) : []).map((ref) => [
      ref,
      { label: c("Investor pre-screening", "การคัดกรองนักลงทุนล่วงหน้า") },
    ]),
  );
  const reviewMenu = (id: string) => {
    const p = visible.find((x) => x.id === id);
    if (!p || !reviewManaged(id)) return null;
    return (
      <DropdownMenuItem onSelect={() => setReviewFor(p)}>
        <ShieldCheck className="h-4 w-4 text-[#5B6576] dark:text-muted-foreground" />
        {c("Eligibility review", "การตรวจสอบคุณสมบัติ")}
        <span className="er-menu-tag" data-on={reviewOn(id)}>
          {reviewOn(id) ? c("On", "เปิด") : c("Off", "ปิด")}
        </span>
      </DropdownMenuItem>
    );
  };
  const opener = useBrowseCardOpener<string>({ view: mode, onSelect: setSelected });
  const profiles = visible;
  const filtered = profiles
    .filter(
      (p) =>
        (!favOnly || (kind === "seller" && favoriteStartups.ids.has(p.id))) &&
        (type === "all" || p.type === type) &&
        (!search ||
          `${p.name} ${p.ref} ${p.sector ?? ""}`.toLowerCase().includes(search.toLowerCase())) &&
        (status === "all" ||
          (status === "none" && !rootKey(p)) ||
          (status === "live" && p.live) ||
          (status === "draft" && !p.live)) &&
        (sector === "all" || p.sector === sector) &&
        (hq === "all" || p.hq === hq),
    )
    .sort((a, b) =>
      sort === "name" ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt),
    );
  const sections = companySections(filtered, q.data?.groups ?? [], kind);
  // The cards on screen: folded client groups show none of theirs.
  const shown =
    q.data?.choice.clientMode !== "all" || sort !== "group"
      ? filtered
      : [
          ...(openGroups.includes("none") ? sections.missing : []),
          ...sections.many.filter((g) => openGroups.includes(g.key)).flatMap((g) => g.profiles),
          ...(openGroups.includes("other") ? sections.other : []),
        ];
  const loaded = useControlProfileDetails({
    kind,
    ids: profiles.map((p) => p.id),
    shownIds: [
      ...shown.map((p) => p.id),
      ...(opener.popupId ? [opener.popupId] : []),
      ...(selected ? [selected] : []),
    ],
    priorityId: selected ?? filtered[0]?.id,
  });
  if (!q.enabled) return null;
  if (q.error && !q.data)
    return (
      <div role="alert">
        {c("Could not load clients.", "ไม่สามารถโหลดลูกค้าได้")}{" "}
        <Button onClick={() => void q.refetch()}>{c("Retry", "ลองอีกครั้ง")}</Button>
      </div>
    );
  if (!q.data) return <p>{c("Loading clients…", "กำลังโหลดลูกค้า…")}</p>;
  const d = q.data;
  const chosen = d.groups.find(
    (g) => g.root.id === d.choice.clientId && g.root.kind === d.choice.clientKind,
  );
  const activeId = filtered.find((p) => p.id === selected)?.id ?? filtered[0]?.id ?? null;
  const viewFor = (id: string) => cardViews[id] ?? "public";
  const setCardView = (id: string, view: "public" | "private") => {
    setSelected(id);
    setCardViews((previous) => ({ ...previous, [id]: view }));
  };
  const pickerProfiles = profiles.map((p) => {
    const firm = kind === "advisor" ? loaded.firms.find((f) => f.id === p.id) : null;
    const name =
      kind === "advisor" && p.name === p.ref ? c("New firm profile", "โปรไฟล์บริษัทใหม่") : p.name;
    return { ...p, name: firm?.name || name, ref: p.ref || c("No ID yet", "ยังไม่มีรหัส") };
  });
  const groupedSplit =
    (mode === "split" || mode === "profiles") && sort === "group" && d.choice.clientMode === "all";
  const toggle = (key: string, ps: ClientProfile[]) => {
    if (groupedSplit) {
      setOpenGroups(openGroups.includes(key) ? [] : [key]);
      if (!openGroups.includes(key)) setSelected(ps[0]?.id ?? null);
    } else setOpenGroups((v) => (v.includes(key) ? v.filter((x) => x !== key) : [...v, key]));
  };
  const sts = loaded.sellers;
  const pending = (id: string, shape: "card" | "row" | "panel") => (
    <ProfilePending
      shape={shape}
      missing={loaded.state(id) === "missing"}
      message={c("This profile couldn't be loaded.", "ไม่สามารถโหลดโปรไฟล์นี้ได้")}
      retryLabel={c("Retry", "ลองอีกครั้ง")}
      onRetry={() => loaded.retry(id)}
    />
  );
  const edit = (p: ClientProfile) => {
    setPersona(p.kind);
    markEditPushed();
    return p.kind === "seller"
      ? navigate({ to: "/my-startups", search: { edit: "startup", panel: p.id } as never })
      : navigate({
          to: "/marketplace/my-company",
          search: {
            edit: "profile",
            ...(p.kind === "buyer" ? { investor: p.id } : { firm: p.id }),
            from: "private",
          } as never,
        });
  };
  const actions = (p: ClientProfile) =>
    !rootKey(p) ? (
      <div className="control-client-actions">
        <Button
          data-client-action={p.id}
          variant="outline"
          className="control-assign-button"
          size="sm"
          onClick={() => setMove(p)}
        >
          {c("Assign to client", "กำหนดลูกค้า")}
        </Button>
      </div>
    ) : null;
  const card = (p: ClientProfile) => {
    const st = sts.find((s) => s.id === p.id),
      f = loaded.firms.find((f) => f.id === p.id);
    return (
      <div
        key={profileKey(p.kind, p.id)}
        data-client-profile={p.id}
        data-company-selected={p.id === activeId}
      >
        <StandardCardOwnerExtras.Provider
          value={
            mode === "list"
              ? null
              : {
                  afterName: null,
                  footer: actions(p),
                }
          }
        >
          {loaded.state(p.id) !== "ready" ? (
            pending(p.id, mode === "list" ? "row" : "card")
          ) : mode !== "list" && kind === "seller" && st ? (
            <BusinessCard
              s={st}
              view={viewFor(p.id)}
              onSelect={() => opener.open(p.id)}
              onView={(v) => setCardView(p.id, v)}
            />
          ) : kind === "seller" && st ? (
            <SellerOwnerCardData
              s={st}
              row={hidden.byStartup.get(p.id)}
              list={mode === "list"}
              selected={p.id === activeId}
              onSelect={() => opener.open(p.id)}
            />
          ) : kind === "buyer" ? (
            <AdminInvestorProfiles
              ids={[p.id]}
              part={mode === "list" ? "directory" : "list"}
              folderCards={mode !== "list"}
              openId={activeId ?? undefined}
              view={viewFor(p.id)}
              onView={(v) => setCardView(p.id, v)}
              mode={mode === "list" ? "list" : "grid"}
              onSelect={opener.open}
            />
          ) : f ? (
            mode === "list" ? (
              <OwnerFirmListView
                items={[f]}
                status={advisorOwnerStatus}
                ratings={{}}
                onOpen={opener.open}
              />
            ) : (
              <div className="standard-card-frame">
                {
                  <div role="tablist" data-card-tabs className="standard-card-tabs relative z-10">
                    <FolderTab
                      side="left"
                      active={viewFor(p.id) === "public"}
                      icon={<Eye className="h-4 w-4 shrink-0" />}
                      title={c("Listing view", "มุมมองประกาศ")}
                      sub={c("Seller and buyer preview", "ตัวอย่างสำหรับผู้ขายและผู้ซื้อ")}
                      open={activeId === p.id}
                      tone="indigo"
                      onClick={() => setCardView(p.id, "public")}
                    />
                    <FolderTab
                      side="right"
                      active={viewFor(p.id) === "private"}
                      icon={<Lock className="h-4 w-4 shrink-0" />}
                      title={c("Exclusive view", "มุมมองพิเศษ")}
                      sub={c("Shared after NDA", "แชร์หลังลงนาม NDA")}
                      open={activeId === p.id}
                      tone="green"
                      onClick={() => setCardView(p.id, "private")}
                    />
                  </div>
                }
                <FirmCard
                  f={f}
                  ownerStatus={advisorOwnerStatus(f)}
                  onClick={() => opener.open(p.id)}
                />
              </div>
            )
          ) : null}
        </StandardCardOwnerExtras.Provider>
        {mode === "list" && actions(p)}
      </div>
    );
  };
  const items = (ps: ClientProfile[]) => (
    <div
      className={`control-client-items ${mode === "list" ? "is-list" : mode === "grid" ? "standard-card-grid" : "is-column"}`}
    >
      {mode === "list" && (
        <OwnerListHead
          kind={kind === "seller" ? "listing" : kind === "buyer" ? "investor" : "advisor"}
        />
      )}{" "}
      {ps.map(card)}
    </div>
  );
  const group = (key: string, name: string, ps: ClientProfile[], g?: ClientGroup) => (
    <section
      className={groupedSplit ? "control-split-group" : undefined}
      key={key}
      id={`client-group-${key.replaceAll(":", "-")}`}
    >
      <div className={`control-group-heading ${key === "none" ? "needs-client" : ""}`}>
        <Button
          variant="unstyled"
          className="control-group-toggle"
          aria-expanded={openGroups.includes(key)}
          onClick={() => toggle(key, ps)}
        >
          <span className="control-group-chevron" aria-hidden>
            ⌄
          </span>
          <span
            className={`control-group-avatar ${key === "none" ? "needs-client" : key === "other" ? "other" : ""}`}
            aria-hidden
          >
            {key === "none"
              ? "!"
              : key === "other"
                ? "…"
                : name
                    .split(/\s+/)
                    .map((word) => word[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase()}
          </span>
          <span className="control-group-copy">
            <b>{name}</b>
            <small>
              {ps.length}{" "}
              {kind === "seller"
                ? c("businesses", "ธุรกิจ")
                : kind === "buyer"
                  ? c("investor profiles", "โปรไฟล์นักลงทุน")
                  : c("firm profiles", "โปรไฟล์บริษัท")}{" "}
              ·{" "}
              {key === "none"
                ? c("assign each to a client", "กำหนดลูกค้าให้แต่ละโปรไฟล์")
                : key === "other"
                  ? c("Clients with one business or profile", "ลูกค้าที่มีธุรกิจหรือโปรไฟล์เดียว")
                  : (d.members.find((m) => m.id === g?.leadId)?.name ??
                    c("No lead", "ยังไม่มีผู้ดูแล"))}
            </small>
          </span>
        </Button>
        <div className="control-group-tags">
          {g && kind === "seller" && ps.some((p) => reviewManaged(p.id)) && (
            <span className="er-group-tools">
              <EligibilityPill>
                {c(
                  `${ps.filter((p) => reviewOn(p.id)).length} of ${ps.length} with eligibility review`,
                  `${ps.filter((p) => reviewOn(p.id)).length} จาก ${ps.length} มีการตรวจสอบคุณสมบัติ`,
                )}
              </EligibilityPill>
              <Button size="sm" className="er-navy-button" onClick={() => setCriteriaFor(g)}>
                {c("Eligibility criteria", "เกณฑ์คุณสมบัติ")}
              </Button>
            </span>
          )}
          {g && d.admin && (
            <Button variant="link" size="sm" onClick={() => setLead(g)}>
              {c("Change lead", "เปลี่ยนผู้ดูแล")}
            </Button>
          )}
          {ps.some((p) => !p.live) && (
            <span className="control-amber-chip control-not-live-chip">
              {ps.filter((p) => !p.live).length} {c("not live", "ยังไม่เผยแพร่")}
            </span>
          )}
          {key === "none" && (
            <span className="control-amber-chip">{c("Needs a client", "ต้องระบุลูกค้า")}</span>
          )}
        </div>
      </div>
      {openGroups.includes(key) &&
        (groupedSplit
          ? (() => {
              const current = ps.find((p) => p.id === activeId) ?? ps[0];
              return current ? twoColumns(items(ps), current, true) : null;
            })()
          : items(ps))}
    </section>
  );
  const panel = (id: string | null) => {
    if (!id)
      return <p className="p-6 text-muted-foreground">{c("Choose a profile", "เลือกโปรไฟล์")}</p>;
    if (loaded.state(id) !== "ready") return pending(id, "panel");
    const st = sts.find((s) => s.id === id),
      f = loaded.firms.find((f) => f.id === id);
    const content =
      kind === "seller" && st ? (
        <SellerCompanyPanel key={id} s={st} view={viewFor(id)} onView={(v) => setCardView(id, v)} />
      ) : kind === "buyer" ? (
        <AdminInvestorProfiles
          ids={[id]}
          openId={id}
          part="panel"
          sharedPanel
          view={viewFor(id)}
          onView={(v) => setCardView(id, v)}
        />
      ) : f ? (
        <FirmPanel
          f={f}
          panelView={viewFor(id)}
          viewTabs={<ProfileViewTabs view={viewFor(id)} onView={(v) => setCardView(id, v)} />}
        />
      ) : null;
    const profile = profiles.find((p) => p.id === id);
    const client = profile && rootKey(profile);
    const clientName = d.groups.find((g) => g.key === client)?.root.name;
    const clientLabel =
      profile && client
        ? isClientRoot(profile)
          ? c("★ Client profile", "★ โปรไฟล์หลักของลูกค้า")
          : clientName
            ? c(`Client: ${clientName}`, `ลูกค้า: ${clientName}`)
            : null
        : null;
    return (
      <CompanyProfileExtras.Provider
        value={{
          clientLabel,
          removeLabel: c("Remove from portfolio…", "นำออกจากพอร์ต…"),
          onRemove: profile && client ? () => setMove(profile) : null,
        }}
      >
        {content}
      </CompanyProfileExtras.Provider>
    );
  };
  const twoColumns = (
    left: React.ReactNode,
    current: ClientProfile | undefined,
    grouped = false,
  ) => (
    <CompanyScrollLayout
      mode={mode}
      pageScroll={grouped}
      className={grouped ? "control-split-body" : "control-two-columns"}
      listClassName="control-split-list"
      panelClassName="control-split-panel"
      resetKey={`${kind}:${d.choice.clientMode}:${d.choice.clientId}:${search}:${status}`}
      selectedKey={current?.id}
      listLabel={c("Profiles", "โปรไฟล์")}
      panelLabel={c("Profile details", "รายละเอียดโปรไฟล์")}
      list={left}
      panel={
        <>
          <div data-control-preview>{panel(current?.id ?? null)}</div>
          {current && (
            <ClientContact
              profile={current}
              group={d.groups.find((g) => g.key === rootKey(current))}
              members={d.members}
              onAssign={() => setMove(current)}
            />
          )}
        </>
      }
    />
  );
  const list =
    d.choice.clientMode !== "all" || sort !== "group" ? (
      items(filtered)
    ) : (
      <div className="space-y-2">
        {sections.missing.length > 0 &&
          group("none", c("No client", "ไม่มีลูกค้า"), sections.missing)}
        {sections.many.map((g) => group(g.key, g.root.name, g.profiles, g))}
        {sections.other.length > 0 && group("other", c("Other", "อื่น ๆ"), sections.other)}
      </div>
    );
  const plural =
    kind === "seller"
      ? c("businesses", "ธุรกิจ")
      : kind === "buyer"
        ? c("investor profiles", "โปรไฟล์นักลงทุน")
        : c("firm profiles", "โปรไฟล์บริษัท");
  const count = profiles.length;
  const subtitle =
    kind === "seller"
      ? c(
          `${count} business${count === 1 ? "" : "es"} you manage`,
          `ธุรกิจที่คุณดูแล ${count} รายการ`,
        )
      : kind === "buyer"
        ? c(
            `${count} investor profile${count === 1 ? "" : "s"} you manage`,
            `โปรไฟล์นักลงทุนที่คุณดูแล ${count} รายการ`,
          )
        : c(
            `${count} firm profile${count === 1 ? "" : "s"} you manage`,
            `โปรไฟล์บริษัทที่คุณดูแล ${count} รายการ`,
          );
  const searchPlaceholder =
    kind === "seller"
      ? c("Search my businesses by name, sector…", "ค้นหาธุรกิจของฉันตามชื่อ ภาคธุรกิจ…")
      : kind === "buyer"
        ? c("Search investor profiles…", "ค้นหาโปรไฟล์นักลงทุน…")
        : c("Search firm profiles…", "ค้นหาโปรไฟล์บริษัท…");
  const changeMode = (next: typeof mode) => {
    if ((next === "split" || next === "profiles") && sort === "group") {
      const key = openGroups[0];
      setOpenGroups(key ? [key] : []);
      const ps =
        key === "none"
          ? sections.missing
          : key === "other"
            ? sections.other
            : sections.many.find((g) => g.key === key)?.profiles;
      setSelected(ps?.[0]?.id ?? null);
    }
    setMode(next);
  };
  const toolbar = (
    <div className="control-company-toolbar">
      <ProfileFavoriteSwitch
        checked={favOnly}
        count={
          kind === "seller" ? profiles.filter((p) => favoriteStartups.ids.has(p.id)).length : 0
        }
        label={
          favOnly
            ? c("Show all profiles", "แสดงโปรไฟล์ทั้งหมด")
            : c("Show only favorites", "แสดงเฉพาะรายการโปรด")
        }
        onChange={() => setFavOnly(!favOnly)}
      />
      <Button
        variant={mode === "profiles" ? "default" : "outline"}
        aria-pressed={mode === "profiles"}
        onClick={() => changeMode("profiles")}
      >
        {c("Profiles", "โปรไฟล์")}
      </Button>
      <ViewToggle
        className="control-company-views"
        value={mode === "profiles" ? ("" as never) : mode}
        onChange={changeMode}
      />
      <ProfileSwitcher
        items={pickerProfiles}
        value={activeId}
        placeholder={c("Profile", "โปรไฟล์")}
        onChange={setSelected}
      />
      <ControlAddProfile kind={kind} />
    </div>
  );
  return (
    <BuyerDetailLoader.Provider value={loaded.buyerLoader}>
      <CompanyMenuExtra.Provider value={kind === "seller" ? reviewMenu : null}>
        <EligibilityMarks.Provider value={reviewMarks}>
          <div className="control-company space-y-5" data-company-mode={mode}>
            <div className="control-company-title-row">
              <div className="min-w-0">
                <h1 tabIndex={-1} className="text-3xl font-semibold">
                  {c("My Company", "บริษัทของฉัน")}
                </h1>
                <p className="control-company-subtitle mt-1 text-sm text-muted-foreground">
                  {subtitle}
                </p>
              </div>
              {toolbar}
            </div>
            {chosen && (
              <div className="rounded-xl border bg-card p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <h2 className="flex-1 text-xl font-semibold">{chosen.root.name}</h2>
                  <Button variant="ghost" onClick={() => void edit(chosen.root)}>
                    {c("Edit client", "แก้ไขลูกค้า")}
                  </Button>
                  <Button variant="ghost" onClick={() => setDetails(!details)}>
                    {c("Details", "รายละเอียด")}
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  {c("Client since", "เป็นลูกค้าตั้งแต่")}{" "}
                  {chosen.root.since
                    ? new Date(chosen.root.since).toLocaleDateString(
                        language === "th" ? "th-TH" : "en-GB",
                        { month: "long", year: "numeric" },
                      )
                    : "—"}{" "}
                  · {c("Managed by PitchSnack", "ดูแลโดย PitchSnack")}
                </p>
                <div className="control-client-dashboard">
                  {(["seller", "buyer", "advisor"] as ClientKind[]).map((k) => (
                    <button
                      key={k}
                      onClick={() => {
                        setPersona(k);
                        void navigate({
                          to: k === "seller" ? "/my-startups" : "/marketplace/my-company",
                        });
                      }}
                    >
                      <b>{chosen.profiles.filter((p) => p.kind === k).length}</b>
                      {k === "seller"
                        ? c("Businesses", "ธุรกิจ")
                        : k === "buyer"
                          ? c("Investor profiles", "โปรไฟล์นักลงทุน")
                          : c("Firm profiles", "โปรไฟล์บริษัท")}
                      <small className="block">
                        {chosen.profiles.filter((p) => p.kind === k && p.live).length}{" "}
                        {c("live", "เผยแพร่")} ·{" "}
                        {chosen.profiles.filter((p) => p.kind === k && !p.live).length}{" "}
                        {c("not live", "ยังไม่เผยแพร่")}
                      </small>
                    </button>
                  ))}
                  <div>
                    <b>{q.extrasPending ? "…" : chosen.deals}</b>
                    {c("Open deals", "ดีลที่เปิดอยู่")}
                  </div>
                  <div>
                    <b>{q.extrasPending ? "…" : chosen.unread}</b>
                    {c("Unread messages", "ข้อความที่ยังไม่ได้อ่าน")}
                  </div>
                </div>
                {details && (
                  <div className="grid gap-2 text-sm">
                    <p>
                      {c("Client profile", "โปรไฟล์หลักของลูกค้า")}: {chosen.root.name} ·{" "}
                      {chosen.root.ref}
                    </p>
                    <p>
                      {c("Registration number", "เลขทะเบียน")}: {chosen.root.registration ?? "—"}
                      {chosen.root.registrationChecked && (
                        <span className="ml-2 text-muted-foreground">
                          ✓ {c("Company register", "ทะเบียนบริษัท")}
                        </span>
                      )}
                    </p>
                    <p>
                      {c("Lead", "ผู้ดูแล")}:{" "}
                      {d.members.find((m) => m.id === chosen.leadId)?.name ?? "—"}{" "}
                      {d.admin && (
                        <Button size="sm" variant="ghost" onClick={() => setLead(chosen)}>
                          {c("Change", "เปลี่ยน")}
                        </Button>
                      )}
                    </p>
                    <p>
                      {c("Main contact", "ผู้ติดต่อหลัก")}: {chosen.root.contact ?? "—"}
                    </p>
                    <p>
                      {c("Email", "อีเมล")}: {chosen.root.email ?? "—"}
                    </p>
                    <p>
                      {c("Workspace", "พื้นที่ทำงาน")}:{" "}
                      {chosen.root.workspaceId
                        ? (d.workspaceNames?.[chosen.root.workspaceId] ?? "Control")
                        : "Control"}
                    </p>
                  </div>
                )}
              </div>
            )}
            <div className="control-company-filters">
              <div className="control-company-search-box">
                <Search aria-hidden className="h-4 w-4 shrink-0 text-muted-foreground" />
                <Input
                  aria-label={c("Search profiles", "ค้นหาโปรไฟล์")}
                  className="control-company-search"
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger className="w-auto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{c("All types", "ทุกประเภท")}</SelectItem>
                  {[...new Set(profiles.map((p) => p.type).filter((t): t is string => !!t))].map(
                    (t) => (
                      <SelectItem key={t} value={t}>
                        {t}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-auto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{c("All statuses", "ทุกสถานะ")}</SelectItem>
                  <SelectItem value="none">
                    {c("No client", "ไม่มีลูกค้า")} ({profiles.filter((p) => !rootKey(p)).length})
                  </SelectItem>
                  <SelectItem value="live">{c("Live", "เผยแพร่แล้ว")}</SelectItem>
                  <SelectItem value="draft">{c("Not live", "ยังไม่เผยแพร่")}</SelectItem>
                </SelectContent>
              </Select>
              {(
                [
                  [sector, setSector, "Sector"],
                  [hq, setHq, "HQ"],
                ] as const
              ).map(([value, set, label]) => (
                <Select key={label} value={value} onValueChange={set}>
                  <SelectTrigger className="w-auto">
                    <SelectValue placeholder={label} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{label}</SelectItem>
                    {[
                      ...new Set(
                        profiles
                          .map((p) => (label === "Sector" ? p.sector : p.hq))
                          .filter((x): x is string => !!x),
                      ),
                    ].map((x) => (
                      <SelectItem key={x} value={x}>
                        {x}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ))}
              <Select
                value={sort}
                onValueChange={(next) => {
                  if (next === "group" && (mode === "split" || mode === "profiles")) {
                    const key = openGroups[0];
                    setOpenGroups(key ? [key] : []);
                    const ps =
                      key === "none"
                        ? sections.missing
                        : key === "other"
                          ? sections.other
                          : sections.many.find((g) => g.key === key)?.profiles;
                    setSelected(ps?.[0]?.id ?? null);
                  }
                  setSort(next);
                }}
              >
                <SelectTrigger className="w-auto">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="group">{c("Group by client", "จัดกลุ่มตามลูกค้า")}</SelectItem>
                  <SelectItem value="updated">{c("Recently updated", "อัปเดตล่าสุด")}</SelectItem>
                  <SelectItem value="name">{c("Name A–Z", "ชื่อ ก–ฮ")}</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={() => void refresh()}>
                <RefreshCw aria-hidden className="h-4 w-4" />
                {c("Refresh", "รีเฟรช")}
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">
              {chosen ? (
                `${chosen.root.name} · ${filtered.length} ${plural}`
              ) : (
                <>
                  <strong>{filtered.length}</strong> {c("in all", "ทั้งหมด")} ·{" "}
                  <strong>{sections.many.length}</strong>{" "}
                  {c(
                    `${sections.many.length === 1 ? "client" : "clients"} with several`,
                    "ลูกค้าที่มีหลายโปรไฟล์",
                  )}{" "}
                  · <strong>{sections.other.length}</strong> {c("under Other", "ในอื่น ๆ")}
                  {sections.missing.length > 0 && (
                    <>
                      {" "}
                      ·{" "}
                      <button
                        className="control-amber-chip control-client-warning"
                        onClick={() => {
                          setOpenGroups((v) =>
                            groupedSplit ? ["none"] : [...new Set([...v, "none"])],
                          );
                          if (groupedSplit) setSelected(sections.missing[0]?.id ?? null);
                          document
                            .getElementById("client-group-none")
                            ?.scrollIntoView({ block: "start" });
                        }}
                      >
                        ⚠ {sections.missing.length} {c("without a client", "รายการที่ไม่มีลูกค้า")}
                      </button>
                    </>
                  )}
                </>
              )}
            </p>
            {q.extrasError && (
              <div role="alert" className="flex items-center gap-3">
                <span>{c("Could not load clients.", "ไม่สามารถโหลดลูกค้าได้")}</span>
                <Button size="sm" variant="outline" onClick={() => void q.retryExtras()}>
                  {c("Retry", "ลองอีกครั้ง")}
                </Button>
              </div>
            )}
            {loaded.failed && (
              <div
                role="alert"
                data-profiles-failed
                className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-2 text-sm"
              >
                <span>
                  {c("Some profiles couldn't be loaded.", "ไม่สามารถโหลดโปรไฟล์บางรายการได้")}
                </span>
                <Button size="sm" variant="outline" onClick={() => loaded.retry()}>
                  {c("Retry", "ลองอีกครั้ง")}
                </Button>
              </div>
            )}
            {filtered.length === 0 ? (
              <p>
                {chosen
                  ? `${chosen.root.name} ${c("has no", "ไม่มี")} ${plural}. ${c("Pick another tab, or add one here.", "เลือกแท็บอื่นหรือเพิ่มโปรไฟล์ที่นี่")}`
                  : c("No profiles in this selection.", "ไม่มีโปรไฟล์ที่ตรงกับการเลือก")}
              </p>
            ) : groupedSplit ? (
              list
            ) : mode === "profiles" || mode === "split" ? (
              twoColumns(
                list,
                filtered.find((p) => p.id === activeId),
              )
            ) : (
              list
            )}
            <Dialog open={!!opener.popupId} onOpenChange={(o) => !o && opener.close()}>
              <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[1000px] [&>button.absolute]:hidden">
                <div className={POPUP_HEAD}>
                  <DialogTitle className="flex-1">{c("Profile", "โปรไฟล์")}</DialogTitle>
                  <PopupClose />
                </div>
                {panel(opener.popupId)}
              </DialogContent>
            </Dialog>
            {move && (
              <ClientMoveDialog
                profile={move}
                workspace={d}
                onClose={() => {
                  const id = move.id;
                  setMove(null);
                  requestAnimationFrame(() => {
                    const el =
                      document.querySelector<HTMLElement>(`[data-client-action="${id}"]`) ??
                      document.querySelector<HTMLElement>("h1");
                    el?.focus();
                  });
                }}
              />
            )}{" "}
            {lead && <ClientLeadDialog group={lead} workspace={d} onClose={() => setLead(null)} />}
            {kind === "seller" && (
              <SellerEditPopup fallbackView={activeId ? viewFor(activeId) : "public"} />
            )}
            {reviewFor &&
              (() => {
                const g = reviewClient(reviewFor);
                const clientName = g?.root.name ?? reviewFor.name;
                return (
                  <EligibilityToggleDialog
                    business={{ id: reviewFor.id, name: reviewFor.name, ref: reviewFor.ref }}
                    clientName={clientName}
                    summary={
                      eligibility.data?.summary[g?.key ?? profileKey("seller", reviewFor.id)] ??
                      c("no must-pass rules yet", "ยังไม่มีกฎที่ต้องผ่าน")
                    }
                    on={reviewOn(reviewFor.id)}
                    onClose={() => setReviewFor(null)}
                  />
                );
              })()}
            {criteriaFor && (
              <EligibilityCriteriaDialog
                client={{
                  kind: criteriaFor.root.kind,
                  id: criteriaFor.root.id,
                  name: criteriaFor.root.name,
                }}
                onCount={
                  criteriaFor.profiles.filter((p) => p.kind === "seller" && reviewOn(p.id)).length
                }
                total={criteriaFor.profiles.filter((p) => p.kind === "seller").length}
                onClose={() => setCriteriaFor(null)}
              />
            )}
          </div>
        </EligibilityMarks.Provider>
      </CompanyMenuExtra.Provider>
    </BuyerDetailLoader.Provider>
  );
}
