import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bookmark, BookmarkX, ChevronLeft, ChevronRight, Copy, ExternalLink, FileText, Folder, GitCompare, RotateCcw, Search, X } from 'lucide-react';
import AppShell,{PageHero,StateBadge} from '../components/AppShell';
import Dropdown from '../components/Dropdown';
import PolicyChanges from '../components/PolicyChanges';
import LoadState from '../components/LoadState';
import { useLingering } from '../utils/presence';
import { useApi, notifyArchiveChange } from '../api/useApi';
import { CATEGORY_COLOR, RELIABILITY, SAVE_METHOD_LABEL, SOURCE_TYPES, SOURCE_TYPE_LABEL, VERIFICATION, citeDocument, formatDate, getDocuments, getOverview, getScraps, openUrl, removeScrap, verification } from '../api/sources';

const PER=10;
// 입력이 멈춘 뒤 0.3초 후에 검색 (글자마다 서버를 부르지 않도록)
function useDebounced(value,ms=300){const [v,setV]=useState(value);useEffect(()=>{const t=setTimeout(()=>setV(value),ms);return()=>clearTimeout(t)},[value,ms]);return v}
const typeOptions=[{value:'',label:'전체'},...SOURCE_TYPES.map(([value,label])=>({value,label}))];

export default function SourceArchive(){
 const nav=useNavigate();const [params]=useSearchParams();
 // tab: 'docs'(자동 저장된 문서) | 'scraps'(내가 스크랩한 문장) | 'policies'(정책 변경)
 const [tab,setTab]=useState(()=>params.get('tab')||'docs');
 useEffect(()=>{if(params.get('tab'))setTab(params.get('tab'))},[params]);
 const [query,setQuery]=useState('');const [type,setType]=useState('');const [saveMethod,setSaveMethod]=useState('');const [folderId,setFolderId]=useState('');const [page,setPage]=useState(0);const [checked,setChecked]=useState([]);
 const [toast,setToast]=useState('');
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),2200);return()=>clearTimeout(t)},[toast]);
 const [toastText,toastClosing]=useLingering(toast);
 const keyword=useDebounced(query.trim());
 useEffect(()=>setPage(0),[keyword]);

 const overview=useApi(getOverview,[]);
 const folders=overview.data?.folders||[];
 const folderName=id=>folders.find(f=>f.folderId===id)?.folderName;
 const docs=useApi(()=>getDocuments({keyword,sourceType:type,saveMethod,folderId,page,size:PER}),[keyword,type,saveMethod,folderId,page],{refreshOnChange:false});

 // 사이드바에서 보내는 필터 (누른 걸 한 번 더 누르면 해제)
 useEffect(()=>{const fn=e=>{const d=e.detail;setTab(d.tab||'docs');setPage(0);setChecked([]);
   if(d.all){setQuery('');setType('');setSaveMethod('');setFolderId('')}
   if(d.folderId!==undefined)setFolderId(v=>v===d.folderId?'':d.folderId);
   if(d.type)setType(v=>v===d.type?'':d.type);
   if(d.saveMethod)setSaveMethod(v=>v===d.saveMethod?'':d.saveMethod)};
  window.addEventListener('cast:archive-filter',fn);return()=>window.removeEventListener('cast:archive-filter',fn)},[]);

 const set=fn=>v=>{fn(v);setPage(0);setChecked([])};
 const numFilters=[type,saveMethod,folderId].filter(v=>v!=='').length;
 function reset(){setQuery('');setType('');setSaveMethod('');setFolderId('');setPage(0)}
 function copy(text,msg){(navigator.clipboard?.writeText(text)||Promise.reject()).then(()=>setToast(msg),()=>window.prompt('아래 내용을 복사해 주세요.',text))}
 const items=docs.data?.items||[];
 const picked=items.filter(d=>checked.includes(d.savedSourceId));
 const toggleCheck=id=>setChecked(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const o=overview.data;

 const views=[
  ['docs',FileText,'자동 저장된 문서',o?.totalSavedDocumentCount,'AI가 자동으로 저장한 문서','리서치 중 AI가 근거로 참고한 문서 전체가 쌓여요. 따로 저장하지 않아도 돼요.','문서 단위 · 자동'],
  ['scraps',Bookmark,'내가 스크랩한 문장',o?.scrappedSentenceCount,'내가 직접 스크랩한 문장','리서치 결과에서 ‘스크랩’을 누른 문장만 모여요. 문서 전체가 아니라 문장 하나하나예요.','문장 단위 · 직접'],
  ['policies',GitCompare,'정책 변경',o?.changedPolicyCount,'정책 버전 변경 이력','수집된 정책의 이전 버전과 새 버전이 무엇이 달라졌는지, 내 리서치를 다시 확인해야 하는지 알려 줘요.','버전 비교']];
 const [,Icon,,,title,desc,badge]=views.find(v=>v[0]===tab)||views[0];

 return <AppShell page="archive" filters={{tab,type:tab==='docs'?type:null,saveMethod:tab==='docs'?saveMethod:null,folderId:tab==='docs'?folderId:null,none:tab==='docs'&&!numFilters&&!query}}><main className="workspace-main archive-page design-page">
  <PageHero eyebrow="SOURCE ARCHIVE" title="출처 보관함" desc="리서치에서 모은 근거를 다시 꺼내 보는 곳이에요."
   aside={<div className="hero-stats"><div><span>저장된 문서</span><b className="mono">{o?.totalSavedDocumentCount??'–'}</b></div><div><span>스크랩한 문장</span><b className="mono">{o?.scrappedSentenceCount??'–'}</b></div><div><span>주제 폴더</span><b className="mono">{o?.folderCount??'–'}</b></div></div>}/>
  <div className="archive-tabs" role="tablist" aria-label="보관함 보기">{views.map(([key,TabIcon,label,count])=><button key={key} role="tab" aria-selected={tab===key} className={(tab===key?'active ':'')+'tab-'+key} onClick={()=>setTab(key)}><TabIcon size={16}/> {label} {count!=null&&<span>{count}</span>}</button>)}</div>
  <div className={'kind-intro '+tab}><span className="kind-icon"><Icon size={18}/></span><div><strong>{title}</strong><p>{desc}</p></div><span className="kind-badge">{badge}</span></div>

  {tab==='docs'?<>
  <section className="paper-card folder-panel"><div className="section-title"><h3>주제별 폴더</h3>{o?.unclassifiedDocumentCount>0&&<span className="link-small">미분류 {o.unclassifiedDocumentCount}개</span>}</div>
   {overview.error?<LoadState error={overview.error} onRetry={overview.reload}/>:
   <div className="folder-grid">{folders.map(f=><button key={f.folderId} className={'folder-card '+(folderId===f.folderId?'active':'')} onClick={()=>set(setFolderId)(folderId===f.folderId?'':f.folderId)}><span className={'folder-icon '+(CATEGORY_COLOR[f.category]||'blue')}><Folder size={20}/></span><strong>{f.folderName}</strong><b>{f.documentCount}개 출처</b></button>)}</div>}
  </section>
  <div className="archive-filters"><label className="archive-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} maxLength={100} placeholder="문서 제목, 발행 기관으로 검색하세요"/></label>
   <Dropdown variant="field" label="출처 유형" value={type} onChange={set(setType)} options={typeOptions}/>
   <Dropdown variant="field" label="저장 방식" value={saveMethod} onChange={set(setSaveMethod)} options={[{value:'',label:'전체'},{value:'AUTO',label:'자동 저장',hint:'리서치 중 AI가 저장'},{value:'MANUAL',label:'직접 저장',hint:'내가 직접 저장'}]}/>
   <Dropdown variant="field" label="주제별 폴더" value={folderId} onChange={set(setFolderId)} options={[{value:'',label:'전체'},...folders.map(f=>({value:f.folderId,label:f.folderName,swatch:CATEGORY_COLOR[f.category],hint:f.documentCount+'개 출처'}))]}/>
  </div>
  <section className="paper-card archive-table-card">
   {checked.length>0?<div className="table-toolbar bulk-bar"><div><strong>✔ {checked.length}개 선택됨</strong>
     <button className="soft-mini" onClick={()=>copy(picked.map(d=>citeDocument(d)).join('\n'),`${picked.length}개 인용문을 복사했어요.`)}><Copy size={13}/> 인용 내보내기</button></div>
     <button className="soft-mini" onClick={()=>setChecked([])}><X size={13}/> 선택 해제</button></div>
   :<div className="table-toolbar"><div><span className="soft-mini">적용된 필터 {numFilters}개</span><button className="soft-mini" onClick={reset}><RotateCcw size={12}/> 필터 초기화</button></div><span className="soft-mini">최근 저장순</span></div>}
   <div className="table-scroll"><table className="source-table"><thead><tr><th><input type="checkbox" aria-label="이 페이지 전체 선택" checked={!!items.length&&items.every(d=>checked.includes(d.savedSourceId))} onChange={e=>setChecked(e.target.checked?items.map(d=>d.savedSourceId):[])}/></th><th>제목</th><th>출처 유형</th><th>저장일</th><th>신뢰도</th><th>작업</th></tr></thead><tbody>
    {items.map(d=>{const [trust,tone]=RELIABILITY[d.reliabilityLevel]||['미평가','muted'];return <tr key={d.savedSourceId} className={checked.includes(d.savedSourceId)?'row-checked':''}><td><input type="checkbox" checked={checked.includes(d.savedSourceId)} onChange={()=>toggleCheck(d.savedSourceId)} aria-label={d.documentTitle+' 선택'}/></td>
     <td><button className="source-link" onClick={()=>nav('/archive/'+d.savedSourceId)}><strong>{d.documentTitle}</strong><small>{[d.sourceName,folderName(d.folderId)||'미분류',SAVE_METHOD_LABEL[d.saveMethod]].filter(Boolean).join(' · ')}</small></button></td>
     <td><span className="source-type">{SOURCE_TYPE_LABEL[d.sourceType]||d.sourceType}</span></td><td>{formatDate(d.savedAt)}</td><td><StateBadge tone={tone} label={trust}/></td>
     <td className="action-cell"><button aria-label={d.documentTitle+' 원문 열기'} title="원문 열기 (새 탭)" onClick={()=>openUrl(d.sourceUrl)}><ExternalLink size={18}/></button><button aria-label={d.documentTitle+' 인용 복사'} title="인용 복사" onClick={()=>copy(citeDocument(d),'인용문을 복사했어요.')}><Copy size={17}/></button></td></tr>})}
   </tbody></table>
   <LoadState loading={docs.loading&&!docs.data} error={docs.error} onRetry={docs.reload} empty={docs.data&&!items.length&&(numFilters||keyword?'조건에 맞는 출처가 없습니다. 필터를 변경해 보세요.':'아직 저장된 문서가 없어요. 리서치를 하면 AI가 참고한 문서가 여기에 자동으로 쌓여요.')}/></div>
   <Pager data={docs.data} page={page} setPage={setPage} label={numFilters||keyword?'검색 결과':'전체 출처'}/>
  </section>
  </>:tab==='scraps'?<ScrapBoard folders={folders} onOpenSource={id=>nav('/archive/'+id)} copy={copy} setToast={setToast}/>
  :<PolicyChanges/>}
  {toastText&&<div className={'archive-toast'+(toastClosing?' is-closing':'')} role="status">{toastText}</div>}
 </main></AppShell>;
}

// 서버 페이지 이동 (page는 0부터)
export function Pager({data,page,setPage,label}){
 if(!data)return null;const total=Math.max(1,data.totalPages);
 return <div className="table-footer"><div><button disabled={page===0} onClick={()=>setPage(page-1)}><ChevronLeft size={13}/> 이전</button><span>{page+1} / {total} 페이지</span><button disabled={!data.hasNext} onClick={()=>setPage(page+1)}>다음 <ChevronRight size={13}/></button></div><span>{label} : {data.totalElements}건</span></div>;
}

// 스크랩한 문장: 문서 표와 헷갈리지 않도록 '문장 카드'로 보여 줍니다.
function ScrapBoard({folders,onOpenSource,copy,setToast}){
 const [query,setQuery]=useState('');const [type,setType]=useState('');const [status,setStatus]=useState('');const [folderId,setFolderId]=useState('');const [page,setPage]=useState(0);const [checked,setChecked]=useState([]);const [busy,setBusy]=useState(false);
 const keyword=useDebounced(query.trim());
 useEffect(()=>setPage(0),[keyword]);
 const scraps=useApi(()=>getScraps({keyword,verificationStatus:status,sourceType:type,folderId,page,size:PER}),[keyword,status,type,folderId,page]);
 const items=scraps.data?.items||[];
 const numFilters=[type,status,folderId].filter(v=>v!=='').length;
 const set=fn=>v=>{fn(v);setPage(0);setChecked([])};
 const toggle=id=>setChecked(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 const text=q=>`“${q.evidenceText}” — ${q.documentTitle}${q.sourceName?', '+q.sourceName:''}`;
 function reset(){setQuery('');setType('');setStatus('');setFolderId('');setPage(0)}
 async function unscrap(ids){
  setBusy(true);
  const results=await Promise.allSettled(ids.map(removeScrap));
  const failed=results.filter(r=>r.status==='rejected').length;
  setBusy(false);setChecked([]);
  setToast(failed?`${ids.length-failed}개 해제, ${failed}개는 실패했어요.`:`${ids.length}개 스크랩을 해제했어요.`);
  notifyArchiveChange();
 }
 const picked=items.filter(q=>checked.includes(q.scrapId));
 return <>
  <div className="archive-filters"><label className="archive-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} maxLength={100} placeholder="스크랩한 문장, 출처 문서, 주장을 검색하세요"/></label>
   <Dropdown variant="field" label="검증 결과" value={status} onChange={set(setStatus)} options={[{value:'',label:'전체'},...Object.entries(VERIFICATION).map(([value,[label,tone]])=>({value,label,swatch:{success:'green',warning:'gold',danger:'red',muted:'gray'}[tone]}))]}/>
   <Dropdown variant="field" label="출처 유형" value={type} onChange={set(setType)} options={typeOptions}/>
   <Dropdown variant="field" label="주제별 폴더" value={folderId} onChange={set(setFolderId)} options={[{value:'',label:'전체'},...folders.map(f=>({value:f.folderId,label:f.folderName,swatch:CATEGORY_COLOR[f.category]}))]}/>
  </div>
  {checked.length>0?<div className="table-toolbar bulk-bar scrap-bulk"><div><strong>✔ {checked.length}개 선택됨</strong>
    <button className="soft-mini" onClick={()=>copy(picked.map(text).join('\n'),`${picked.length}개 문장을 복사했어요.`)}><Copy size={13}/> 인용 내보내기</button>
    <button className="soft-mini danger-mini" disabled={busy} onClick={()=>unscrap(checked)}><BookmarkX size={13}/> 스크랩 해제</button></div>
    <button className="soft-mini" onClick={()=>setChecked([])}><X size={13}/> 선택 해제</button></div>
  :<div className="table-toolbar"><div><span className="soft-mini">적용된 필터 {numFilters}개</span><button className="soft-mini" onClick={reset}><RotateCcw size={12}/> 필터 초기화</button></div><span className="soft-mini">최근 스크랩순</span></div>}
  {items.length?<div className="scrap-cards">{items.map(q=>{const on=checked.includes(q.scrapId);const [label,tone]=verification(q.verificationStatus);return <article key={q.scrapId} className={'scrap-tile'+(on?' checked':'')}>
    <div className="scrap-tile-head">
     <input type="checkbox" checked={on} onChange={()=>toggle(q.scrapId)} aria-label="문장 선택"/>
     <span className="kind-chip scraps"><Bookmark size={12} fill="currentColor"/> 내가 스크랩</span>
     <span className="scrap-date">{formatDate(q.scrappedAt)}</span>
    </div>
    <blockquote>“{q.evidenceText}”</blockquote>
    {q.claimContent&&<div className="scrap-claim"><span>이 문장으로 확인한 주장</span><b>{q.claimContent}</b><StateBadge tone={tone} label={label}/></div>}
    <div className="scrap-tile-foot">
     <button className="scrap-source" disabled={!q.savedSourceId} onClick={()=>onOpenSource(q.savedSourceId)} title={q.savedSourceId?'원래 문서 보기':'보관함에 없는 문서예요'}><FileText size={13}/><span>{q.documentTitle}</span>{q.savedSourceId&&<ChevronRight size={13}/>}</button>
     <span className="scrap-actions">
      <button aria-label="문장 복사" title="문장 복사" onClick={()=>copy(text(q),'문장을 복사했어요.')}><Copy size={16}/></button>
      <button aria-label="스크랩 해제" title="스크랩 해제" disabled={busy} onClick={()=>unscrap([q.scrapId])}><BookmarkX size={16}/></button>
     </span>
    </div>
   </article>})}</div>
  :scraps.loading||scraps.error?<div className="paper-card"><LoadState loading={scraps.loading} error={scraps.error} onRetry={scraps.reload}/></div>
  :<div className="paper-card scrap-empty"><Bookmark size={26}/><p>{numFilters||keyword?'조건에 맞는 스크랩이 없습니다. 필터를 변경해 보세요.':'아직 스크랩한 문장이 없어요. 리서치 결과 화면의 근거 원문에서 ‘스크랩’을 누르면 여기에 모여요.'}</p></div>}
  {scraps.data?.totalPages>1&&<Pager data={scraps.data} page={page} setPage={setPage} label={numFilters||keyword?'검색 결과':'전체 스크랩'}/>}
 </>;
}
