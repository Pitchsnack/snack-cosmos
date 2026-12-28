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
import { useTranslation } from "@/i18n/language";
import { useRefreshControlClients } from "@/hooks/use-control-clients";
import { setControlClientLead } from "@/lib/control-client-groups.functions";
import { type ClientGroup, type ClientWorkspace } from "@/lib/control-client-groups";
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
export { ClientAssignmentDialog as ClientMoveDialog } from "./client-assignment";
