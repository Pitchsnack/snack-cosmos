import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useControlChoiceTransition } from "@/hooks/use-control-choice-transition";
import {
  choiceQueryAffected,
  createChoiceSwitcher,
  switchFailureText,
  type ChoiceTransition,
} from "@/lib/control-choice-switch";
import {
  PICK_REJECTED_EVENT,
  PICK_SAVE_HEADER,
  setTabPick,
  syncTabPickScope,
  tabPick,
} from "@/lib/control-pick";
import type { ClientChoice } from "@/lib/control-client-groups";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Briefcase, Users, ChevronDown } from "lucide-react";
import { useControlClients } from "@/hooks/use-control-clients";
import {
  kindCounts,
  memberGroups,
  selectedProfiles,
  unassignedProfiles,
  type ClientKind,
  type ClientProfile,
} from "@/lib/control-client-groups";
import { saveControlClientChoice } from "@/lib/control-client-groups.functions";
import { useTranslation } from "@/i18n/language";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandItem,
  CommandEmpty,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { ControlAddProfile } from "./control-add-profile";
export function ClientControls() {
  const q = useControlClients(),
    { language } = useTranslation();
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const save = useServerFn(saveControlClientChoice);
  const qc = useQueryClient();
  const { key } = useControlChoiceTransition();
  const { mutateAsync } = useMutation({
    mutationFn: (choice: ClientChoice) =>
      save({ data: choice, headers: { [PICK_SAVE_HEADER]: "1" } }),
  });
  const user = key[1],
    workspace = key[2];
  const switchChoice = useMemo(
    () =>
      createChoiceSwitcher(qc, ["client-choice-transition", user, workspace], (choice) =>
        mutateAsync(choice),
      ),
    [qc, user, workspace, mutateAsync],
  );
  const [clientOpen, setClientOpen] = useState(false),
    [teamOpen, setTeamOpen] = useState(false),
    [add, setAdd] = useState(false);
  const shown = q.data?.choice;
  const userId = typeof user === "string" ? user : null;
  // This tab's requests name the pick the top bar shows, for this account and workspace only.
  useEffect(() => {
    if (!q.enabled) return;
    syncTabPickScope(`${userId}:${workspace ?? ""}`);
    if (shown && !tabPick()) {
      setTabPick(shown, userId);
      syncTabPickScope(`${userId}:${workspace ?? ""}`);
    }
  }, [q.enabled, shown, userId, workspace]);
  // The server refused this tab's pick (client or member no longer available): fall back to the saved pick.
  useEffect(() => {
    const refused = () => {
      if (qc.getQueryData<ChoiceTransition>(["client-choice-transition", user, workspace])?.pending)
        return;
      setTabPick(null);
      void qc.resetQueries({ predicate: (query) => choiceQueryAffected(query.queryKey) });
    };
    window.addEventListener(PICK_REJECTED_EVENT, refused);
    return () => window.removeEventListener(PICK_REJECTED_EVENT, refused);
  }, [qc, user, workspace]);
  if (!q.enabled) return null;
  if (q.error && !q.data)
    return (
      <Button variant="ghost" onClick={() => void q.refetch()}>
        {c("Could not load clients. Retry", "ไม่สามารถโหลดลูกค้าได้ ลองอีกครั้ง")}
      </Button>
    );
  if (!q.data) return null;
  const d = q.data,
    groups = memberGroups(d.groups, d.choice);
  const chosen = groups.find(
    (g) => g.root.id === d.choice.clientId && g.root.kind === d.choice.clientKind,
  );
  const member = d.members.find((m) => m.id === d.choice.memberId);
  const pick = (patch: Partial<typeof d.choice>) => {
    const next = { ...d.choice, ...patch };
    const name =
      "memberMode" in patch
        ? next.memberMode === "everyone"
          ? c("Everyone", "ทุกคน")
          : (d.members.find((m) => m.id === next.memberId)?.name ?? c("My clients", "ลูกค้าของฉัน"))
        : next.clientMode === "none"
          ? c("No client yet", "ยังไม่มีลูกค้า")
          : next.clientMode === "all"
            ? c("All clients", "ลูกค้าทั้งหมด")
            : (d.groups.find((g) => g.root.kind === next.clientKind && g.root.id === next.clientId)
                ?.root.name ?? c("Client", "ลูกค้า"));
    setClientOpen(false);
    setTeamOpen(false);
    void switchChoice(next, d.choice, () =>
      toast.error(switchFailureText(name, language === "th")),
    );
  };
  return (
    <>
      <Popover open={clientOpen} onOpenChange={setClientOpen}>
        <PopoverTrigger asChild>
          <button className="control-header-box" aria-label={c("Client", "ลูกค้า")}>
            <Briefcase aria-hidden="true" />
            <span>
              <small>{c("Client", "ลูกค้า")}</small>
              <b>
                {d.choice.clientMode === "none"
                  ? c("No client yet", "ยังไม่มีลูกค้า")
                  : (chosen?.root.name ?? c("All clients", "ลูกค้าทั้งหมด"))}
              </b>
            </span>
            <ChevronDown aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-80 p-0">
          <Command>
            <CommandInput placeholder={c("Search clients", "ค้นหาลูกค้า")} />
            <CommandList>
              <CommandEmpty>
                {c("No client matches. Use + New client.", "ไม่พบลูกค้าที่ตรงกัน ใช้ + ลูกค้าใหม่")}
              </CommandEmpty>
              <CommandItem
                onSelect={() => {
                  setClientOpen(false);
                  setAdd(true);
                }}
              >
                {c("+ Add new client", "+ เพิ่มลูกค้าใหม่")}
              </CommandItem>
              <CommandItem
                onSelect={() => void pick({ clientMode: "all", clientId: null, clientKind: null })}
              >
                {c("All clients", "ลูกค้าทั้งหมด")}
              </CommandItem>
              {groups.map((g) => (
                <CommandItem
                  key={g.key}
                  value={g.root.name}
                  onSelect={() =>
                    void pick({
                      clientMode: "client",
                      clientKind: g.root.kind,
                      clientId: g.root.id,
                    })
                  }
                >
                  <div>
                    <b>{g.root.name}</b>
                    <KindCounts profiles={g.profiles} c={c} />
                  </div>
                </CommandItem>
              ))}
              <CommandItem
                onSelect={() => void pick({ clientMode: "none", clientId: null, clientKind: null })}
              >
                <div data-client-none>
                  <b>{c("No client yet", "ยังไม่มีลูกค้า")}</b>
                  <KindCounts profiles={unassignedProfiles(d.profiles)} c={c} />
                </div>
              </CommandItem>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <Popover open={teamOpen} onOpenChange={setTeamOpen}>
        <PopoverTrigger asChild>
          <button className="control-header-box" aria-label={c("Team member", "สมาชิกทีม")}>
            <Users aria-hidden="true" />
            <span>
              <small>{c("Team member", "สมาชิกทีม")}</small>
              <b>
                {d.choice.memberMode === "everyone"
                  ? c("Everyone", "ทุกคน")
                  : (member?.name ?? c("My clients", "ลูกค้าของฉัน"))}
              </b>
            </span>
            <ChevronDown aria-hidden="true" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-72">
          <p className="mb-2 text-sm font-semibold">
            {c("Show clients led by", "แสดงลูกค้าที่ดูแลโดย")}
          </p>
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={() =>
              void pick({
                memberMode: "everyone",
                memberId: null,
                clientMode: "all",
                clientKind: null,
                clientId: null,
              })
            }
          >
            {c("Everyone", "ทุกคน")}
          </Button>
          {d.members.map((m) => (
            <Button
              key={m.id}
              variant="ghost"
              className="h-auto w-full justify-start"
              onClick={() =>
                void pick({
                  memberMode: "member",
                  memberId: m.id,
                  clientMode: "all",
                  clientKind: null,
                  clientId: null,
                })
              }
            >
              <span>
                {m.name}
                <small className="block text-muted-foreground">
                  {c(`Lead on ${m.count} clients`, `ดูแลลูกค้า ${m.count} ราย`)}
                </small>
              </span>
            </Button>
          ))}
          <p className="mt-2 text-xs text-muted-foreground">
            {c("Leads are set on the Team page.", "กำหนดผู้ดูแลได้ที่หน้าทีม")}
          </p>
        </PopoverContent>
      </Popover>
      <Dialog open={add} onOpenChange={setAdd}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{c("Add new client", "เพิ่มลูกค้าใหม่")}</DialogTitle>
            <DialogDescription>
              {c(
                "A client starts as its first profile. Pick what it is, then fill in the usual setup wizard.",
                "ลูกค้าเริ่มจากโปรไฟล์หลัก เลือกประเภทแล้วกรอกขั้นตอนตั้งค่าตามปกติ",
              )}
            </DialogDescription>
          </DialogHeader>
          {(["seller", "buyer", "advisor"] as ClientKind[]).map((kind) => (
            <ControlAddProfile key={kind} kind={kind} newClient onStarted={() => setAdd(false)} />
          ))}
        </DialogContent>
      </Dialog>
    </>
  );
}
function KindCounts({
  profiles,
  c,
}: {
  profiles: ClientProfile[];
  c: (en: string, th: string) => string;
}) {
  const n = kindCounts(profiles);
  return (
    <small className="block text-muted-foreground">
      {n.seller} {c("businesses", "ธุรกิจ")} · {n.buyer} {c("investors", "นักลงทุน")} · {n.advisor}{" "}
      {c("advisors", "ที่ปรึกษา")}
    </small>
  );
}
export function ControlTabCount({ kind }: { kind: ClientKind }) {
  const q = useControlClients();
  if (!q.enabled || !q.data) return null;
  const n = selectedProfiles(q.data.profiles, q.data.groups, q.data.choice).filter(
    (p) => p.kind === kind,
  ).length;
  return n ? (
    <span className="control-tab-count" aria-label={`${n} profiles`}>
      {n}
    </span>
  ) : null;
}
