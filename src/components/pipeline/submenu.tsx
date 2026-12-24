import {useRouterState} from '@tanstack/react-router';
import {Handshake} from 'lucide-react';
import {WorkspaceSubmenu} from '@/components/marketplace/workspace-submenu';
import {usePipelineWorkspace} from '@/hooks/use-pipeline-workspace';
import {PIPELINE_PAGES} from '@/lib/pipeline-pages';
import {useTranslation} from '@/i18n/language';
export function PipelineSubmenu({collapsed=false}:{collapsed?:boolean}){
 const {seller,counts,newInv}=usePipelineWorkspace();const {language,t}=useTranslation();const th=language==='th';const path=useRouterState({select:s=>s.location.pathname});const source=useRouterState({select:s=>(s.location.search as {from?:string}).from});const active=path.startsWith('/marketplace/pipeline')||path.startsWith('/my-reports/buyer/');const badge=counts.you+(seller?0:newInv);
 const name=t('Deal Management');const label=[name,counts.you?(th?`รอท่านดำเนินการ ${counts.you}`:`${counts.you} waiting on you`):'',!seller&&newInv?(th?`คำเชิญ NDA ใหม่ ${newInv}`:`${newInv} new NDA invitation${newInv===1?'':'s'}`):''].filter(Boolean).join(' · ');
 const values:Record<string,number>={overview:0,invitations:newInv,'all-deals':counts.all,watchlist:counts.watch};
 return <WorkspaceSubmenu id="pipeline" label={name} tooltip={label} heading={th?'การจัดการดีล':'DEAL MANAGEMENT'} groupLabel={th?'หน้าการจัดการดีล':'Deal Management pages'} icon={Handshake} destination="/marketplace/pipeline/overview" active={active} collapsed={collapsed}
   badge={badge>0?<span className="pipeline-count-pill">{badge}</span>:undefined}
   railBadge={badge>0?<span data-mkt-badge data-rail className="pipeline-parent-count">{badge}</span>:undefined}
   items={PIPELINE_PAGES.filter(([key])=>key!=='history').map(([key,en,thai])=>({to:`/marketplace/pipeline/${key}`,label:th?thai:en,current:path.endsWith('/'+key)||path.startsWith('/my-reports/buyer/')&&key===(source??'all-deals'),suffix:key!=='overview'&&((values[key]??0)>0||key==='all-deals')?<span className={key==='invitations'?'pipeline-count-pill':'pipeline-count-number'}>{values[key]}</span>:undefined}))}/>;
}
