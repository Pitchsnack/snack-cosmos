import {useQuery,useQueryClient} from '@tanstack/react-query';
import {usePersona} from './use-marketplace';
import {pipelineCounts,pipelineOpen} from '@/lib/pipeline-pages';
import {pipelineQueryOptions} from '@/lib/pipeline-queries';
import {useServerFn} from '@tanstack/react-start';
import {eligibilityRows} from '@/lib/eligibility-review.functions';
import {mergeEligibility} from '@/lib/eligibility-rows';
import {ndaBucket} from '@/lib/nda-invitation-state';
export function usePipelineWorkspace({ overview = false }: { overview?: boolean } = {}) {
 const {persona,userId}=usePersona();const seller=persona==='seller';const enabled=persona!=='advisor';const qc=useQueryClient();
 const queries=pipelineQueryOptions(seller?'seller':'buyer');
  const focus = overview ? { refetchOnWindowFocus: false } : {};
  const deals = useQuery({ ...queries.deals, ...focus, enabled });
  const stars = useQuery({ ...queries.stars, ...focus, enabled });
  const invites = useQuery({ ...queries.invites, ...focus, enabled });
 const approved=(deals.data??[]).filter(p=>pipelineOpen(p)&&!!p.ndaApprovedAt&&(!p.ndaExpiresAt||Date.parse(p.ndaExpiresAt)>Date.now()));
  const reports = useQuery({ ...queries.reports, ...focus, enabled });
 const counts=pipelineCounts(deals.data??[],stars.data??[],seller);
 // Eligibility review by PitchSnack: the server returns only what this viewer may see (open reviews to Control alone).
  const eligFn = useServerFn(eligibilityRows);
  const eligibility = useQuery({
    queryKey: ["invitations", "eligibility", seller ? "seller" : "buyer"],
    queryFn: () => eligFn({ data: { as: seller ? "seller" : "buyer" } }),
    enabled,
    retry: false,
    staleTime: 15_000,
    refetchOnWindowFocus: !overview,
  });
 const ndaRows=mergeEligibility(invites.data??[],eligibility.data,seller);
 const newInv=ndaRows.filter(r=>ndaBucket(r,seller)==='you').length;
 const fresh=Object.values(reports.data??{}).filter(h=>h.waitingCount>0).length;
 const refresh=()=>Promise.all([qc.invalidateQueries({queryKey:['pipeline']}),qc.invalidateQueries({queryKey:['invitations']}),qc.invalidateQueries({queryKey:['reports-hub']}),qc.invalidateQueries({queryKey:['favourites']}),qc.invalidateQueries({queryKey:['seller-favourites']}),qc.invalidateQueries({queryKey:['saved-listings']})]);
 return {seller,persona,userId,deals,stars,invites,reports,approved,counts,newInv,fresh,refresh,ndaRows,eligibilityControl:!!eligibility.data?.control&&seller};
}
