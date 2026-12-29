import type { ReactNode } from "react";
import { setupText } from "@/i18n/language";

/** Control's stable identity row; extra actions belong beside visibility tabs. */
export function ProfilePanelHead({
  view,
  audience,
  thumb,
  title,
  meta,
  status,
  tools,
}: {
  view: "public" | "private";
  audience: string;
  thumb: ReactNode;
  title: string;
  meta: string;
  status?: ReactNode;
  tools: ReactNode;
}) {
  return (
    <div
      data-company-panel-header="padded"
      data-control-panel-header
      className="control-panel-head mb-4 border-b border-border pb-4"
    >
      <div className="control-panel-thumb">{thumb}</div>
      <div className="min-w-0 flex-1">
        <div className="control-panel-kind">
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">
            {view === "public"
              ? `${setupText("Listing view")} · ${audience}`
              : setupText("Exclusive view · Shared after NDA")}
          </span>
          {status}
        </div>
        <h2 title={title} className="mt-0.5 truncate text-[21px] font-bold leading-tight">
          {title}
        </h2>
        <div title={meta} className="truncate text-[13px] text-muted-foreground">
          {meta}
        </div>
      </div>
      <div className="control-panel-tools">{tools}</div>
    </div>
  );
}
