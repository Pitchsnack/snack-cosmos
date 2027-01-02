import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { getPublicationData, retryPublicationReports } from "@/lib/company-publication.functions";
import { extractDbd } from "@/lib/dbd-store.functions";
import { activeDbdJob } from "@/lib/dbd-job";
import { publishDataState } from "@/lib/company-data-publishing";
import { useDbdJobs } from "./use-dbd-jobs";
import { CompanyDataNotice } from "./company-data-notice";

export function usePublicationData(
  kind: "startup" | "investor" | "firm",
  id: string | null,
  onFinished?: () => void,
) {
  const qc = useQueryClient();
  const get = useServerFn(getPublicationData),
    fetchData = useServerFn(extractDbd),
    retry = useServerFn(retryPublicationReports);
  const [justExtracted, setJustExtracted] = useState(false);
  const q = useQuery({
    queryKey: ["publication-data", kind, id],
    queryFn: () => get({ data: { kind, id: id ?? "" } }),
    enabled: !!id,
    refetchInterval: (query) => (query.state.data?.running ? 2500 : false),
  });
  const jobs = useDbdJobs([q.data?.reg]);
  const job = q.data?.reg ? jobs.latest.get(q.data.reg) : undefined;
  const extract = useMutation({
    mutationFn: async () => {
      if (q.data?.stored) return retry({ data: { kind, id: id ?? "" } });
      const result = await fetchData({
        data: {
          reg: q.data?.reg ?? "",
          refresh: false,
          replaceManual: false,
          sourceScreen: "approvals",
        },
      });
      if (!result.ok) throw new Error(result.error);
      return result;
    },
    onSuccess: async () => {
      await jobs.refreshJobs();
      await q.refetch();
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["publication-data"] });
    },
  });
  const running = extract.isPending || activeDbdJob(job) || !!q.data?.running;
  const refetchPublication = q.refetch;
  const lastRunning = useRef(false),
    checking = useRef(false),
    mounted = useRef(true);
  const finished = useRef(onFinished);
  finished.current = onFinished;
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (running) {
      lastRunning.current = true;
      return;
    }
    if (!lastRunning.current || q.isFetching || checking.current) return;
    checking.current = true;
    void refetchPublication()
      .then(async (latest) => {
        if (!mounted.current || latest.data?.running || latest.error) return;
        lastRunning.current = false;
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["one-step-approvals"] }),
          qc.invalidateQueries({ queryKey: ["approvals"] }),
          qc.invalidateQueries({ queryKey: ["no-company-data"] }),
        ]);
        if (!mounted.current) return;
        setJustExtracted(!!latest.data?.stored && !latest.data.error);
        finished.current?.();
      })
      .finally(() => {
        checking.current = false;
      });
  }, [running, q.isFetching, q.data, qc, refetchPublication]);
  const error =
    q.error?.message ??
    extract.error?.message ??
    q.data?.error ??
    (!activeDbdJob(job) && job && ["failed", "incomplete"].includes(job.status)
      ? job.error_message
      : null);
  return {
    state: publishDataState({
      reg: q.data?.reg,
      individual: q.data?.individual,
      stored: !!q.data?.stored,
      running,
      error,
      justExtracted,
    }),
    error: error ?? "",
    unavailable: q.data?.unavailable ?? [],
    loading: q.isPending || !!q.error,
    canExtract: !!q.data?.canExtract,
    extract: () => extract.mutate(),
    advisor: kind === "firm",
    retryCheck: () => {
      void q.refetch();
    },
  };
}
export type PublicationController = Omit<ReturnType<typeof usePublicationData>, "retryCheck"> & {
  retryCheck?: () => void;
};
export function PublicationNotice({ control }: { control: PublicationController }) {
  if (control.loading)
    return control.error ? (
      <div role="alert">
        <p>{control.error}</p>
        <Button variant="outline" onClick={control.retryCheck}>
          Try again
        </Button>
      </div>
    ) : (
      <p role="status">Checking company data…</p>
    );
  return (
    <CompanyDataNotice
      state={control.state}
      advisor={control.advisor}
      reason={control.error}
      unavailable={control.unavailable}
    />
  );
}
export function PublicationActions({
  control,
  pending,
  onClose,
  onPublish,
  publishLabel = "Verify and publish",
}: {
  control: PublicationController;
  pending: boolean;
  onClose: () => void;
  onPublish: (withoutData: boolean) => void;
  publishLabel?: string;
}) {
  const missing = ["missing", "failed"].includes(control.state);
  return (
    <div className="os-actions">
      <Button variant="outline" onClick={onClose}>
        {control.state === "extracting" ? "Close" : "Cancel"}
      </Button>
      {missing ? (
        <>
          <Button
            variant="outline"
            disabled={pending || control.loading}
            onClick={() => onPublish(true)}
          >
            Publish without data
          </Button>
          {control.canExtract && (
            <Button disabled={pending || control.loading} onClick={control.extract}>
              {control.state === "failed" ? "Try again" : "Extract data"}
            </Button>
          )}
        </>
      ) : (
        <Button
          className="os-approve"
          disabled={pending || control.loading || control.state === "extracting"}
          onClick={() => onPublish(false)}
        >
          {publishLabel}
        </Button>
      )}
    </div>
  );
}
