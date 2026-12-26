import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { usePersona } from "@/hooks/use-marketplace";
import { useSessionContext } from "@/hooks/use-session-context";
import { useRefreshControlClients } from "@/hooks/use-control-clients";
import { useTranslation } from "@/i18n/language";
import { prepareControlClient } from "@/lib/control-client-groups.functions";
import { addDraftBusiness } from "@/lib/seller-setup.functions";
import { addInvestorProfile } from "@/lib/buyer-investor.functions";
import { createAdvisorDraft } from "@/lib/advisor-firm.functions";
import { applyAddCheck } from "@/lib/add-company-check.functions";
import { AddCompanyCheck, type AddCheckYes } from "@/components/setup/add-company-check";
import { Button } from "@/components/ui/button";
import type { ClientKind } from "@/lib/control-client-groups";
export function ControlAddProfile({kind,newClient=false,onStarted}:{kind:ClientKind;newClient?:boolean;onStarted?:()=>void}) {
 const {language}=useTranslation();const [open,setOpen]=useState(false),[busy,setBusy]=useState(false);const prepare=useServerFn(prepareControlClient),seller=useServerFn(addDraftBusiness),buyer=useServerFn(addInvestorProfile),advisor=useServerFn(createAdvisorDraft),apply=useServerFn(applyAddCheck);const {data:session}=useSessionContext();const {setPersona}=usePersona();const navigate=useNavigate();const refresh=useRefreshControlClients();
 const label=language==="th"?(kind==="seller"?"+ เพิ่มธุรกิจของฉัน":kind==="buyer"?"+ เพิ่มโปรไฟล์นักลงทุน":"+ เพิ่มโปรไฟล์บริษัทที่ปรึกษา"):(kind==="seller"?"+ Add My Business":kind==="buyer"?"+ Add Investor Profile":"+ Add Firm Profile");
 const start=async()=>{try{await prepare({data:{newClient}});setPersona(kind);setOpen(true);}catch(e){toast.error((e as Error).message);}};
 const onYes=async(y:AddCheckYes)=>{if(busy)return;setBusy(true);try{const {id}=kind==="seller"?await seller({data:{tenantId:session?.activeWorkspace.tenantId??null}}):kind==="buyer"?await buyer():await advisor();await apply({data:{attemptId:y.attemptId,kind,profileId:id,session:y.session,answers:y.answers}});await refresh();setOpen(false);onStarted?.();toast.success(language==="th"?"บันทึกโปรไฟล์ลูกค้าแล้ว":newClient?"Client added: this profile is the client.":"Profile added to the selected client.");await navigate({to:kind==="seller"?"/my-startups":"/marketplace/my-company",search:{open:id} as never});}catch(e){toast.error((e as Error).message);}finally{setBusy(false);}};
 return <><Button onClick={()=>void start()} disabled={busy}>{label}</Button>{open&&<AddCompanyCheck kind={kind} open={open} onClose={()=>setOpen(false)} onYes={onYes}/>}</>;
}
