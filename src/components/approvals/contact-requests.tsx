import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, ExternalLink, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useTranslation } from "@/i18n/language";
import { requestText } from "@/i18n/requests";
import { approvalDate, approvalWaitingDays } from "@/lib/approval-date";
import { listContactRequests, saveContactRequest } from "@/lib/admin-requests.functions";
import { filterRequests, REQUEST_REASONS, REQUEST_TOPICS, requestSource, requestPhone, requestNote, requestAccountKind, requestStatus, type ContactRequest, type RequestStatus } from "@/lib/contact-requests";

export const CONTACT_REQUESTS_KEY = ["approvals", "requests"];
export function useContactRequests() {
  const fn = useServerFn(listContactRequests);
  return useQuery({ queryKey: CONTACT_REQUESTS_KEY, queryFn: () => fn(), staleTime: 15_000, refetchInterval: 30_000 });
}
const statusName = { new: "New", contacted: "Contacted", done: "Done" };
const sourceName = { add: "+ Add", signup: "Sign-up", contact: "Contact page" };
function Chips({ r }: { r: ContactRequest }) {
  const { language } = useTranslation();
  const t = (s: string) => requestText(s, language);
  return <div className="os-chips"><span className={`request-chip request-${r.status}`}>{t(statusName[r.status])}</span><span className={`request-chip ${r.setup_reason ? "request-kind" : "request-contact"}`}>{r.setup_reason ? `${t("Set-up")} · ${t(REQUEST_REASONS[r.setup_reason]?.[0] ?? r.setup_reason)}` : `${t("Contact page")} · ${t(REQUEST_TOPICS[r.topic] ?? r.topic)}`}</span></div>;
}
function RequestSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (s: string) => void; options: [string, string][] }) {
  const { language } = useTranslation();
  return <Select value={value} onValueChange={onChange}><SelectTrigger className="h-10 w-auto min-w-36" aria-label={requestText(label, language)}><SelectValue /></SelectTrigger><SelectContent>{options.map(([v, text]) => <SelectItem value={v} key={v}>{requestText(text, language)}</SelectItem>)}</SelectContent></Select>;
}
export function ContactRequests() {
  const { language } = useTranslation();
  const t = (s: string) => requestText(s, language);
  const query = useContactRequests();
  const [search, setSearch] = useState(""), [kind, setKind] = useState("all"), [role, setRole] = useState("all"), [status, setStatus] = useState("open"), [selected, setSelected] = useState<string | null>(null);
  const items = filterRequests(query.data ?? [], { search, kind, role, status });
  const current = items.find(r => r.id === selected) ?? items[0];
  const waiting = (r: ContactRequest) => { const n = approvalWaitingDays(r.created_at); return t(n === 0 ? "waiting today" : n === 1 ? "waiting {n} day" : "waiting {n} days").replace("{n}", String(n)); };
  return <section className="space-y-3">
    <header><h2 className="text-lg font-bold">{t("Requests to PitchSnack")}</h2><p className="mt-1 text-sm text-muted-foreground">{t("Set-up requests from sign-up and + Add, and messages from the Contact page. Newest first.")}</p></header>
    <div className="flex flex-wrap gap-2"><Input className="h-10 min-w-52 flex-1" type="search" aria-label={t("Search name, company, email or reference")} placeholder={t("Search name, company, email or reference")} value={search} onChange={e => setSearch(e.target.value)} />
      <RequestSelect label="Kind" value={kind} onChange={setKind} options={[["all", "All kinds"], ["setup", "Set-up requests"], ["contact", "Contact page"]]} />
      <RequestSelect label="Role" value={role} onChange={setRole} options={[["all", "All roles"], ["seller", "Sellers"], ["buyer", "Buyers"], ["partner", "Advisors"]]} />
      <RequestSelect label="Status" value={status} onChange={setStatus} options={[["open", "Open (New and Contacted)"], ["new", "New"], ["contacted", "Contacted"], ["done", "Done"], ["all", "All"]]} />
    </div>
    {query.error ? <div className="text-destructive">{t("Couldn't load requests. Retry.")} <Button variant="outline" onClick={() => void query.refetch()}>{t("Retry")}</Button></div> : query.isLoading ? <p>{t("Loading…")}</p> : <div className="os-split">
      <aside className="os-queue" aria-label={t("Requests")}>{!items.length ? <p className="os-empty">{t("No requests match. New ones show here as soon as they're sent.")}</p> : items.map(r => <Button key={r.id} variant="unstyled" size="unstyled" className="os-queue-item" aria-pressed={current?.id === r.id} onClick={() => setSelected(r.id)}>
        <span className="os-queue-name"><span className="os-tile">{r.name.split(/\s+/).filter(Boolean).slice(0, 2).map(s => s[0]).join("").toUpperCase()}</span><strong>{r.name}</strong></span>
        <span className="os-muted">{[r.company, r.message.match(/^Country:\s*(.*)$/m)?.[1]].filter(Boolean).join(" · ") || "—"}</span><Chips r={r} /><span className="request-chip request-contact">{t(r.role === "partner" ? "Advisor" : r.role === "seller" ? "Seller" : r.role === "buyer" ? "Buyer" : "Other")}</span>
        <span className={r.status === "new" && approvalWaitingDays(r.created_at) >= 1 ? "os-late" : "os-muted"}>{t(sourceName[requestSource(r)])} · {t("received")} {approvalDate(r.created_at, language)}{r.status === "new" ? ` · ${waiting(r)}` : ""}</span>
      </Button>)}</aside><div className="os-review">{current && <RequestPanel key={current.id} r={current} waiting={waiting(current)} />}</div>
    </div>}
  </section>;
}
function RequestPanel({ r, waiting }: { r: ContactRequest; waiting: string }) {
  const { language } = useTranslation();
  const t = (s: string) => requestText(s, language);
  const qc = useQueryClient(), fn = useServerFn(saveContactRequest);
  const [note, setNote] = useState(r.admin_note ?? "");
  const save = useMutation({ mutationFn: (data: { id: string; kind: "status"; status: RequestStatus } | { id: string; kind: "note"; note: string }) => fn({ data }), onSuccess: async (_result, data) => {
    await Promise.all([qc.invalidateQueries({ queryKey: CONTACT_REQUESTS_KEY }), qc.invalidateQueries({ queryKey: ["approvals", "count"] }), qc.invalidateQueries({ queryKey: ["own-setup-request"] })]);
    toast.success(t(data.kind === "note" ? "Note saved. Only Admin sees it." : data.status === "new" ? "Reopened. It's New again." : data.status === "done" ? "Marked done." : "Marked contacted."));
  }, onError: () => toast.error(t("Could not save. Please try again.")) });
  const source = requestSource(r), account = requestAccountKind(r);
  const role = r.role === "partner" ? "Advisor (saved as partner)" : r.role === "seller" ? "Seller" : r.role === "buyer" ? "Buyer" : "Other";
  const dateTime = (iso: string) => `${approvalDate(iso, language)}, ${new Date(iso).toLocaleTimeString(language === "th" ? "th-TH" : "en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" })}`;
  const rows = [["Full name", r.name], ["Work email", r.email], ["Phone", requestPhone(r)], ["Country", r.message.match(/^Country:\s*(.*)$/m)?.[1] || "—"], ["Company or firm", r.company || "—"], ["Role", t(role)], ["Language", t(r.language === "th" ? "Thai" : "English")], ["Sent from", t(sourceName[source])]];
  return <article className="os-panel">
    <header className="os-header"><div className="os-heading"><Chips r={r} /><h2>{r.name}</h2><p className="os-muted">{[r.company, t(role), t(sourceName[source]), `${t("received")} ${dateTime(r.created_at)}`, r.status === "new" ? waiting : ""].filter(Boolean).join(" · ")}</p><code className="request-reference">{r.reference}</code></div>
      <div className="os-actions"><Button asChild className="h-10"><a href={`mailto:${r.email}?subject=${encodeURIComponent(`Re: ${r.reference}`)}`}><Mail size={16} />{t("Reply by email")}</a></Button>
        {r.status === "new" && <Button variant="outline" className="request-contacted" disabled={save.isPending} onClick={() => save.mutate({ id: r.id, kind: "status", status: "contacted" })}>{t("Mark contacted")}</Button>}
        {r.status !== "done" ? <Button className="request-done" disabled={save.isPending} onClick={() => save.mutate({ id: r.id, kind: "status", status: "done" })}><Check size={16} />{t("Mark done")}</Button> : <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate({ id: r.id, kind: "status", status: "new" })}>{t("Reopen")}</Button>}
      </div>
    </header>
    <div className="os-body">
      <section className={r.setup_reason ? "request-reason" : "request-general"}><h3>{r.setup_reason ? t("Why they asked") : `${t("Contact page")} · ${t(REQUEST_TOPICS[r.topic] ?? r.topic)}`}</h3><p>{r.setup_reason ? t(REQUEST_REASONS[r.setup_reason]?.[1] ?? r.setup_reason) : t("A general enquiry, not a set-up request.")}</p></section>
      <section><h3>{t("Their details")}</h3><dl className="request-details">{rows.map(([label, value]) => <div key={label}><dt>{t(label ?? "")}</dt><dd>{value}</dd></div>)}{r.reg_tried.length > 0 && <div><dt>{t("Numbers tried")}</dt><dd className="font-mono">{r.reg_tried.map((n, i) => <div key={`${n}-${i}`}>{n}</div>)}</dd></div>}</dl></section>
      <section><h3>{t(r.setup_reason ? "Their note" : "Their message")}</h3><p className="request-message">{requestNote(r) || t("No note.")}</p></section>
      <section><h3>{t("Account")}</h3>{account === "existing" ? <div className="space-y-2"><p>{t("Signed in as")} <strong>{r.account?.name ?? r.name}</strong> · {r.account?.email ?? r.email}</p><p className="os-muted">{t(source === "add" ? "Sent from + Add, so the account already exists. Nothing was added to it." : "This account already exists. Nothing was added to it.")}</p>{r.user_id && <Button variant="link" size="sm" asChild><Link to="/users" search={{ edit: r.user_id }}>{t("Open in Users")}<ExternalLink size={14} /></Link></Button>}</div> : <p>{t(account === "removed" ? "No account. The sign-up stopped when they sent this request, and the unfinished sign-in was removed. Our team sets up the account." : account === "public" ? "No account yet. Sent from the public Contact page." : "No account yet. They sent this before creating an account. Our team sets it up.")}</p>}</section>
      <section><h3><label htmlFor={`request-note-${r.id}`}>{t("Notes · only Admin sees them")}</label></h3><Textarea id={`request-note-${r.id}`} value={note} onChange={e => setNote(e.target.value)} maxLength={10000} placeholder={t("For example: called on 1 Dec, sending the partnership papers.")} className="min-h-24" /><Button variant="outline" className="mt-2 h-10" disabled={save.isPending} onClick={() => save.mutate({ id: r.id, kind: "note", note })}>{t("Save note")}</Button></section>
      <section><h3>{t("History")}</h3><ol className="request-history"><li>{t("Received")} · {dateTime(r.created_at)}{r.confirmationSent ? ` · ${t("confirmation email sent to")} ${r.email}` : ""}</li>{r.events.map(e => <li key={e.id}>{t(e.kind === "note" ? "Note saved by" : requestStatus(e.to_status ?? "new") === "new" ? "Reopened by" : requestStatus(e.to_status ?? "new") === "done" ? "Marked done by" : "Marked contacted by")} {e.adminName} · {dateTime(e.created_at)}</li>)}</ol></section>
    </div>
  </article>;
}