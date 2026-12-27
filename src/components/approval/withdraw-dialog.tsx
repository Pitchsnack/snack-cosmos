import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useControlClients, useRefreshControlClients } from "@/hooks/use-control-clients";
import { assignControlClient } from "@/lib/control-client-groups.functions";
import { profileKey, type ClientKind } from "@/lib/control-client-groups";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useTranslation } from "@/i18n/language";
import type { ApprovalRole } from "@/lib/approval-notices.functions";

/** Withdraw from the Marketplace? — the live state's remove pop-up. */
export function WithdrawDialog({ open, role, busy, onClose, onConfirm, profile }: {
  open: boolean; role: ApprovalRole; busy?: boolean; profile?: {kind:ClientKind;id:string}; onClose: () => void; onConfirm: () => void;
}) {
  const { t, language } = useTranslation();const q=useControlClients(),refresh=useRefreshControlClients(),assign=useServerFn(assignControlClient);const [replacement,setReplacement]=useState(""),[moving,setMoving]=useState(false);
  const group=q.enabled&&profile?q.data?.groups.find(g=>g.root.kind===profile.kind&&g.root.id===profile.id&&g.profiles.length>1):undefined;
  const confirm=async()=>{if(!group){onConfirm();return;}const rep=group.profiles.find(p=>profileKey(p.kind,p.id)===replacement);if(!rep||!profile)return;setMoving(true);try{await assign({data:{kind:profile.kind,id:profile.id,targetKind:null,targetId:null,replacementKind:rep.kind,replacementId:rep.id,newClient:false}});await refresh();onConfirm();}catch(e){toast.error((e as Error).message);}finally{setMoving(false);}};
  useEffect(()=>{if(open)setReplacement("");},[open]);
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) setTimeout(() => stayRef.current?.focus(), 50); }, [open]);
  const line = role === "seller"
    ? t("Your profile becomes private, and new buyers can't contact you.")
    : role === "advisor"
      ? t("Your profile becomes private, and new sellers and buyers can't contact you.")
      : t("Your profile becomes private, and new sellers can't contact you.");
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-[440px] p-6" aria-label={t("Withdraw from the Marketplace?")}>
        <DialogTitle className="text-[18px] font-bold">{t("Withdraw from the Marketplace?")}</DialogTitle>
        <DialogDescription className="mt-2 text-[13.5px] leading-relaxed text-muted-foreground">{line}</DialogDescription>
        <p className="mt-1 text-[13.5px] leading-relaxed text-muted-foreground">{t("You can change your mind and list your company again at any time.")}</p>
        {group&&<div className="mt-3"><p>{language==="th"?`เลือกโปรไฟล์หลักใหม่สำหรับ ${group.root.name}`:`Choose the new client profile for ${group.root.name}`}</p><Select value={replacement} onValueChange={setReplacement}><SelectTrigger><SelectValue placeholder={language==="th"?"โปรไฟล์หลักของลูกค้า":"Client profile"}/></SelectTrigger><SelectContent>{group.profiles.filter(p=>p.kind!==profile?.kind||p.id!==profile?.id).map(p=><SelectItem key={profileKey(p.kind,p.id)} value={profileKey(p.kind,p.id)}>{p.name} · {p.ref}</SelectItem>)}</SelectContent></Select></div>}
        <div className="mt-5 flex flex-wrap justify-end gap-2.5">
          <button ref={stayRef} type="button" className="ap-btn ap-line" onClick={onClose}>{t("Stay listed")}</button>
          <button type="button" className="ap-btn ap-navy" disabled={busy||moving||!!group&&!replacement||q.enabled&&q.isPending} onClick={()=>void confirm()}>{t("Withdraw")}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
