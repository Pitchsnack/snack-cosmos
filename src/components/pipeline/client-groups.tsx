import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PipelineRow } from "@/lib/pipeline.functions";
import { groupVisible, initials, type DealClientGroup } from "@/lib/pipeline-clients";

/** Group by client: one folded section per client; cards come from the page so they stay the shared cards. */
export function DealClientGroups({
  groups,
  open,
  more,
  th,
  grid,
  onToggle,
  onMore,
  onOnly,
  renderCard,
}: {
  groups: DealClientGroup[];
  open: readonly string[];
  more: readonly string[];
  th: boolean;
  grid: boolean;
  onToggle: (id: string) => void;
  onMore: (id: string) => void;
  onOnly: (id: string) => void;
  renderCard: (p: PipelineRow) => ReactNode;
}) {
  return (
    <div className="deal-groups">
      {groups.map(({ client, rows, waiting }) => {
        const isOpen = open.includes(client.id);
        const shown = groupVisible(rows, more.includes(client.id));
        const count = th
          ? `${rows.length} ดีล`
          : `${rows.length} ${rows.length === 1 ? "deal" : "deals"}`;
        return (
          <section key={client.id} className="deal-group" data-client={client.id}>
            <div className="deal-group-head">
              <button
                type="button"
                className="deal-group-fold"
                aria-expanded={isOpen}
                onClick={() => onToggle(client.id)}
              >
                <ChevronDown size={16} className="deal-group-chevron" aria-hidden="true" />
                <span className="deal-group-tile" aria-hidden="true">
                  {initials(client.name)}
                </span>
                <span className="deal-group-name">
                  <b>{client.name}</b>
                  <small>{client.ref ? `${client.ref} · ${count}` : count}</small>
                </span>
                {waiting > 0 && (
                  <span className="deal-group-waiting">
                    {th ? `รอท่าน ${waiting}` : `${waiting} waiting on you`}
                  </span>
                )}
              </button>
              <Button variant="link" className="deal-group-only" onClick={() => onOnly(client.id)}>
                {th ? "ดูเฉพาะลูกค้านี้" : "Only this client"}
              </Button>
            </div>
            {isOpen && (
              <>
                <div
                  className={
                    grid ? "pipeline-deal-grid deal-group-cards" : "pipeline-cards deal-group-cards"
                  }
                >
                  {shown.rows.map(renderCard)}
                </div>
                {shown.hidden > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="deal-group-more"
                    onClick={() => onMore(client.id)}
                  >
                    {th ? `แสดงอีก ${shown.hidden} รายการ` : `Show ${shown.hidden} more`}
                  </Button>
                )}
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
