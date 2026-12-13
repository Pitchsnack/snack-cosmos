import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectContent, SelectItem } from "@/components/ui/select";
import { ViewToggle } from "@/components/shared/view-toggle";
import { DEAL_STAGES, type DealStage } from "@/lib/pipeline-search";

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
}: {
  query: string;
  stage: DealStage | "all";
  sort: "step" | "recent";
  view: "grid" | "list";
  counts: Record<DealStage, number>;
  total: number;
  th: boolean;
  onQuery: (value: string) => void;
  onStage: (value: DealStage | "all") => void;
  onSort: (value: "step" | "recent") => void;
  onView: (value: "grid" | "list") => void;
}) {
  const choice = DEAL_STAGES.find(([key]) => key === stage);
  return (
    <div className="deal-search-toolbar">
      <div className="deal-search-input">
        <Search size={18} aria-hidden="true" />
        <input
          aria-label={th ? "ค้นหาดีล" : "Search deals"}
          placeholder={
            th ? "ค้นหาตามผู้ซื้อ บริษัท รหัส หรือระยะ" : "Search by buyer, company, ref or stage"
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
          value={sort}
          onValueChange={(v) => {
            if (v === "step" || v === "recent") onSort(v);
          }}
        >
          <SelectTrigger
            className="deal-search-select deal-sort-select"
            aria-label={th ? "เรียง" : "Sort"}
          >
            <span className="deal-control-label">{th ? "เรียง" : "Sort"}</span>
            <b>
              {sort === "step"
                ? th
                  ? "ขั้นที่ไกลที่สุดก่อน"
                  : "Furthest step first"
                : th
                  ? "อัปเดตล่าสุด"
                  : "Recently updated"}
            </b>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="step">
              {th ? "ขั้นที่ไกลที่สุดก่อน" : "Furthest step first"}
            </SelectItem>
            <SelectItem value="recent">{th ? "อัปเดตล่าสุด" : "Recently updated"}</SelectItem>
          </SelectContent>
        </Select>
        <ViewToggle
          className="deal-search-view"
          alwaysLabels
          value={view}
          modes={["grid", "list"]}
          onChange={(v) => {
            if (v === "grid" || v === "list") onView(v);
          }}
        />
      </div>
    </div>
  );
}
