import { Loader2 } from "lucide-react";
import { publishDataNotice, type PublishDataState } from "@/lib/company-data-publishing";
export function CompanyDataNotice({
  state,
  advisor = false,
  reason = "",
  unavailable = [],
}: {
  state: PublishDataState;
  advisor?: boolean;
  reason?: string;
  unavailable?: string[];
}) {
  const notice = publishDataNotice(state, advisor, reason, unavailable);
  if (!notice) return null;
  return (
    <div
      className="company-data-notice"
      data-tone={notice.tone}
      role={state === "failed" ? "alert" : "status"}
    >
      <b>
        {state === "extracting" && (
          <Loader2 size={15} className="animate-spin" aria-hidden="true" />
        )}
        {notice.title}
      </b>
      <p>{notice.text}</p>
    </div>
  );
}
