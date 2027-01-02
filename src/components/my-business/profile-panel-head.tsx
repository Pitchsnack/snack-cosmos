import type { ReactNode } from "react";
import { CompanyClientLine } from "@/components/common/company-profile-extras";

/** The owner's three identity lines, shared by normal and Control panels. */
export function ProfilePanelIdentity({
  title,
  meta,
  reference,
  weight = "bold",
}: {
  title: string;
  meta: string;
  reference?: string | null;
  weight?: "bold" | "semibold";
}) {
  return (
    <div className="company-panel-identity min-w-0 flex-1">
      <h2
        title={title}
        className={`company-panel-name line-clamp-2 ${weight === "semibold" ? "font-semibold" : "font-bold"}`}
      >
        {title}
      </h2>
      <div className="company-panel-meta" title={meta}>
        {meta}
      </div>
      <div className="company-panel-reference">{reference}</div>
      <CompanyClientLine />
    </div>
  );
}

/** Control's stable identity row; extra actions belong beside visibility tabs. */
export function ProfilePanelHead({
  view,
  audience,
  thumb,
  title,
  meta,
  reference,
  status,
  weight,
  tools,
}: {
  view: "public" | "private";
  audience: string;
  thumb: ReactNode;
  title: string;
  meta: string;
  reference?: string | null;
  status?: ReactNode;
  weight?: "bold" | "semibold";
  tools: ReactNode;
}) {
  return (
    <div
      data-company-panel-header="padded"
      data-control-panel-header
      className="control-panel-head mb-4 border-b border-border pb-4"
    >
      <div className="control-panel-thumb">{thumb}</div>
      <ProfilePanelIdentity title={title} meta={meta} reference={reference} weight={weight} />
      <div className="control-panel-tools">{tools}</div>
    </div>
  );
}
