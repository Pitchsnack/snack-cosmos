import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useTranslation } from "@/i18n/language";
import { useRefreshControlClients } from "@/hooks/use-control-clients";
import { assignControlClient, setControlClientLead } from "@/lib/control-client-groups.functions";
import {
  isClientRoot,
  rootKey,
  profileKey,
  type ClientGroup,
  type ClientProfile,
  type ClientWorkspace,
} from "@/lib/control-client-groups";
export function ClientLeadDialog({
  group,
  workspace,
  onClose,
}: {
  group: ClientGroup;
  workspace: ClientWorkspace;
  onClose: () => void;
}) {
  const { language } = useTranslation(),
    save = useServerFn(setControlClientLead),
    refresh = useRefreshControlClients();
  const [member, setMember] = useState(group.leadId ?? "none"),
    [busy, setBusy] = useState(false);
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const run = async () => {
    setBusy(true);
    try {
      await save({
        data: {
          kind: group.root.kind,
          id: group.root.id,
          memberId: member === "none" ? null : member,
        },
      });
      await refresh();
      toast.success(
        c(
          `${workspace.members.find((m) => m.id === member)?.name ?? "Team contact"} now leads ${group.root.name}.`,
          `กำหนดผู้ดูแล ${group.root.name} แล้ว`,
        ),
      );
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {c("Change lead", "เปลี่ยนผู้ดูแล")} · {group.root.name}
          </DialogTitle>
          <DialogDescription>
            {c(
              "The lead looks after every business, investor and advisor profile of this client, and is the contact the other side sees.",
              "ผู้ดูแลรับผิดชอบทุกธุรกิจ นักลงทุน และที่ปรึกษาของลูกค้ารายนี้ และเป็นผู้ติดต่อที่อีกฝ่ายเห็น",
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="control-scroll-clients">
          {workspace.members
            .filter((m) => m.role !== "viewer")
            .map((m) => (
              <Button
                key={m.id}
                variant={member === m.id ? "secondary" : "ghost"}
                className="w-full justify-between"
                onClick={() => setMember(m.id)}
              >
                {m.name}
                {m.id === group.leadId && <small>{c("now", "ปัจจุบัน")}</small>}
              </Button>
            ))}
        </div>
        <Button variant="ghost" onClick={() => setMember("none")}>
          {c("Team contact", "ผู้ติดต่อทีม")}
        </Button>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c("Cancel", "ยกเลิก")}
          </Button>
          <Button disabled={busy || member === (group.leadId ?? "none")} onClick={() => void run()}>
            {c("Save", "บันทึก")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
export function ClientMoveDialog({
  profile,
  workspace,
  onClose,
}: {
  profile: ClientProfile;
  workspace: ClientWorkspace;
  onClose: () => void;
}) {
  const { language } = useTranslation(),
    save = useServerFn(assignControlClient),
    refresh = useRefreshControlClients();
  const [search, setSearch] = useState(""),
    [target, setTarget] = useState(""),
    [replacement, setReplacement] = useState(""),
    [busy, setBusy] = useState(false);
  const c = (en: string, th: string) => (language === "th" ? th : en);
  const current = rootKey(profile);
  const group = workspace.groups.find((g) => g.key === current);
  const needsReplacement = isClientRoot(profile) && !!group && group.profiles.length > 1;
  const roots = workspace.groups.filter((g) =>
    g.root.name.toLowerCase().includes(search.toLowerCase()),
  );
  const run = async () => {
    const dst = workspace.groups.find((g) => g.key === target);
    const rep = group?.profiles.find((p) => profileKey(p.kind, p.id) === replacement);
    setBusy(true);
    try {
      await save({
        data: {
          kind: profile.kind,
          id: profile.id,
          targetKind: dst?.root.kind ?? null,
          targetId: dst?.root.id ?? null,
          newClient: target === "new",
          ...(rep ? { replacementKind: rep.kind, replacementId: rep.id } : {}),
        },
      });
      await refresh();
      onClose();
      toast.success(
        c(
          `${profile.name} ${current ? "moved" : "assigned"} to ${dst?.root.name ?? profile.name}.`,
          `กำหนดลูกค้าให้ ${profile.name} แล้ว`,
        ),
      );
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {c(
              current ? "Move to client…" : "Assign to client",
              current ? "ย้ายไปยังลูกค้า…" : "กำหนดลูกค้า",
            )}
          </DialogTitle>
          <DialogDescription>
            {c(
              "Only the grouping changes. The profile, its deals, NDAs and messages stay as they are, and buyers and sellers see nothing new.",
              "เปลี่ยนเฉพาะการจัดกลุ่ม โปรไฟล์ ดีล NDA และข้อความคงเดิม ผู้ซื้อและผู้ขายไม่เห็นการเปลี่ยนแปลง",
            )}
          </DialogDescription>
        </DialogHeader>
        <Input
          aria-label={c("Search clients", "ค้นหาลูกค้า")}
          placeholder={c("Search clients", "ค้นหาลูกค้า")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="control-scroll-clients">
          {!roots.length && (
            <p className="text-muted-foreground">
              {c("No client matches. Use + New client.", "ไม่พบลูกค้าที่ตรงกัน ใช้ + ลูกค้าใหม่")}
            </p>
          )}
          {roots.map((g) => (
            <Button
              key={g.key}
              className="h-auto w-full justify-between"
              variant={target === g.key ? "secondary" : "ghost"}
              onClick={() => setTarget(g.key)}
            >
              <span>
                {g.root.name}
                <small className="block text-left text-muted-foreground">
                  {g.profiles.length} {c("items", "รายการ")}
                </small>
              </span>
              {g.key === current && c("now", "ปัจจุบัน")}
            </Button>
          ))}
        </div>
        <Button variant="outline" disabled={isClientRoot(profile)} onClick={() => setTarget("new")}>
          {c("+ New client", "+ ลูกค้าใหม่")} · {profile.name}
        </Button>
        {needsReplacement && target !== current && (
          <>
            <p>
              {c(
                `Choose the new client profile for ${profile.name}`,
                `เลือกโปรไฟล์หลักใหม่สำหรับ ${profile.name}`,
              )}
            </p>
            <Select value={replacement} onValueChange={setReplacement}>
              <SelectTrigger>
                <SelectValue placeholder={c("Client profile", "โปรไฟล์หลักของลูกค้า")} />
              </SelectTrigger>
              <SelectContent>
                {group.profiles
                  .filter((p) => p.id !== profile.id || p.kind !== profile.kind)
                  .map((p) => (
                    <SelectItem key={profileKey(p.kind, p.id)} value={profileKey(p.kind, p.id)}>
                      {p.name} · {p.ref}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {c("Cancel", "ยกเลิก")}
          </Button>
          <Button
            disabled={busy || !target || target === current || (needsReplacement && !replacement)}
            onClick={() => void run()}
          >
            {c("Move", "ย้าย")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
