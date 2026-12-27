import { useControlClients } from "@/hooks/use-control-clients";
import { ClientLeadDialog } from "@/components/control/client-dialogs";
import type { ClientGroup } from "@/lib/control-client-groups";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Search, Trash2, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePermissions } from "@/hooks/use-session-context";
import { usePersona } from "@/hooks/use-marketplace";
import { useTranslation } from "@/i18n/language";
import {
  assignTeamLeads,
  retireTeamMember,
  saveTeamContact,
  saveTeamMember,
} from "@/lib/team.functions";
import { teamWorkspaceQuery } from "@/lib/team-queries";
import {
  canLeadClient,
  filterTeamClients,
  initials,
  paginateTeamClients,
  teamClientKey,
  teamLeadCounts,
  type TeamClient,
  type TeamContact,
  type TeamFilters,
  type TeamMember,
  type TeamRole,
} from "@/lib/team";

type Copy = (en: string, th: string) => string;

export function TeamPage() {
  const { isControl, isLoading } = usePermissions();
  const { role, persona } = usePersona();
  const { language } = useTranslation();
  const allowed = isControl && role === "admin";
  if (isLoading) return <p className="p-8">{language === "th" ? "กำลังโหลด…" : "Loading…"}</p>;
  if (!allowed)
    return (
      <div className="team-page">
        <h1>{language === "th" ? "ทีมงาน" : "Team"}</h1>
        <p>
          {language === "th"
            ? "หน้านี้สำหรับแอดมิน Control เท่านั้น"
            : "This page is only available to Control admins."}
        </p>
      </div>
    );
  return (
    <Suspense fallback={<p className="p-8">{language === "th" ? "กำลังโหลด…" : "Loading…"}</p>}>
      <TeamWorkspace />
    </Suspense>
  );
}

function TeamWorkspace() {
  const clientWorkspace=useControlClients();const [leadGroup,setLeadGroup]=useState<ClientGroup|null>(null);
  const { data } = useSuspenseQuery(teamWorkspaceQuery);
  const queryClient = useQueryClient();
  const { language } = useTranslation();
  const c: Copy = (en, th) => (language === "th" ? th : en);
  const saveContact = useServerFn(saveTeamContact);
  const saveMember = useServerFn(saveTeamMember);
  const assignLeads = useServerFn(assignTeamLeads);
  const retireMember = useServerFn(retireTeamMember);
  const [tab, setTab] = useState<"members" | "leads">("members");
  const [contactEdit, setContactEdit] = useState(false);
  const [memberEdit, setMemberEdit] = useState<TeamMember | "new" | null>(null);
  const [retire, setRetire] = useState<{ member: TeamMember; makeViewer: boolean } | null>(null);
  const [filters, setFilters] = useState<TeamFilters>({ search: "", side: "all", lead: "all" });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkChoice, setBulkChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const members = data.members;
  const eligible = members.filter(canLeadClient);
  const memberMap = useMemo(() => new Map(members.map((member) => [member.id, member])), [members]);
  const { counts, none } = teamLeadCounts(data.clients, members);
  const filtered = useMemo(
    () => filterTeamClients(data.clients, members, filters),
    [data.clients, members, filters],
  );
  const paging = paginateTeamClients(filtered, page);
  const resolvedPage = paging.current;
  const selectedRows = data.clients.filter((client) => selected.has(teamClientKey(client)));
  const pageSelected =
    paging.rows.length > 0 && paging.rows.every((client) => selected.has(teamClientKey(client)));
  useEffect(() => {
    setPage(1);
    setSelected(new Set());
    setBulkChoice("");
  }, [filters.search, filters.side, filters.lead]);
  useEffect(() => {
    if (page !== resolvedPage) setPage(resolvedPage);
  }, [page, resolvedPage]);
  const refresh = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["control-team-workspace"] }), queryClient.invalidateQueries({ queryKey: ["pitchsnack-team-contact"] })]);
  };
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await work();
      await refresh();
      return true;
    } catch (error) {
      toast.error((error as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };
  const openLeads = (lead: string) => {
    setFilters({ search: "", side: "all", lead });
    setTab("leads");
  };
  const roleName = (role: TeamRole) =>
    role === "firm_admin"
      ? c("Firm admin", "ผู้ดูแลบริษัท")
      : role === "deal_lead"
        ? c("Deal lead", "ผู้รับผิดชอบดีล")
        : c("Viewer", "ผู้ดูอย่างเดียว");
  const leadName = (id: string | null) =>
    id ? (memberMap.get(id)?.name ?? data.contact.team) : data.contact.team;
  const assign = async (clients: TeamClient[], memberId: string | null, bulk = false) => {
    await run(async () => {
      await assignLeads({
        data: { clients: clients.map(({ kind, id }) => ({ kind, id })), memberId },
      });
      toast.success(
        bulk
          ? c(
              `${clients.length} clients now led by ${leadName(memberId)}`,
              `ลูกค้า ${clients.length} รายมีผู้รับผิดชอบเป็น ${leadName(memberId)}`,
            )
          : c(`Lead set: ${leadName(memberId)}`, `กำหนดผู้รับผิดชอบ: ${leadName(memberId)}`),
      );
      if (bulk) {
        setSelected(new Set());
        setBulkChoice("");
      }
    });
  };
  const toggle = (client: TeamClient) =>
    setSelected((current) => {
      const next = new Set(current);
      const key = teamClientKey(client);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const togglePage = () =>
    setSelected((current) => {
      const next = new Set(current);
      for (const client of paging.rows) {
        const key = teamClientKey(client);
        if (pageSelected) next.delete(key);
        else next.add(key);
      }
      return next;
    });

  return (
    <div className="team-page">
      <div className="team-crumb">
        Control › {c("My Company", "บริษัทของฉัน")} › {c("Team", "ทีมงาน")}
      </div>
      <header className="team-header">
        <div>
          <h1>{c("Team", "ทีมงาน")}</h1>
          <p>
            {c(
              "PitchSnack's people on the clients Control manages. Give each client a lead: the other side of every deal sees that person's work details, never an admin's own.",
              "ทีมงาน PitchSnack ที่ดูแลลูกค้าของ Control กำหนดผู้รับผิดชอบให้ลูกค้าแต่ละราย อีกฝ่ายของทุกดีลจะเห็นข้อมูลที่ทำงานของบุคคลนั้น ไม่ใช่ข้อมูลส่วนตัวของแอดมิน",
            )}
          </p>
        </div>
        {tab === "members" && (
          <Button className="team-add" onClick={() => setMemberEdit("new")}>
            {c("+ Add team member", "+ เพิ่มสมาชิกทีม")}
          </Button>
        )}
      </header>
      <div className="team-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "members"} onClick={() => setTab("members")}>
          {c("Members", "สมาชิก")} <span>{members.length}</span>
        </button>
        <button role="tab" aria-selected={tab === "leads"} onClick={() => setTab("leads")}>
          {c("Client leads", "ผู้รับผิดชอบลูกค้า")} <span>{data.clients.length}</span>
          {none > 0 && <em>{c(`${none} no lead`, `ไม่มีผู้รับผิดชอบ ${none}`)}</em>}
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">{members.map(member=><button key={member.id} className="rounded-xl border border-border bg-card p-3 text-left" onClick={()=>openLeads(member.id)}><strong>{member.name}</strong><small className="block text-muted-foreground">{roleName(member.role)} · {c(`lead on ${counts.get(member.id)??0} clients`,`ดูแลลูกค้า ${counts.get(member.id)??0} ราย`)}</small></button>)}</div>
      {tab === "members" ? (
        <>
          <section className="team-section" aria-labelledby="team-contact-heading">
            <div className="team-section-head">
              <div>
                <h2 id="team-contact-heading">{c("Team contact", "ติดต่อทีมงาน")}</h2>
                <p>
                  {c(
                    "Shown when a client has no lead, and in every seller's and buyer's Contacts, under PitchSnack.",
                    "แสดงเมื่อลูกค้ายังไม่มีผู้ดูแล และในหน้าผู้ติดต่อของผู้ขายและผู้ซื้อทุกราย ใต้แท็บ PitchSnack",
                  )}
                </p>
              </div>
              <Button variant="outline" onClick={() => setContactEdit(true)}>
                {c("Edit", "แก้ไข")}
              </Button>
            </div>
            <div className="team-contact-grid">
              {(
                [
                  [c("Team", "ทีม"), data.contact.team],
                  [c("Name", "ชื่อ"), data.contact.name],
                  [c("Position", "ตำแหน่ง"), data.contact.position],
                  [c("Email", "อีเมล"), data.contact.email],
                  [c("Phone", "โทรศัพท์"), data.contact.phone],
                  [c("Address", "ที่อยู่"), data.contact.address],
                ] as [string, string | null][]
              ).map(([label, value]) => (
                <div key={label}>
                  <span>{label}</span>
                  <strong>{value || ""}</strong>
                </div>
              ))}
            </div>
          </section>
          <section className="team-section" aria-labelledby="team-members-heading">
            <div className="team-section-head">
              <div>
                <h2 id="team-members-heading">{c("Team members", "สมาชิกทีม")}</h2>
                <p>
                  {c(
                    "Their work email and phone. This is what the other side sees for a lead.",
                    "อีเมลและโทรศัพท์ที่ทำงาน เป็นข้อมูลที่อีกฝ่ายเห็นเมื่อบุคคลนี้เป็นผู้รับผิดชอบ",
                  )}
                </p>
              </div>
            </div>
            <div className="team-table-scroll">
              <table className="team-table team-members-table">
                <thead>
                  <tr>
                    <th>{c("Name · Position", "ชื่อ · ตำแหน่ง")}</th>
                    <th>{c("Work email", "อีเมลที่ทำงาน")}</th>
                    <th>{c("Work phone", "โทรศัพท์ที่ทำงาน")}</th>
                    <th>{c("Role", "บทบาท")}</th>
                    <th>{c("Leads", "ผู้รับผิดชอบ")}</th>
                    <th>
                      <span className="sr-only">{c("Actions", "การดำเนินการ")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="team-unassigned">
                    <td>
                      <div className="team-person">
                        <i>
                          <UserX size={16} />
                        </i>
                        <span>
                          <strong>{c("Unassigned", "ยังไม่มีผู้รับผิดชอบ")}</strong>
                          <small>
                            {c(
                              "Clients with no lead show the team contact",
                              "ลูกค้าที่ไม่มีผู้รับผิดชอบจะแสดงข้อมูลติดต่อทีมงาน",
                            )}
                          </small>
                        </span>
                      </div>
                    </td>
                    <td>{data.contact.email}</td>
                    <td>{data.contact.phone}</td>
                    <td>
                      <span className="team-pill team-pill-amber">
                        {c("Team contact", "ข้อมูลติดต่อทีมงาน")}
                      </span>
                    </td>
                    <td>
                      {none ? (
                        <button
                          className="team-link team-link-amber"
                          onClick={() => openLeads("none")}
                        >
                          {c(`${none} clients ›`, `ลูกค้า ${none} ราย ›`)}
                        </button>
                      ) : (
                        <small>{c("None", "ไม่มี")}</small>
                      )}
                    </td>
                    <td />
                  </tr>
                  {members.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="team-person">
                          <i>{initials(member.name)}</i>
                          <span>
                            <strong>{member.name}</strong>
                            <small>{member.position}</small>
                          </span>
                        </div>
                      </td>
                      <td>{member.workEmail}</td>
                      <td>{member.workPhone}</td>
                      <td>
                        <span
                          className={`team-pill ${member.role === "viewer" ? "team-pill-grey" : "team-pill-teal"}`}
                        >
                          {roleName(member.role)}
                        </span>
                      </td>
                      <td>
                        {member.role === "viewer" ? (
                          <small>{c("Can't lead", "เป็นผู้รับผิดชอบไม่ได้")}</small>
                        ) : (
                          <button className="team-link" onClick={() => openLeads(member.id)}>
                            {c(
                              `${counts.get(member.id) ?? 0} clients ›`,
                              `ลูกค้า ${counts.get(member.id) ?? 0} ราย ›`,
                            )}
                          </button>
                        )}
                      </td>
                      <td>
                        <div className="team-row-actions">
                          <Button variant="outline" onClick={() => setMemberEdit(member)}>
                            {c("Edit", "แก้ไข")}
                          </Button>
                          <Button
                            variant="outline"
                            size="icon"
                            className="team-remove"
                            title={c("Remove", "นำออก")}
                            aria-label={c(`Remove ${member.name}`, `นำ ${member.name} ออก`)}
                            onClick={() => setRetire({ member, makeViewer: false })}
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <div className="team-role-boxes">
            <div>
              <strong>{c("Firm admin", "ผู้ดูแลบริษัท")}</strong>
              {c(
                "Adds clients and team members, sets leads, works on every client.",
                "เพิ่มลูกค้าและสมาชิกทีม กำหนดผู้รับผิดชอบ ดูแลลูกค้าทุกราย",
              )}
            </div>
            <div>
              <strong>{c("Deal lead", "ผู้รับผิดชอบดีล")}</strong>
              {c(
                "Works on the clients they lead: the listing, NDAs, Pipeline and messages.",
                "ดูแลลูกค้าที่ตนรับผิดชอบ: ประกาศ NDA ไปป์ไลน์ และข้อความ",
              )}
            </div>
            <div>
              <strong>{c("Viewer", "ผู้ดูอย่างเดียว")}</strong>
              {c(
                "Sees the clients' listings and deals. Can't answer anything or lead a client.",
                "เห็นประกาศและดีลของลูกค้า ตอบหรือเป็นผู้รับผิดชอบไม่ได้",
              )}
            </div>
            <div className="team-never">
              <strong>{c("Never", "ทำไม่ได้")}</strong>
              {c(
                "Show an admin's own email or phone to the other side.",
                "แสดงอีเมลหรือโทรศัพท์ส่วนตัวของแอดมินให้อีกฝ่าย",
              )}
            </div>
          </div>
        </>
      ) : (
        <section className="team-section" aria-labelledby="client-leads-heading">
          <div className="team-section-head">
            <div>
              <h2 id="client-leads-heading">
                {c("Who leads each client", "ผู้รับผิดชอบลูกค้าแต่ละราย")}
              </h2>
              <p>
                {c(
                  "Firm admins and deal leads can lead a client. Every open deal shows the new lead at once.",
                  "ผู้ดูแลบริษัทและผู้รับผิดชอบดีลเป็นผู้รับผิดชอบลูกค้าได้ ทุกดีลที่เปิดอยู่จะแสดงผู้รับผิดชอบใหม่ทันที",
                )}
              </p>
            </div>
          </div>
          <div className="team-filters">
            <label className="team-search">
              <Search size={16} />
              <input
                type="search"
                value={filters.search}
                onChange={(event) => setFilters({ ...filters, search: event.target.value })}
                placeholder={c(
                  "Search client name or ref (PS-… or INV-…)",
                  "ค้นหาชื่อลูกค้าหรือรหัส (PS-… หรือ INV-…)",
                )}
                aria-label={c("Search clients", "ค้นหาลูกค้า")}
              />
            </label>
            <div className="team-side" role="group" aria-label={c("Side", "ฝั่ง")}>
              {(["all", "seller", "buyer"] as const).map((side) => (
                <button
                  key={side}
                  aria-pressed={filters.side === side}
                  onClick={() => setFilters({ ...filters, side })}
                >
                  {side === "all"
                    ? c("All", "ทั้งหมด")
                    : side === "seller"
                      ? c("Sellers", "ผู้ขาย")
                      : c("Buyers", "ผู้ซื้อ")}
                </button>
              ))}
            </div>
            <select
              className="team-select"
              aria-label={c("Lead", "ผู้รับผิดชอบ")}
              value={filters.lead}
              onChange={(event) => setFilters({ ...filters, lead: event.target.value })}
            >
              <option value="all">
                {c("All leads", "ผู้รับผิดชอบทั้งหมด")} ({data.clients.length})
              </option>
              {eligible.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({counts.get(member.id) ?? 0})
                </option>
              ))}
              <option value="none">
                {c("No lead", "ไม่มีผู้รับผิดชอบ")} ({none})
              </option>
            </select>
            {none > 0 && filters.lead !== "none" && (
              <button
                className="team-no-lead"
                onClick={() => setFilters({ ...filters, lead: "none" })}
              >
                {c(`${none} clients have no lead ›`, `ลูกค้า ${none} รายยังไม่มีผู้รับผิดชอบ ›`)}
              </button>
            )}
          </div>
          {selected.size > 0 && (
            <div className="team-bulk">
              <strong>{c(`${selected.size} selected`, `เลือกแล้ว ${selected.size} ราย`)}</strong>
              <span>{c("Assign lead", "กำหนดผู้รับผิดชอบ")}</span>
              <select
                className="team-select"
                aria-label={c("Assign lead", "กำหนดผู้รับผิดชอบ")}
                value={bulkChoice}
                onChange={(event) => setBulkChoice(event.target.value)}
              >
                <option value="">{c("Choose…", "เลือก…")}</option>
                {eligible.map((member) => (
                  <option key={member.id} value={member.id}>
                    {member.name} · {member.position}
                  </option>
                ))}
                <option value="none">
                  {c("No lead: team contact", "ไม่มี: ใช้ข้อมูลติดต่อทีมงาน")}
                </option>
              </select>
              <Button
                disabled={!bulkChoice || busy}
                onClick={() =>
                  void assign(selectedRows, bulkChoice === "none" ? null : bulkChoice, true)
                }
              >
                {c("Assign", "กำหนด")}
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setSelected(new Set());
                  setBulkChoice("");
                }}
              >
                {c("Clear", "ล้าง")}
              </Button>
            </div>
          )}
          {pageSelected &&
            filtered.length > paging.rows.length &&
            selected.size < filtered.length && (
              <div className="team-select-all">
                {c(
                  `All ${paging.rows.length} on this page are selected.`,
                  `เลือกทั้ง ${paging.rows.length} รายในหน้านี้แล้ว`,
                )}{" "}
                <button
                  className="team-link"
                  onClick={() => setSelected(new Set(filtered.map(teamClientKey)))}
                >
                  {c(
                    `Select all ${filtered.length} that match`,
                    `เลือกทั้งหมด ${filtered.length} รายที่ตรงกัน`,
                  )}
                </button>
              </div>
            )}
          <div className="team-table-scroll">
            <table className="team-table team-leads-table">
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      aria-label={c("Select this page", "เลือกหน้านี้")}
                      checked={pageSelected}
                      onChange={togglePage}
                    />
                  </th>
                  <th>{c("Client", "ลูกค้า")}</th>
                  <th>{c("Holds", "รายการ")}</th>
                  <th>{c("Lead", "ผู้รับผิดชอบ")}</th>
                  <th>{c("The other side sees", "อีกฝ่ายเห็น")}</th>
                </tr>
              </thead>
              <tbody>
                {paging.rows.map((client) => {
                  const member = client.leadId ? memberMap.get(client.leadId) : null;
                  const person = member ?? data.contact;
                  const phone = member?.workPhone ?? data.contact.phone;
                  const email = member?.workEmail ?? data.contact.email;
                  return (
                    <tr
                      key={teamClientKey(client)}
                      className={selected.has(teamClientKey(client)) ? "team-picked" : undefined}
                    >
                      <td>
                        <input
                          type="checkbox"
                          aria-label={c(`Select ${client.name}`, `เลือก ${client.name}`)}
                          checked={selected.has(teamClientKey(client))}
                          onChange={() => toggle(client)}
                        />
                      </td>
                      <td>
                        <strong>{client.name}</strong>
                        <small>{client.ref} · </small>
                        <span
                          className={`team-pill ${client.kind === "seller" ? "team-pill-seller" : "team-pill-buyer"}`}
                        >
                          {client.kind === "seller" ? c("Seller", "ผู้ขาย") : client.kind === "buyer" ? c("Buyer", "ผู้ซื้อ") : c("Advisor", "ที่ปรึกษา")}
                        </span>
                      </td>
                      <td>{client.holds ?? "—"}</td>
                      <td>
                        <Button variant="ghost" className={member?"":"team-select-warn"} aria-label={c(`Lead for ${client.name}`,`ผู้รับผิดชอบของ ${client.name}`)} disabled={busy} onClick={()=>{const group=clientWorkspace.data?.groups.find(g=>g.root.kind===client.kind&&g.root.id===client.id);if(group)setLeadGroup(group);else toast.error(c("Could not load the client. Refresh and try again.","ไม่สามารถโหลดลูกค้าได้ โปรดรีเฟรชแล้วลองอีกครั้ง"));}}>{member?.name??c("No lead · assign","ยังไม่มีผู้ดูแล · กำหนด")}</Button>
                      </td>
                      <td>
                        <span className={member ? "team-sees" : "team-sees-none"}>
                          {member
                            ? [member.name, member.position].filter(Boolean).join(" · ")
                            : [data.contact.team, data.contact.name].filter(Boolean).join(" · ")}
                        </span>
                        <small>{[phone, email].filter(Boolean).join(" · ")}</small>
                      </td>
                    </tr>
                  );
                })}
                {!paging.rows.length && (
                  <tr>
                    <td colSpan={5} className="team-empty">
                      {filters.lead === "none" &&
                      none === 0 &&
                      !filters.search &&
                      filters.side === "all" ? (
                        <strong>
                          {c("Every client has a lead.", "ลูกค้าทุกรายมีผู้รับผิดชอบแล้ว")}
                        </strong>
                      ) : (
                        c("No clients match.", "ไม่พบลูกค้าที่ตรงกัน")
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="team-pager">
            <span>
              {filtered.length > 0 && (
                <>
                  {c("Showing", "แสดง")}{" "}
                  <strong>
                    {paging.from + 1}–{paging.to}
                  </strong>{" "}
                  {c("of", "จาก")} <strong>{filtered.length}</strong> {c("clients", "ราย")}
                </>
              )}
            </span>
            <div>
              <Button
                variant="outline"
                disabled={paging.current <= 1}
                onClick={() => setPage(paging.current - 1)}
              >
                ‹ {c("Previous", "ก่อนหน้า")}
              </Button>
              <span>
                {c("Page", "หน้า")} {paging.current} / {paging.pages}
              </span>
              <Button
                variant="outline"
                disabled={paging.current >= paging.pages}
                onClick={() => setPage(paging.current + 1)}
              >
                {c("Next", "ถัดไป")} ›
              </Button>
            </div>
          </div>
        </section>
      )}
      {leadGroup&&clientWorkspace.data&&<ClientLeadDialog group={leadGroup} workspace={clientWorkspace.data} onClose={()=>setLeadGroup(null)}/>}
      <Dialog open={contactEdit} onOpenChange={setContactEdit}>
        <ContactForm
          contact={data.contact}
          c={c}
          busy={busy}
          cancel={() => setContactEdit(false)}
          save={async (values) => {
            if (await run(() => saveContact({ data: values }))) setContactEdit(false);
          }}
        />
      </Dialog>
      <Dialog
        open={memberEdit !== null}
        onOpenChange={(open) => {
          if (!open) setMemberEdit(null);
        }}
      >
        {memberEdit && (
          <MemberForm
            key={memberEdit === "new" ? "new" : memberEdit.id}
            member={memberEdit === "new" ? null : memberEdit}
            c={c}
            busy={busy}
            cancel={() => setMemberEdit(null)}
            save={async (values) => {
              if (
                memberEdit !== "new" &&
                values.role === "viewer" &&
                memberEdit.role !== "viewer" &&
                (counts.get(memberEdit.id) ?? 0) > 0
              ) {
                setMemberEdit(null);
                setRetire({ member: memberEdit, makeViewer: true });
                return;
              }
              if (
                await run(() =>
                  saveMember({
                    data: { ...values, ...(memberEdit !== "new" ? { id: memberEdit.id } : {}) },
                  }),
                )
              )
                setMemberEdit(null);
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={retire !== null}
        onOpenChange={(open) => {
          if (!open) setRetire(null);
        }}
      >
        {retire && (
          <RetireForm
            key={`${retire.member.id}:${retire.makeViewer}`}
            member={retire.member}
            makeViewer={retire.makeViewer}
            count={counts.get(retire.member.id) ?? 0}
            eligible={eligible.filter((member) => member.id !== retire.member.id)}
            c={c}
            busy={busy}
            cancel={() => setRetire(null)}
            confirm={async (replacement) => {
              const count = counts.get(retire.member.id) ?? 0;
              if (
                await run(() =>
                  retireMember({
                    data: {
                      id: retire.member.id,
                      reassign: count > 0,
                      replacementId: count > 0 && replacement !== "none" ? replacement : null,
                      makeViewer: retire.makeViewer,
                    },
                  }),
                )
              )
                setRetire(null);
            }}
          />
        )}
      </Dialog>
    </div>
  );
}

function ContactForm({
  contact,
  c,
  busy,
  cancel,
  save,
}: {
  contact: TeamContact;
  c: Copy;
  busy: boolean;
  cancel: () => void;
  save: (value: TeamContact) => Promise<void>;
}) {
  const [values, setValues] = useState(contact);
  const set = (key: keyof TeamContact, value: string) => setValues({ ...values, [key]: value });
  return (
    <DialogContent>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save(values);
        }}
      >
        <DialogHeader>
          <DialogTitle>{c("Edit team contact", "แก้ไขข้อมูลติดต่อทีมงาน")}</DialogTitle>
          <DialogDescription>
            {c(
              "Team, Name and Email are required. Name may be filled in later by Control.",
              "ทีม ชื่อ และอีเมลเป็นช่องที่จำเป็น Control สามารถกรอกชื่อภายหลังได้",
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="team-form-grid">
          {(
            [
              ["team", c("Team", "ทีม"), true],
              ["name", c("Name", "ชื่อ"), true],
              ["position", c("Position", "ตำแหน่ง"), false],
              ["email", c("Email", "อีเมล"), true],
              ["phone", c("Phone", "โทรศัพท์"), false],
              ["address", c("Address", "ที่อยู่"), false],
            ] as [keyof TeamContact, string, boolean][]
          ).map(([key, label, required]) => (
            <div key={key}>
              <Label htmlFor={`contact-${key}`}>
                {label}
                {required && " *"}
              </Label>
              <Input
                id={`contact-${key}`}
                type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                value={values[key] ?? ""}
                required={required}
                onChange={(event) => set(key, event.target.value)}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={cancel}>
            {c("Cancel", "ยกเลิก")}
          </Button>
          <Button disabled={busy} type="submit">
            {c("Save", "บันทึก")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function MemberForm({
  member,
  c,
  busy,
  cancel,
  save,
}: {
  member: TeamMember | null;
  c: Copy;
  busy: boolean;
  cancel: () => void;
  save: (value: Omit<TeamMember, "id">) => Promise<void>;
}) {
  const [values, setValues] = useState<Omit<TeamMember, "id">>({
    name: member?.name ?? "",
    position: member?.position ?? "",
    workEmail: member?.workEmail ?? "",
    workPhone: member?.workPhone ?? "",
    role: member?.role ?? "deal_lead",
  });
  return (
    <DialogContent>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save(values);
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {member
              ? c("Edit team member", "แก้ไขสมาชิกทีม")
              : c("Add team member", "เพิ่มสมาชิกทีม")}
          </DialogTitle>
          <DialogDescription>
            {c("Use only this person's work details.", "ใช้เฉพาะข้อมูลที่ทำงานของบุคคลนี้")}
          </DialogDescription>
        </DialogHeader>
        <div className="team-form-grid">
          <div>
            <Label htmlFor="member-name">{c("Name", "ชื่อ")} *</Label>
            <Input
              id="member-name"
              required
              value={values.name}
              onChange={(event) => setValues({ ...values, name: event.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="member-position">{c("Position", "ตำแหน่ง")} *</Label>
            <Input
              id="member-position"
              required
              value={values.position}
              onChange={(event) => setValues({ ...values, position: event.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="member-email">{c("Work email", "อีเมลที่ทำงาน")} *</Label>
            <Input
              id="member-email"
              required
              type="email"
              value={values.workEmail}
              onChange={(event) => setValues({ ...values, workEmail: event.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="member-phone">{c("Work phone", "โทรศัพท์ที่ทำงาน")}</Label>
            <Input
              id="member-phone"
              type="tel"
              value={values.workPhone ?? ""}
              onChange={(event) => setValues({ ...values, workPhone: event.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="member-role">{c("Role", "บทบาท")} *</Label>
            <select
              id="member-role"
              className="team-select"
              required
              value={values.role}
              onChange={(event) => setValues({ ...values, role: event.target.value as TeamRole })}
            >
              <option value="firm_admin">{c("Firm admin", "ผู้ดูแลบริษัท")}</option>
              <option value="deal_lead">{c("Deal lead", "ผู้รับผิดชอบดีล")}</option>
              <option value="viewer">{c("Viewer", "ผู้ดูอย่างเดียว")}</option>
            </select>
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={cancel}>
            {c("Cancel", "ยกเลิก")}
          </Button>
          <Button disabled={busy} type="submit">
            {c("Save", "บันทึก")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

function RetireForm({
  member,
  makeViewer,
  count,
  eligible,
  c,
  busy,
  cancel,
  confirm,
}: {
  member: TeamMember;
  makeViewer: boolean;
  count: number;
  eligible: TeamMember[];
  c: Copy;
  busy: boolean;
  cancel: () => void;
  confirm: (replacement: string) => Promise<void>;
}) {
  const [replacement, setReplacement] = useState("");
  const first = member.name.split(/\s+/)[0] ?? member.name;
  return (
    <DialogContent>
      <DialogHeader>
        <DialogTitle>
          {makeViewer
            ? c(`Change ${member.name} to Viewer?`, `เปลี่ยน ${member.name} เป็นผู้ดูอย่างเดียว?`)
            : c(`Remove ${member.name}?`, `นำ ${member.name} ออก?`)}
        </DialogTitle>
        <DialogDescription>
          {count
            ? c(
                `${first} leads ${count} clients. Give them to someone else first: the other side of their deals sees the new lead at once.`,
                `${first} เป็นผู้รับผิดชอบลูกค้า ${count} ราย โปรดมอบให้ผู้อื่นก่อน อีกฝ่ายของดีลจะเห็นผู้รับผิดชอบใหม่ทันที`,
              )
            : c(`${first} leads no clients.`, `${first} ไม่ได้เป็นผู้รับผิดชอบลูกค้าใด`)}
        </DialogDescription>
      </DialogHeader>
      {count > 0 && (
        <div>
          <Label htmlFor="retire-replacement">
            {c(`Reassign ${count} clients to`, `มอบลูกค้า ${count} รายให้`)}
          </Label>
          <select
            id="retire-replacement"
            className="team-select"
            value={replacement}
            onChange={(event) => setReplacement(event.target.value)}
          >
            <option value="">{c("Choose…", "เลือก…")}</option>
            {eligible.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name} · {option.position}
              </option>
            ))}
            <option value="none">
              {c("No lead: team contact", "ไม่มี: ใช้ข้อมูลติดต่อทีมงาน")}
            </option>
          </select>
        </div>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={cancel}>
          {c("Cancel", "ยกเลิก")}
        </Button>
        <Button
          disabled={busy || (count > 0 && !replacement)}
          onClick={() => void confirm(replacement)}
        >
          {makeViewer
            ? c("Reassign and save", "มอบงานและบันทึก")
            : count
              ? c("Reassign and remove", "มอบงานและนำออก")
              : c("Remove", "นำออก")}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
