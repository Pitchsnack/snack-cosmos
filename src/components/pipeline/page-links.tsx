import {useEffect,useRef} from 'react';
import {Link} from '@tanstack/react-router';
import {usePipelineWorkspace} from '@/hooks/use-pipeline-workspace';
import {useTranslation} from '@/i18n/language';
import {PIPELINE_PAGES,type PipelinePageKey} from '@/lib/pipeline-pages';
import {usePipelinePrefetch} from '@/hooks/use-pipeline-prefetch';
import {useDealClientPrefs} from '@/hooks/use-deal-client-prefs';
import {signedPipelineOpen} from '@/lib/pipeline-pages';
import {dealClients,forClient,resolveClient} from '@/lib/pipeline-clients';

/** The sidebar's labels, badge rules and query cache, presented as page links. */
export function PipelinePageLinks({page}:{page:PipelinePageKey}){
 const {counts,newInv,deals,userId,seller}=usePipelineWorkspace();
 // On All deals the count follows the picked client; the sidebar keeps every client.
 const {prefs}=useDealClientPrefs(userId,seller?'seller':'buyer');
 const active=(deals?.data??[]).filter(signedPipelineOpen);
 const picked=page==='all-deals'?resolveClient(prefs.client,dealClients(active)):'all';
 const prefetch=usePipelinePrefetch();
 const {language}=useTranslation();const th=language==='th';
 const values:Record<PipelinePageKey,number>={overview:0,invitations:newInv,'all-deals':picked==='all'?counts.all:forClient(active,picked).length,watchlist:counts.watch,history:counts.history};
 const root=useRef<HTMLElement>(null);
 useEffect(()=>{
  const nav=root.current;const current=nav?.querySelector<HTMLElement>('[aria-current="page"]');
  if(!nav||!current)return;
  if(current.offsetLeft<nav.scrollLeft)nav.scrollLeft=current.offsetLeft;
  else if(current.offsetLeft+current.offsetWidth>nav.scrollLeft+nav.clientWidth)nav.scrollLeft=current.offsetLeft+current.offsetWidth-nav.clientWidth;
 },[page,language]);
 return <nav ref={root} className="pipeline-page-links" aria-label={th?'หน้าในไปป์ไลน์':'Pipeline pages'}>
  {PIPELINE_PAGES.map(([key,en,thai])=><Link key={key} to={key==='overview'?'/marketplace/pipeline/overview':key==='invitations'?'/marketplace/pipeline/invitations':key==='all-deals'?'/marketplace/pipeline/all-deals':key==='watchlist'?'/marketplace/pipeline/watchlist':'/marketplace/pipeline/history'} preload="intent" onMouseEnter={()=>prefetch(`/marketplace/pipeline/${key}`)} onFocus={()=>prefetch(`/marketplace/pipeline/${key}`)} onTouchStart={()=>prefetch(`/marketplace/pipeline/${key}`)} className="pipeline-page-link" aria-current={key===page?'page':undefined} activeOptions={{exact:true}}><span>{th?thai:en}</span>{key!=='overview'&&(values[key]>0||key==='all-deals')&&<span className={key==='invitations'?'pipeline-count-pill':'pipeline-count-number'}>{values[key]}</span>}</Link>)}
 </nav>;
}