import { useState, useRef } from "react";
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
import { AddInvestorProfileButton } from "@/components/my-business/profile-toolbar";
import type { ClientKind } from "@/lib/control-client-groups";
export function ControlAddProfile({
  kind,
  newClient = false,
  onStarted,
}: {
  kind: ClientKind;
  newClient?: boolean;
  onStarted?: () => void;
}) {
  const createdId = useRef<string | undefined>(undefined);
  const token = useRef<string | undefined>(undefined);
  const openedKind = useRef(kind);
  const { language } = useTranslation();
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const prepare = useServerFn(prepareControlClient),
    seller = useServerFn(addDraftBusiness),
    buyer = useServerFn(addInvestorProfile),
    advisor = useServerFn(createAdvisorDraft),
    apply = useServerFn(applyAddCheck);
  const { data: session } = useSessionContext();
  const { setPersona } = usePersona();
  const navigate = useNavigate();
  const refresh = useRefreshControlClients();
  const label =
    language === "th"
      ? kind === "seller"
        ? "+ เพิ่มธุรกิจของฉัน"
        : kind === "buyer"
          ? "+ เพิ่มโปรไฟล์นักลงทุน"
          : "+ เพิ่มโปรไฟล์บริษัทที่ปรึกษา"
      : kind === "seller"
        ? "+ Add My Business"
        : kind === "buyer"
          ? "+ Add Investor Profile"
          : "+ Add Firm Profile";
  const start = async () => {
    try {
      const result = await prepare({ data: { newClient, kind } });
      createdId.current = undefined;
      token.current = result.token;
      openedKind.current = kind;
      setPersona(kind);
      setOpen(true);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };
  const onYes = async (y: AddCheckYes) => {
    if (busy) return;
    setBusy(true);
    try {
      const active = openedKind.current;
      const { id } = createdId.current
        ? { id: createdId.current }
        : active === "seller"
          ? await seller({
              data: {
                tenantId: session?.activeWorkspace.tenantId ?? null,
                originToken: token.current,
              },
            })
          : active === "buyer"
            ? await buyer({ data: { originToken: token.current } })
            : await advisor({ data: { originToken: token.current } });
      createdId.current = id;
      const result = await apply({
        data: {
          attemptId: y.attemptId,
          kind: active,
          profileId: id,
          session: y.session,
          answers: y.answers,
        },
      });
      await refresh();
      setOpen(false);
      onStarted?.();
      const resultClient = "client" in result ? result.client : null;
      const word =
        active === "seller"
          ? "business"
          : active === "buyer"
            ? "investor profile"
            : "advisor profile";
      toast.success(
        language === "th"
          ? resultClient?.newClient
            ? `เพิ่มลูกค้า ${resultClient.clientName ?? resultClient.profileName} แล้ว: โปรไฟล์นี้เป็นโปรไฟล์หลักของลูกค้า`
            : resultClient?.clientName
              ? `เพิ่ม ${resultClient.profileName} ให้ ${resultClient.clientName} แล้ว`
              : "เพิ่มในกลุ่มยังไม่มีลูกค้าแล้ว ใช้กำหนดลูกค้าเพื่อจัดกลุ่ม"
          : resultClient?.newClient
            ? `Client ${resultClient.clientName ?? resultClient.profileName} added: this ${word} is the client.`
            : resultClient?.clientName
              ? `${resultClient.profileName} added to ${resultClient.clientName}.`
              : "Added under No client yet. Use Assign to client to group it.",
      );
      await navigate({
        to: active === "seller" ? "/my-startups" : "/marketplace/my-company",
        search: { open: id } as never,
      });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      {kind === "buyer" ? (
        <AddInvestorProfileButton onClick={() => void start()} busy={busy} />
      ) : (
        <Button
          className="bg-accent text-accent-foreground hover:bg-accent/90"
          onClick={() => void start()}
          disabled={busy}
        >
          {label}
        </Button>
      )}
      {open && (
        <AddCompanyCheck
          kind={openedKind.current}
          open={open}
          onClose={() => {
            if (!busy) setOpen(false);
          }}
          onYes={onYes}
        />
      )}
    </>
  );
}
