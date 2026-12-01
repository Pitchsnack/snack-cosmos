import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSessionContext } from "@/hooks/use-session-context";
import { useTranslation } from "@/i18n/language";
import { requestText } from "@/i18n/requests";
import { approvalDate } from "@/lib/approval-date";
import { latestOwnSetupRequest } from "@/lib/admin-requests.functions";

export function SetupRequestNotice() {
  const { data: session } = useSessionContext();
  const id = session?.user?.id;
  const fn = useServerFn(latestOwnSetupRequest);
  const { data } = useQuery({ queryKey: ["own-setup-request", id], queryFn: () => fn(), enabled: !!id, staleTime: 0, refetchInterval: 30_000 });
  const [hidden, setHidden] = useState<string | null>(null);
  const { language } = useTranslation();
  if (!data || hidden === data.reference) return null;
  const t = (s: string) => requestText(s, language);
  return <div role="status" className="setup-request-notice"><span className="setup-request-icon"><Mail size={16} /></span><div className="min-w-0 flex-1"><strong>{t("Request sent to PitchSnack on {date} · {reference}").replace("{date}", approvalDate(data.receivedAt, language)).replace("{reference}", data.reference)}</strong><p>{t("You asked us to add {company}. Our team will contact you within 1 business day.").replace("{company}", data.company || t("your company"))}</p></div><Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label={t("Hide")} onClick={() => setHidden(data.reference)}><X size={16} /></Button></div>;
}