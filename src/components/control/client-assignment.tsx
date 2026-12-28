import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "@/i18n/language";
import { useRefreshControlClients } from "@/hooks/use-control-clients";
import { assignControlClient } from "@/lib/control-client-groups.functions";
import { ClientAssignmentFlow, type FlowProps } from "./client-assignment-flow";
export function ClientAssignmentDialog(props: FlowProps) {
  const { language } = useTranslation();
  const save = useServerFn(assignControlClient),
    refresh = useRefreshControlClients();
  const mutation = useMutation({ mutationFn: save });
  return (
    <ClientAssignmentFlow
      {...props}
      language={language}
      save={mutation.mutateAsync}
      refresh={refresh}
    />
  );
}
