import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectContent, SelectItem } from "@/components/ui/select";
import { ViewToggle } from "@/components/shared/view-toggle";
import { DEAL_STAGES, type DealStage } from "@/lib/pipeline-search";
import type { DealSort } from "@/lib/pipeline-clients";

export type ToolbarClient = { id: string; name: string; count: number };

export function DealSearchToolbar({
  query,
  stage,
  sort,
  view,
  counts,
  total,
  th,
  onQuery,
  onStage,
  onSort,
  onView,
  seller = true,
  clients,
  clientsTotal,
  client = "all",
  onClient,
  viewInTitle = false,
}: {
  query: string;
  stage: DealStage | "all";
  sort: DealSort;
  view: "grid" | "list";
  counts: Record<DealStage, number>;
  total: number;
  th: boolean;
  onQuery: (value: string) => void;
  onStage: (value: DealStage | "all") => void;
  onSort: (value: DealSort) => void;
  onView: (value: "grid" | "list") => void;
  seller?: boolean;
  /** Present only with two or more clients on the tab; adds Client and Group by client. */
  clients?: ToolbarClient[];
  clientsTotal?: number;
  client?: string;
  onClient?: (value: string) => void;
  viewInTitle?: boolean;
}) {
  const choice = DEAL_STAGES.find(([key]) => key === stage);
  const picked = clients?.find((c) => c.id === client);
  const sortNames: Record<DealSort, string> = clients
    ? {
        group: th ? "จัดกลุ่มตามลูกค้า" : "Group by client",
        step: th ? "ขั้นที่ไกลที่สุด" : "Furthest step",
        recent: th ? "ล่าสุด" : "Most recent",
      }
    : {
        group: "",
        step: th ? "ขั้นที่ไกลที่สุดก่อน" : "Furthest step first",
        recent: th ? "อัปเดตล่าสุด" : "Recently updated",
      };
  const groupable = !!clients && client === "all";
  const shownSort: DealSort = sort === "group" && !groupable ? "step" : sort;
  return (
    <div className="deal-search-toolbar" {...(clients ? { "data-clients": "" } : {})}>
      <div className="deal-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          aria-label={th ? "ค้นหาดีล" : "Search deals"}
          placeholder={
            clients
              ? seller
                ? th
                  ? "ค้นหาตามผู้ซื้อ ลูกค้า รหัส หรือระยะ"
                  : "Search by buyer, client, ref or stage"
                : th
                  ? "ค้นหาตามผู้ขาย ลูกค้า รหัส หรือระยะ"
                  : "Search by seller, client, ref or stage"
              : th
                ? "ค้นหาตามผู้ซื้อ บริษัท รหัส หรือระยะ"
                : "Search by buyer, company, ref or stage"
          }
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              onQuery("");
            }
          }}
        />
        {query && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={th ? "ล้างการค้นหา" : "Clear search"}
            onClick={() => onQuery("")}
          >
            <X size={16} />
          </Button>
        )}
      </div>
      <div className="deal-search-controls">
        {clients && (
          <Select value={client} onValueChange={(v) => onClient?.(v)}>
            <SelectTrigger
              className="deal-search-select deal-client-select"
              data-on={client !== "all"}
              aria-label={th ? "กรองตามลูกค้า" : "Filter by client"}
            >
              <span className="deal-control-label">{th ? "ลูกค้า" : "Client"}</span>
              <b>
                {picked ? picked.name : th ? "ลูกค้าทั้งหมด" : "All clients"} (
                {picked ? picked.count : (clientsTotal ?? total)})
              </b>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">
                {th ? "ลูกค้าทั้งหมด" : "All clients"} ({clientsTotal ?? total})
              </SelectItem>
              {clients.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name} ({c.count})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Select
          value={stage}
          onValueChange={(v) => {
            if (v === "all" || DEAL_STAGES.some(([key]) => key === v))
              onStage(v as DealStage | "all");
          }}
        >
          <SelectTrigger
            className="deal-search-select deal-stage-select"
            aria-label={th ? "กรองตามระยะ" : "Filter by stage"}
          >
            <span className="deal-control-label">{th ? "ระยะ" : "Stage"}</span>
            <b>
              {choice ? choice[th ? 2 : 1] : th ? "ทั้งหมด" : "All"} (
              {stage === "all" ? total : counts[stage]})
            </b>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">
              {th ? "ทั้งหมด" : "All"} ({total})
            </SelectItem>
            {DEAL_STAGES.map(([key, en, thai]) => (
              <SelectItem key={key} value={key}>
                {th ? thai : en} ({counts[key]})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={shownSort}
          onValueChange={(v) => {
            if (v === "step" || v === "recent" || (v === "group" && groupable)) onSort(v);
          }}
        >
          <SelectTrigger
            className="deal-search-select deal-sort-select"
            aria-label={th ? "เรียง" : "Sort"}
          >
            <span className="deal-control-label">{th ? "เรียง" : "Sort"}</span>
            <b>{sortNames[shownSort]}</b>
          </SelectTrigger>
          <SelectContent>
            {groupable && <SelectItem value="group">{sortNames.group}</SelectItem>}
            <SelectItem value="step">{sortNames.step}</SelectItem>
            <SelectItem value="recent">{sortNames.recent}</SelectItem>
          </SelectContent>
        </Select>
        {!viewInTitle && (
          <ViewToggle
            className="deal-search-view"
            alwaysLabels
            value={view}
            modes={["grid", "list"]}
            onChange={(v) => {
              if (v === "grid" || v === "list") onView(v);
            }}
          />
        )}
      </div>
    </div>
  );
}
