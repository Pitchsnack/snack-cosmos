import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronRight, X } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";
import { usePipelineWorkspace } from "@/hooks/use-pipeline-workspace";
import { useSessionContext } from "@/hooks/use-session-context";
import { signedPipelineOpen } from "@/lib/pipeline-pages";
import { threadSummaries, type ThreadSummary } from "@/lib/messages.functions";
import type { PipelineRow } from "@/lib/pipeline.functions";
import {
  getOverviewInterest,
  listAlertRemovals,
  setAlertRemovals,
} from "@/lib/pipeline-overview.functions";
import {
  BUYER_SURFACES,
  BUYER_TYPE_GROUPS,
  EMPTY_STAT,
  INTEREST_PERIODS,
  OVERVIEW_STAGES,
  SELLER_SURFACES,
  changePct,
  clientTable,
  clientViewRows,
  daysSince,
  fixedRows,
  mergeStats,
  pendingCounts,
  pendingItems,
  pendingShown,
  pendingTone,
  pendingView,
  sharePct,
  stageCounts,
  stageDeals,
  staleRemovals,
  timeText,
  topRows,
  waitingTone,
  type ClientLine,
  type InterestPeriod,
  type InterestStat,
  type OverviewStage,
  type PendingItem,
  type PendingKind,
  type PendingView,
  unreadChats,
  type ChatLine,
} from "@/lib/pipeline-overview";

const LockedThreadChat = lazy(() =>
  import("@/components/messages/messages-page").then((m) => ({ default: m.LockedThreadChat })),
);

const LockedDealChat = lazy(() =>
  import("@/components/messages/messages-page").then((m) => ({ default: m.LockedDealChat })),
);

type C = (en: string, th: string) => string;
const KIND_COLOUR: Record<PendingKind, string> = { age: "#B91C1C", nda: "#B45309", loi: "#B45309" };
const stageMeta = (k: OverviewStage) =>
  OVERVIEW_STAGES.find((s) => s[0] === k) ?? OVERVIEW_STAGES[0];

/** Enter or Space on a row that opens something, as a button would. */
const press = (open: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    open();
  }
};

function Panel({
  name,
  className = "",
  children,
}: {
  name: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`ov-panel ${className}`} data-ov-panel={name}>
      {children}
    </section>
  );
}

/** Pipeline › Overview, for the Seller and Buyer tabs and any number of clients. */
export function PipelineOverviewPage() {
  const w = usePipelineWorkspace();
  const { seller, persona } = w;
  const { language } = useTranslation();
  const th = language === "th";
  const c: C = (en, thai) => (th ? thai : en);
  const as = seller ? "seller" : "buyer";
  const enabled = persona !== "advisor";
  const qc = useQueryClient();
  const { data: session } = useSessionContext();

  const tFn = useServerFn(threadSummaries);
  const iFn = useServerFn(getOverviewInterest);
  const rFn = useServerFn(listAlertRemovals);
  const sFn = useServerFn(setAlertRemovals);
  const [period, setPeriod] = useState<InterestPeriod>(7);
  const threads = useQuery({
    queryKey: ["messages", "threads", persona],
    queryFn: () => tFn({ data: { as } }),
    enabled,
    retry: false,
  });
  const interest = useQuery({
    queryKey: ["pipeline-overview", "interest", as, period],
    queryFn: () => iFn({ data: { as, days: period } }),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const week = useQuery({
    queryKey: ["pipeline-overview", "interest", as, 7],
    queryFn: () => iFn({ data: { as, days: 7 } }),
    enabled,
    retry: false,
    staleTime: 30_000,
  });
  const removals = useQuery({
    queryKey: ["pipeline-overview", "removed", as],
    queryFn: () => rFn({ data: { as } }),
    enabled,
    retry: false,
  });

  // Fresh on load and whenever the page is looked at again.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      void qc.invalidateQueries({ queryKey: ["pipeline"] });
      void qc.invalidateQueries({ queryKey: ["invitations"] });
      void qc.invalidateQueries({ queryKey: ["messages", "threads"] });
      void qc.invalidateQueries({ queryKey: ["pipeline-overview"] });
    };
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [qc]);

  const rows = useMemo(() => w.deals.data ?? [], [w.deals.data]);
  const open = useMemo(() => rows.filter(signedPipelineOpen), [rows]);
  const sums = useMemo(() => threads.data ?? [], [threads.data]);
  const lastMessage = useMemo(() => {
    const out: Record<string, string> = {};
    for (const s of sums) if (s.key.startsWith("p:") && s.last) out[s.key.slice(2)] = s.last.at;
    return out;
  }, [sums]);
  const items = useMemo(
    () => pendingItems({ open, rows, invitations: w.invites.data ?? [], seller, lastMessage, th }),
    [open, rows, w.invites.data, seller, lastMessage, th],
  );
  const removed = useMemo(() => removals.data ?? [], [removals.data]);

  // A removal whose item was dealt with is cleared, once every list behind the items has loaded.
  const loaded =
    w.deals.isSuccess && w.invites.isSuccess && threads.isSuccess && removals.isSuccess;
  const stale = loaded ? staleRemovals(items, removed) : [];
  const staleKey = stale.join("|");
  useEffect(() => {
    if (!staleKey) return;
    sFn({ data: { as, keys: staleKey.split("|"), removed: false } })
      .then(() => qc.invalidateQueries({ queryKey: ["pipeline-overview", "removed", as] }))
      .catch(() => {});
  }, [staleKey, as, sFn, qc]);

  const setRemoved = (keys: string[], value: boolean) => {
    if (!keys.length) return;
    qc.setQueryData<string[]>(["pipeline-overview", "removed", as], (old = []) =>
      value ? [...new Set([...old, ...keys])] : old.filter((k) => !keys.includes(k)),
    );
    sFn({ data: { as, keys, removed: value } }).catch(() =>
      qc.invalidateQueries({ queryKey: ["pipeline-overview", "removed", as] }),
    );
  };

  const serverClients = useMemo(
    () => interest.data?.clients ?? week.data?.clients ?? [],
    [interest.data, week.data],
  );
  const names = useMemo(
    () => Object.fromEntries(serverClients.map((x) => [x.id, x.name])),
    [serverClients],
  );
  const only = serverClients.length === 1 ? (serverClients[0] ?? null) : null;
  const lines = useMemo(
    () => clientTable({ open, items, lastMessage, names, only }),
    [open, items, lastMessage, names, only],
  );
  // The header counts the clients the server lists for this tab, the set By client draws from.
  const listed = !!(interest.data ?? week.data);
  const clientCount = listed ? serverClients.length : lines.length;
  const several = Math.max(serverClients.length, lines.length) >= 2;
  // The name the workspace switcher shows: the active workspace, or Control with none.
  const workspace =
    session?.activeWorkspace.tenantName ||
    ((session?.roles ?? []).includes("CONTROL")
      ? "Control"
      : several
        ? ""
        : (lines[0]?.name ?? ""));

  const [stage, setStage] = useState<OverviewStage | null>(null);
  const [chat, setChat] = useState<ChatLine | null>(null);

  if (!enabled) return null;
  return (
    <div className="pipeline-workspace ov" data-mkt-view={as}>
      <header className="pipeline-page-header ov-head">
        <div>
          <h1 tabIndex={-1} data-pipeline-title>
            {c("Overview", "ภาพรวม")}
          </h1>
          <p>
            {[
              workspace,
              several ? c(`${clientCount} clients`, `ลูกค้า ${clientCount} ราย`) : "",
              c(
                `${open.length} open deal${open.length === 1 ? "" : "s"}`,
                `ดีลที่เปิดอยู่ ${open.length} ดีล`,
              ),
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <span className="ov-updated" aria-live="polite">
          {c("Updated just now", "อัปเดตเมื่อสักครู่")}
        </span>
      </header>

      <InterestPanel
        c={c}
        th={th}
        seller={seller}
        several={several}
        clients={serverClients}
        by={interest.data?.by ?? {}}
        period={period}
        onPeriod={setPeriod}
        workspace={workspace}
      />

      <div className="ov-cols">
        <Panel name="pending" className="ov-pending">
          <div>
            <PendingPanel
              c={c}
              seller={seller}
              several={several}
              items={items}
              removed={removed}
              onRemoved={setRemoved}
            />
          </div>
        </Panel>
        <div className="ov-side">
          <StagePanel c={c} th={th} open={open} onOpen={setStage} />
          <MessagesPanel
            c={c}
            sums={sums}
            rows={rows}
            seller={seller}
            several={several}
            onChat={setChat}
          />
        </div>
      </div>

      <ClientsPanel
        c={c}
        th={th}
        seller={seller}
        several={several}
        lines={lines}
        week={week.data?.by ?? {}}
      />

      {stage && (
        <StageDialog
          c={c}
          th={th}
          stage={stage}
          open={open}
          items={items}
          several={several}
          scope={several ? c("All clients", "ลูกค้าทั้งหมด") : (lines[0]?.name ?? workspace)}
          onClose={() => setStage(null)}
        />
      )}
      {chat && (
        <OverviewChat
          c={c}
          chat={chat}
          seller={seller}
          onClose={() => {
            setChat(null);
            void qc.invalidateQueries({ queryKey: ["messages"] });
          }}
        />
      )}
    </div>
  );
}

/* ── Interest ──────────────────────────────────────────────────────────── */

function countryName(code: string, th: boolean) {
  try {
    return new Intl.DisplayNames([th ? "th" : "en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function InterestPanel({
  c,
  th,
  seller,
  several,
  clients,
  by,
  period,
  onPeriod,
  workspace,
}: {
  c: C;
  th: boolean;
  seller: boolean;
  several: boolean;
  clients: { id: string; name: string }[];
  by: Record<string, InterestStat>;
  period: InterestPeriod;
  onPeriod: (p: InterestPeriod) => void;
  workspace: string;
}) {
  const [client, setClient] = useState("all");
  const picked = several && clients.some((x) => x.id === client) ? client : "all";
  const stat = picked === "all" ? mergeStats(Object.values(by)) : (by[picked] ?? EMPTY_STAT);
  const change = changePct(stat.views, stat.prev);
  const other = c("Other", "อื่น ๆ");
  const typeNames: Record<string, [string, string]> = {
    pe: ["Private equity", "ไพรเวทอิควิตี้"],
    strategic: ["Strategic buyer", "ผู้ซื้อเชิงกลยุทธ์"],
    family: ["Family office", "แฟมิลี่ออฟฟิศ"],
    individual: ["Individual investor", "นักลงทุนบุคคล"],
  };
  const surfaceNames: Record<string, [string, string]> = {
    listing: ["Listing page", "หน้าประกาศ"],
    teaser: ["Teaser", "ทีเซอร์"],
    financial: ["Financial summary", "สรุปการเงิน"],
    profile: ["Investor profile", "โปรไฟล์นักลงทุน"],
    buyorder: ["Buy order", "คำสั่งซื้อกิจการ"],
    verification: ["Company verification", "การยืนยันบริษัท"],
  };
  const label = (map: Record<string, [string, string]>, key: string) =>
    key === "other" ? other : map[key] ? c(...map[key]) : key;
  const groups: {
    title: string;
    colour: string;
    rows: { label: string; count: number }[];
    more?: number;
  }[] = [];
  const byClient = clientViewRows(clients, by);
  // Keep the client column in place even before its first view.
  if (several && picked === "all")
    groups.push({ title: c("By client", "ตามลูกค้า"), colour: "#93C5FD", ...byClient });
  groups.push(
    seller
      ? {
          title: c("Type of buyer", "ประเภทผู้ซื้อ"),
          colour: "#A5B4FC",
          rows: fixedRows(stat.groups, BUYER_TYPE_GROUPS).map((r) => ({
            label: label(typeNames, r.key),
            count: r.count,
          })),
        }
      : {
          title: c("Seller's sector", "ภาคธุรกิจของผู้ขาย"),
          colour: "#A5B4FC",
          rows: topRows(stat.groups, 3).map((r) => ({
            label: r.key === "other" ? other : r.key,
            count: r.count,
          })),
        },
  );
  groups.push({
    title: c("What they opened", "สิ่งที่เปิดดู"),
    colour: "#93C5FD",
    rows: fixedRows(stat.surfaces, seller ? SELLER_SURFACES : BUYER_SURFACES).map((r) => ({
      label: label(surfaceNames, r.key),
      count: r.count,
    })),
  });
  groups.push({
    title: c("Where from", "มาจาก"),
    colour: "#C4B5FD",
    rows: topRows(stat.countries, 2).map((r) => ({
      label: r.key === "other" ? other : countryName(r.key, th),
      count: r.count,
    })),
  });
  const scope =
    picked === "all"
      ? several
        ? c("All clients", "ลูกค้าทั้งหมด")
        : (clients[0]?.name ?? workspace)
      : (clients.find((x) => x.id === picked)?.name ?? "");
  return (
    <Panel name="interest">
      <div className="ov-ph">
        <b>{c("Interest", "ความสนใจ")}</b>
        <div className="ov-ph-tools">
          {several && (
            <select
              className="ov-select"
              aria-label={c("Client", "ลูกค้า")}
              value={picked}
              onChange={(e) => setClient(e.target.value)}
            >
              <option value="all">{c("All clients", "ลูกค้าทั้งหมด")}</option>
              {clients.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
          <div className="ov-seg" role="group" aria-label={c("Period", "ช่วงเวลา")}>
            {INTEREST_PERIODS.map((d) => (
              <button key={d} type="button" aria-pressed={d === period} onClick={() => onPeriod(d)}>
                {c(`${d} days`, `${d} วัน`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="ov-kpis">
        <div data-kpi="views">
          <b>{stat.views}</b>
          <small>{c("views", "ยอดเข้าชม")}</small>
          {change != null && (
            <small className={change < 0 ? "ov-down" : "ov-up"}>
              {change < 0 ? "▼" : "▲"}{" "}
              {c(
                `${Math.abs(change)}% vs the ${period} days before`,
                `${Math.abs(change)}% เทียบกับ ${period} วันก่อนหน้า`,
              )}
            </small>
          )}
        </div>
        <div data-kpi="connected">
          <b>{stat.connected}</b>
          <small>
            {c("connected", "ติดต่อแล้ว")} ·{" "}
            {c(
              `${sharePct(stat.connected, stat.views)}% of views`,
              `${sharePct(stat.connected, stat.views)}% ของยอดเข้าชม`,
            )}
          </small>
        </div>
        <div data-kpi="new">
          <b>{stat.fresh}</b>
          <small>{c("new viewers", "ผู้เข้าชมใหม่")}</small>
        </div>
        <div data-kpi="back">
          <b>{stat.back}</b>
          <small>{c("came back", "กลับมาดูอีก")}</small>
        </div>
        <div data-kpi="time">
          <b>{timeText(stat.seconds, stat.timed)}</b>
          <small>
            {seller
              ? c("avg time on listing", "เวลาเฉลี่ยบนประกาศ")
              : c("avg time on profile", "เวลาเฉลี่ยบนโปรไฟล์")}
          </small>
        </div>
      </div>
      <div className="ov-breaks">
        {groups.map((g) => (
          <div key={g.title} data-break={g.title}>
            <h4>{g.title}</h4>
            {g.title === c("By client", "ตามลูกค้า") && !g.rows.length && (
              <p className="ov-foot">{c("No views yet.", "ยังไม่มีการเข้าชม")}</p>
            )}
            {g.rows.map((r, n) => (
              <div className="ov-bar" key={`${n}:${r.label}`}>
                <span title={r.label}>{r.label}</span>
                <i>
                  <em
                    style={{
                      width: `${stat.views ? Math.round((r.count / stat.views) * 100) : 0}%`,
                      background: g.colour,
                    }}
                  />
                </i>
                <b>{r.count}</b>
              </div>
            ))}
            {!!g.more && (
              <p className="ov-foot" data-break-more>
                {c(`+${g.more} more`, `+อีก ${g.more} ราย`)}
              </p>
            )}
          </div>
        ))}
      </div>
      <p className="ov-foot">
        {scope} ·{" "}
        {c(
          `last ${period} days · counts only, viewers stay anonymous until they connect.`,
          `${period} วันที่ผ่านมา · แสดงเฉพาะจำนวน ผู้เข้าชมไม่เปิดเผยตัวตนจนกว่าจะติดต่อ`,
        )}
      </p>
    </Panel>
  );
}

/* ── Pending your response ─────────────────────────────────────────────── */

function PendingPanel({
  c,
  seller,
  several,
  items,
  removed,
  onRemoved,
}: {
  c: C;
  seller: boolean;
  several: boolean;
  items: PendingItem[];
  removed: string[];
  onRemoved: (keys: string[], value: boolean) => void;
}) {
  const [view, setView] = useState<PendingView>("alert");
  const [all, setAll] = useState(false);
  const [below, setBelow] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const counts = pendingCounts(items, removed);
  const shown = pendingShown(pendingView(items, removed, view), all);
  const kindName = (k: PendingKind) =>
    k === "age" ? c("Age", "ค้างนาน") : k === "nda" ? "NDA" : "LOI";
  const tag = (k: PendingKind) =>
    k === "age"
      ? c("Age 14+ days", "ค้างนานเกิน 14 วัน")
      : k === "nda"
        ? c("NDA to answer", "NDA ที่รอท่านตอบ")
        : c("LOI to review", "LOI ที่รอท่านพิจารณา");
  const measure = () => {
    const box = list.current;
    if (!box) return;
    const edge = box.getBoundingClientRect().bottom;
    setBelow(
      [...box.querySelectorAll("[data-pending-row]")].filter(
        (r) => r.getBoundingClientRect().top >= edge - 4,
      ).length,
    );
  };
  useEffect(measure, [all, view, items.length, removed.length]);
  const pick = (v: PendingView) => {
    setView(v);
    setAll(false);
  };
  const reviewLoi = (i: PendingItem) => {
    if (!i.dealId) return;
    const id = i.dealId;
    void navigate({ to: "/marketplace/pipeline/all-deals", search: { deal: id } }).then(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() =>
          window.dispatchEvent(
            new CustomEvent("pipeline-review-loi", { detail: { id, revised: !!i.revised } }),
          ),
        ),
      ),
    );
  };
  const line = (i: PendingItem) => {
    const tail =
      i.kind === "age"
        ? c(` no reply for ${i.days} days`, ` ไม่มีการตอบกลับ ${i.days} วัน`)
        : i.kind === "nda"
          ? seller
            ? c(" asked for an NDA", " ขอทำ NDA")
            : c(" invited you to an NDA", " เชิญท่านทำ NDA")
          : `${i.revised ? c(" sent a counter-offer", " ส่งข้อเสนอกลับ") : c(" sent a letter of intent", " ส่งหนังสือแสดงเจตจำนง")} · ฿${(i.amount ?? 0).toLocaleString()}`;
    return (
      <>
        <b>{i.party}</b>
        {tail}
      </>
    );
  };
  const action = (i: PendingItem) =>
    i.kind === "age" ? (
      <Link className="ov-btn" to="/marketplace/messages" search={{ thread: `p:${i.dealId}` }}>
        {c("Message", "ส่งข้อความ")}
      </Link>
    ) : i.kind === "nda" ? (
      <Link
        className="ov-btn"
        to="/marketplace/pipeline/invitations"
        search={{ open: i.invitationId }}
      >
        {c("Review NDA", "ดู NDA")}
      </Link>
    ) : (
      <button type="button" className="ov-btn" onClick={() => reviewLoi(i)}>
        {c("Review LOI", "ดู LOI")}
      </button>
    );
  return (
    <>
      <div className="ov-ph">
        <b>{c("Pending your response", "รอการตอบกลับจากท่าน")}</b>
        {counts.total > 0 && (
          <span className="ov-pill" data-pending-total>
            {counts.total}
          </span>
        )}
      </div>
      {counts.total > 0 && (
        <>
          <div className="ov-filter" role="group" aria-label={c("Show", "แสดง")}>
            <button
              type="button"
              className="ov-chip is-alert"
              aria-pressed={view === "alert"}
              onClick={() => pick("alert")}
            >
              {c("Alert", "แจ้งเตือน")} <span>{counts.alert}</span>
            </button>
            <div className="ov-filter-kinds">
              {(["age", "nda", "loi"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  className="ov-chip is-kind"
                  data-kind={k}
                  aria-pressed={view === k}
                  disabled={counts[k] === 0}
                  onClick={() => pick(k)}
                >
                  <i style={{ background: KIND_COLOUR[k] }} />
                  {kindName(k)} <span>{counts[k]}</span>
                </button>
              ))}
            </div>
          </div>
          <div ref={list} className={`ov-list${all ? " is-all" : ""}`} onScroll={measure}>
            {shown.groups.map((g) => (
              <article key={g.kind} className="ov-card" data-kind={g.kind} tabIndex={-1}>
                <h3 style={{ color: KIND_COLOUR[g.kind] }}>
                  {tag(g.kind)}
                  {g.total > 1 ? ` · ${g.total}` : ""}
                </h3>
                {g.rows.map((i) => {
                  const gone = removed.includes(i.key);
                  return (
                    <div className="ov-row" key={i.key} data-pending-row={i.key}>
                      <div>
                        <p>{line(i)}</p>
                        <small>
                          {several && i.client ? `${i.client} · ` : ""}
                          {c(`${i.days} days ago`, `${i.days} วันที่แล้ว`)}
                          {view !== "alert" && gone && (
                            <>
                              {" · "}
                              <button
                                type="button"
                                className="ov-link"
                                onClick={() => onRemoved([i.key], false)}
                              >
                                {c(
                                  "Removed from Alert · Put back",
                                  "นำออกจากแจ้งเตือนแล้ว · ใส่กลับ",
                                )}
                              </button>
                            </>
                          )}
                        </small>
                      </div>
                      {action(i)}
                      {view === "alert" && (
                        <button
                          type="button"
                          className="ov-x"
                          title={c(
                            `Remove from Alert. It stays under ${kindName(i.kind)}.`,
                            `นำออกจากแจ้งเตือน ยังอยู่ใน ${kindName(i.kind)}`,
                          )}
                          aria-label={c(
                            `Remove from Alert. It stays under ${kindName(i.kind)}.`,
                            `นำออกจากแจ้งเตือน ยังอยู่ใน ${kindName(i.kind)}`,
                          )}
                          onClick={() => onRemoved([i.key], true)}
                        >
                          <X size={14} aria-hidden />
                        </button>
                      )}
                    </div>
                  );
                })}
              </article>
            ))}
          </div>
          {all && below > 0 && (
            <p className="ov-scroll-hint">
              {c(`↓ ${below} more · scroll`, `↓ อีก ${below} รายการ · เลื่อนลง`)}
            </p>
          )}
          {shown.hidden > 0 && (
            <button type="button" className="ov-more" onClick={() => setAll(true)}>
              {c(`+${shown.hidden} more`, `+อีก ${shown.hidden} รายการ`)}
            </button>
          )}
          {view === "alert" && counts.removed > 0 && (
            <p className="ov-removed">
              {c(
                `${counts.removed} removed from Alert. They stay under Age, NDA or LOI until done.`,
                `นำออกจากแจ้งเตือน ${counts.removed} รายการ ยังอยู่ใน ค้างนาน, NDA หรือ LOI จนกว่าจะดำเนินการเสร็จ`,
              )}{" "}
              <button
                type="button"
                className="ov-link"
                onClick={() =>
                  onRemoved(
                    removed.filter((k) => items.some((i) => i.key === k)),
                    false,
                  )
                }
              >
                {c("Put all back", "ใส่กลับทั้งหมด")}
              </button>
            </p>
          )}
        </>
      )}
    </>
  );
}

/* ── Pipeline stages ───────────────────────────────────────────────────── */

function StagePanel({
  c,
  th,
  open,
  onOpen,
}: {
  c: C;
  th: boolean;
  open: PipelineRow[];
  onOpen: (s: OverviewStage) => void;
}) {
  const counts = stageCounts(open);
  const max = Math.max(1, ...Object.values(counts));
  return (
    <Panel name="pipeline">
      <div className="ov-ph">
        <b>{c("Pipeline", "ไปป์ไลน์")}</b>
        <small>
          {c(
            `${open.length} open deal${open.length === 1 ? "" : "s"}`,
            `ดีลที่เปิดอยู่ ${open.length} ดีล`,
          )}
        </small>
      </div>
      {OVERVIEW_STAGES.map(([key, en, thai, colour]) => {
        const n = counts[key];
        const body = (
          <>
            <span>{th ? thai : en}</span>
            <i>
              <em style={{ width: `${Math.round((n / max) * 100)}%`, background: colour }} />
            </i>
            <b>{n}</b>
            <ChevronRight
              size={14}
              aria-hidden
              className="ov-go"
              style={n ? undefined : { visibility: "hidden" }}
            />
          </>
        );
        return n ? (
          <div
            key={key}
            className="ov-stage is-link"
            data-stage={key}
            role="button"
            tabIndex={0}
            onClick={() => onOpen(key)}
            onKeyDown={press(() => onOpen(key))}
          >
            {body}
          </div>
        ) : (
          <div key={key} className="ov-stage" data-stage={key}>
            {body}
          </div>
        );
      })}
    </Panel>
  );
}

function StageDialog({
  c,
  th,
  stage,
  open,
  items,
  several,
  scope,
  onClose,
}: {
  c: C;
  th: boolean;
  stage: OverviewStage;
  open: PipelineRow[];
  items: PendingItem[];
  several: boolean;
  scope: string;
  onClose: () => void;
}) {
  const meta = stageMeta(stage);
  const name = th ? meta[2] : meta[1];
  const deals = stageDeals(open, stage, items);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="ov-dialog" aria-describedby={undefined} data-ov-dialog="stage">
        <div className="ov-dialog-head">
          <div>
            <DialogTitle className="ov-dialog-title">
              <i style={{ background: meta[3] }} />
              {c(
                `${name} · ${deals.length} deal${deals.length === 1 ? "" : "s"}`,
                `${name} · ${deals.length} ดีล`,
              )}
            </DialogTitle>
            <small>{scope}</small>
          </div>
          <DialogClose className="ov-x is-big" aria-label={c("Close", "ปิด")}>
            <X size={18} aria-hidden />
          </DialogClose>
        </div>
        <div className="ov-dialog-list">
          {deals.map(({ p, days, pending }) => (
            <div className="ov-row" key={p.id} data-stage-deal={p.id}>
              <div>
                <p>
                  <b>{p.counterparty.name}</b>
                </p>
                <small>
                  {several && p.ownCompanyName ? `${p.ownCompanyName} · ` : ""}
                  {c(`in ${name} ${days} days`, `อยู่ในขั้น ${name} ${days} วัน`)}
                  {pending && (
                    <span className={pending.age ? "ov-red" : "ov-amber"}>
                      {" · "}
                      {c(`${pending.count} pending`, `รอดำเนินการ ${pending.count}`)}
                    </span>
                  )}
                </small>
              </div>
              <Link
                className="ov-link"
                to="/marketplace/pipeline/all-deals"
                search={{ deal: p.id }}
              >
                {c("Open deal ›", "เปิดดีล ›")}
              </Link>
            </div>
          ))}
        </div>
        <div className="ov-dialog-foot">
          <Link className="ov-link" to="/marketplace/pipeline/all-deals" search={{ stage }}>
            {c("See all in All deals ›", "ดูทั้งหมดในดีลทั้งหมด ›")}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Messages ──────────────────────────────────────────────────────────── */

function MessagesPanel({
  c,
  sums,
  rows,
  seller,
  several,
  onChat,
}: {
  c: C;
  sums: ThreadSummary[];
  rows: PipelineRow[];
  seller: boolean;
  several: boolean;
  onChat: (chat: ChatLine) => void;
}) {
  const chats = unreadChats(sums, rows, seller, c("Help desk", "ฝ่ายช่วยเหลือ"));
  const total = chats.reduce((a, x) => a + x.unread, 0);
  const openChat = onChat;
  return (
    <Panel name="messages" className="ov-messages">
      <div className="ov-ph">
        <b>{c("Messages", "ข้อความ")}</b>
        {total > 0 && (
          <span className="ov-pill" data-unread-total>
            {c(`${total} unread`, `ยังไม่ได้อ่าน ${total}`)}
          </span>
        )}
      </div>
      {chats.length === 0 ? (
        <p className="ov-empty">{c("No unread messages.", "ไม่มีข้อความที่ยังไม่ได้อ่าน")}</p>
      ) : (
        <>
          {chats.slice(0, 5).map((x) => (
            <div
              key={x.key}
              className="ov-chat-row is-link"
              role="button"
              tabIndex={0}
              data-chat={x.key}
              onClick={() => openChat(x)}
              onKeyDown={press(() => openChat(x))}
            >
              <div>
                <b title={x.name}>{x.name}</b>
                {several && x.client && <small>⇄ {x.client}</small>}
              </div>
              <span className="ov-pill">{x.unread}</span>
              <ChevronRight size={14} aria-hidden className="ov-go" />
            </div>
          ))}
          {chats.length > 5 && (
            <p className="ov-foot">
              {c(`+${chats.length - 5} more chats`, `+อีก ${chats.length - 5} แชท`)}
            </p>
          )}
        </>
      )}
      <Link className="ov-btn ov-open-messages" to="/marketplace/messages">
        {c("Open Messages", "เปิดข้อความ")}
      </Link>
    </Panel>
  );
}

/** The same Messages chat for any thread, with an explicit link to the Messages page. */
function OverviewChat({
  c,
  chat,
  seller,
  onClose,
}: {
  c: C;
  chat: ChatLine;
  seller: boolean;
  onClose: () => void;
}) {
  const opener = useRef<HTMLElement | null>(
    typeof document !== "undefined" && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null,
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="pbox pipeline-chat ov-chat"
        aria-labelledby="pipeline-chat-title"
        aria-describedby={undefined}
        data-ov-dialog="chat"
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          requestAnimationFrame(() => opener.current?.focus());
        }}
      >
        <div className="ov-chat-body">
          <Suspense
            fallback={
              <DialogTitle id="pipeline-chat-title" className="p-5">
                {c("Loading…", "กำลังโหลด…")}
              </DialogTitle>
            }
          >
            {chat.p ? (
              <LockedDealChat
                p={chat.p}
                as={seller ? "seller" : "buyer"}
                onClose={onClose}
                unread={chat.unread}
              />
            ) : (
              <LockedThreadChat
                summary={chat.summary}
                as={seller ? "seller" : "buyer"}
                onClose={onClose}
                unread={chat.unread}
              />
            )}
          </Suspense>
        </div>
        <div className="ov-dialog-foot">
          <Link className="ov-link" to="/marketplace/messages" search={{ thread: chat.key }}>
            {c("Open in Messages ›", "เปิดในหน้าข้อความ ›")}
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Deals by client ───────────────────────────────────────────────────── */

function ClientsPanel({
  c,
  th,
  seller,
  several,
  lines,
  week,
}: {
  c: C;
  th: boolean;
  seller: boolean;
  several: boolean;
  lines: ClientLine[];
  week: Record<string, InterestStat>;
}) {
  const [openIds, setOpenIds] = useState<string[]>([]);
  const [full, setFull] = useState<string[]>([]);
  const ago = (iso: string | null) =>
    iso ? c(`${daysSince(iso)} days ago`, `${daysSince(iso)} วันที่แล้ว`) : "—";
  const pending = (n: number, age: boolean) => {
    const tone = pendingTone(n, age);
    return (
      <span className={`ov-tone is-${tone}`}>
        {n === 0 ? c("All clear", "ไม่มีรายการค้าง") : n}
      </span>
    );
  };
  const waiting = (d: number | null) => (
    <span className={`ov-tone is-${waitingTone(d)}`}>
      {d == null ? "—" : c(`${d} days`, `${d} วัน`)}
    </span>
  );
  const heads = [
    seller ? c("Client / buyer", "ลูกค้า / ผู้ซื้อ") : c("Client / seller", "ลูกค้า / ผู้ขาย"),
    c("Open deals / stage", "ดีลที่เปิดอยู่ / ขั้นตอน"),
    c("Pending", "รอดำเนินการ"),
    c("Oldest reply waiting", "รอตอบนานที่สุด"),
    c("Views 7 days", "เข้าชม 7 วัน"),
    c("Last activity", "กิจกรรมล่าสุด"),
  ];
  return (
    <Panel name="clients">
      <div className="ov-ph">
        <b>{c("Deals by client", "ดีลตามลูกค้า")}</b>
      </div>
      <div className="ov-table" role="table">
        <div className="ov-tr is-head" role="row">
          {heads.map((h) => (
            <span key={h} role="columnheader">
              {h}
            </span>
          ))}
          <span role="columnheader" aria-hidden />
        </div>
        {lines.map((l) => {
          const isOpen = !several || openIds.includes(l.id);
          const v = week[l.id];
          const change = v ? changePct(v.views, v.prev) : null;
          const deals = full.includes(l.id) ? l.deals : l.deals.slice(0, 5);
          const toggle = () =>
            setOpenIds((o) => (o.includes(l.id) ? o.filter((x) => x !== l.id) : [...o, l.id]));
          return (
            <div key={l.id} role="rowgroup" data-client={l.id}>
              <div
                className={`ov-tr is-client${several ? " is-link" : ""}`}
                role="row"
                {...(several
                  ? {
                      tabIndex: 0,
                      "aria-expanded": isOpen,
                      onClick: toggle,
                      onKeyDown: press(toggle),
                    }
                  : {})}
              >
                <span role="cell" data-label={heads[0]} className="ov-name">
                  {several &&
                    (isOpen ? (
                      <ChevronDown size={14} aria-hidden />
                    ) : (
                      <ChevronRight size={14} aria-hidden />
                    ))}
                  <b title={l.name}>{l.name}</b>
                </span>
                <span role="cell" data-label={heads[1]}>
                  {l.open}
                </span>
                <span role="cell" data-label={heads[2]}>
                  {pending(l.pending, l.age)}
                </span>
                <span role="cell" data-label={heads[3]}>
                  {waiting(l.oldest)}
                </span>
                <span role="cell" data-label={heads[4]}>
                  {v?.views ?? 0}
                  {change != null && change !== 0 && (
                    <small className={change < 0 ? "ov-down" : "ov-up"}>
                      {" "}
                      {change < 0 ? "▼" : "▲"} {Math.abs(change)}%
                    </small>
                  )}
                </span>
                <span role="cell" data-label={heads[5]}>
                  {ago(l.lastAt)}
                </span>
                <span role="cell">
                  <Link
                    className="ov-link"
                    to="/marketplace/pipeline/all-deals"
                    search={{ client: l.id }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {c("All deals ›", "ดีลทั้งหมด ›")}
                  </Link>
                </span>
              </div>
              {isOpen &&
                deals.map((d) => {
                  const meta = stageMeta(d.stage);
                  return (
                    <div className="ov-tr is-deal" role="row" key={d.p.id} data-deal={d.p.id}>
                      <span role="cell" data-label={heads[0]} className="ov-name">
                        <span title={d.p.counterparty.name}>{d.p.counterparty.name}</span>
                      </span>
                      <span role="cell" data-label={heads[1]} className="ov-stage-cell">
                        <i style={{ background: meta[3] }} />
                        {th ? meta[2] : meta[1]}
                      </span>
                      <span role="cell" data-label={heads[2]}>
                        {pending(d.pending, d.age)}
                      </span>
                      <span role="cell" data-label={heads[3]}>
                        {waiting(d.oldest)}
                      </span>
                      <span role="cell" data-label={heads[4]}>
                        —
                      </span>
                      <span role="cell" data-label={heads[5]}>
                        {ago(d.lastAt)}
                      </span>
                      <span role="cell">
                        <Link
                          className="ov-link"
                          to="/marketplace/pipeline/all-deals"
                          search={{ deal: d.p.id }}
                        >
                          {c("Open deal ›", "เปิดดีล ›")}
                        </Link>
                      </span>
                    </div>
                  );
                })}
              {isOpen && l.deals.length > deals.length && (
                <div className="ov-tr is-more" role="row">
                  <button
                    type="button"
                    className="ov-more"
                    onClick={() => setFull((f) => [...f, l.id])}
                  >
                    {c(
                      `+${l.deals.length - deals.length} more`,
                      `+อีก ${l.deals.length - deals.length} รายการ`,
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
