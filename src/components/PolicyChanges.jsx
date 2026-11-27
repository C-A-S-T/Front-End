import { useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Check, ChevronDown, ExternalLink, HelpCircle, Search, X } from 'lucide-react';
import LoadState from './LoadState';
import PolicyComparison from './PolicyComparison';
import { COMPARISON_POLICIES } from '../api/policies';
import { useApi } from '../api/useApi';
import { CATEGORY_LABEL, RELIABILITY, SOURCE_TYPE_LABEL, formatDate, getPolicyChange, getPolicyChanges, openUrl } from '../api/sources';

// 보관함 '정책 변경' 탭
// 목록: GET /sources/policy-changes  (정책명 검색 · 재확인 필요 거르기 · 더 보기)
// 카드를 펼치면 상세: GET /sources/policy-changes/{id}  (이전 문서 ↔ 새 문서 정보, 내 리서치 영향)
// 맨 위: AI 항목별 비교 GET /policy-comparisons/{policyKey} (PolicyComparison.jsx)
const PER=20;
export default function PolicyChanges(){
 const [query,setQuery]=useState('');const [keyword,setKeyword]=useState('');
 // filter: '' 전체 | 'true' 다시 확인 필요 | 'false' 영향 없음
 const [filter,setFilter]=useState('');const [page,setPage]=useState(0);const [items,setItems]=useState([]);
 const [open,setOpen]=useState([]);
 useEffect(()=>{const t=setTimeout(()=>setKeyword(query.trim()),300);return()=>clearTimeout(t)},[query]);
 useEffect(()=>{setPage(0);setItems([])},[keyword,filter]);
 const list=useApi(()=>getPolicyChanges({keyword,requiresRecheck:filter,page,size:PER}),[keyword,filter,page],{refreshOnChange:false});
 // 페이지를 넘기면 아래에 이어 붙임
 useEffect(()=>{if(list.data)setItems(old=>page===0?list.data.items:[...old,...list.data.items.filter(n=>!old.some(o=>o.policyChangeId===n.policyChangeId))])},[list.data]); // eslint-disable-line react-hooks/exhaustive-deps
 const toggle=id=>setOpen(o=>o.includes(id)?o.filter(x=>x!==id):[...o,id]);
 const total=list.data?.totalElements;

 return <div className="policy-board">
  <div className="pc-overview">
   <p>{total==null?'정책 변경 이력을 불러오고 있어요.':<><b>{total}건</b>의 정책 변경이 확인됐어요.</>}</p>
   <div className="pc-tools">
    <label className="archive-search pc-search"><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} maxLength={100} placeholder="정책 이름으로 찾기" aria-label="정책 이름 검색"/>{query&&<button type="button" aria-label="검색어 지우기" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
    <div className="segmented" role="radiogroup" aria-label="정책 거르기">
     {[['','전체'],['true','다시 확인 필요'],['false','영향 없음']].map(([v,l])=><button key={v} role="radio" aria-checked={filter===v} className={filter===v?'active':''} onClick={()=>setFilter(v)}>{l}</button>)}
    </div>
   </div>
  </div>

  {COMPARISON_POLICIES.map(p=><PolicyComparison key={p.key} policyKey={p.key} title={p.title}/>)}

  {items.map(p=><PolicyCard key={p.policyChangeId} item={p} open={open.includes(p.policyChangeId)} onToggle={()=>toggle(p.policyChangeId)}/>)}

  {list.error?<section className="paper-card"><LoadState error={list.error} onRetry={list.reload}/></section>
  :list.loading?<section className="paper-card"><LoadState loading/></section>
  :!items.length&&<section className="paper-card policy-empty"><Search size={26}/><p>{keyword||filter?'조건에 맞는 정책 변경이 없어요.':'아직 확인된 정책 변경이 없어요. 수집된 정책의 새 버전이 확인되면 여기에 보여요.'}</p>{(keyword||filter)&&<button className="outline-small" onClick={()=>{setQuery('');setFilter('')}}>전체 보기</button>}</section>}
  {list.data?.hasNext&&!list.loading&&<button className="outline-small pc-more" onClick={()=>setPage(page+1)}>더 보기</button>}
 </div>;
}

// 재확인 판정: true 다시 확인 필요 · false 영향 없음 · null 아직 평가 전
function Flag({value}){
 if(value===true)return <span className="pc-flag warn">다시 확인 필요</span>;
 if(value===false)return <span className="pc-flag ok">영향 없음</span>;
 return <span className="pc-flag">영향 평가 전</span>;
}

function PolicyCard({item,open,onToggle}){
 return <section className={'paper-card policy-compare'+(open?'':' closed')}>
  <header className="pc-head">
   <button className="pc-toggle-head" aria-expanded={open} onClick={onToggle}>
    <ChevronDown size={18} className="pc-caret" aria-hidden="true"/>
    <span><h3>{item.policyTitle}</h3><p>{[CATEGORY_LABEL[item.category],`${item.previousDocumentVersion||'이전 버전'} → ${item.currentDocumentVersion||'새 버전'}`,formatDate(item.confirmedAt)+' 확인'].filter(Boolean).join(' · ')}</p></span>
   </button>
   <Flag value={item.requiresRecheck}/>
  </header>
  <div className={'pc-body'+(open?' open':'')} inert={open?undefined:''}><div className="pc-body-inner">
   {open?<PolicyDetail id={item.policyChangeId} item={item}/>:<p className="pc-summary">{item.changeSummary}</p>}
  </div></div>
 </section>;
}

function PolicyDetail({id,item}){
 const {data,error,loading,reload}=useApi(()=>getPolicyChange(id),[id],{refreshOnChange:false});
 if(error||loading)return <LoadState loading={loading} error={error} onRetry={reload}/>;
 const prev=data.previousDocument||{};const cur=data.currentDocument||{};
 const rows=[
  ['버전',prev.documentVersion,cur.documentVersion],
  ['발행일',formatDate(prev.publishedAt),formatDate(cur.publishedAt)],
  ['시행 기간',period(prev),period(cur)],
  ['발행 기관',prev.sourceName,cur.sourceName],
  ['출처 유형',SOURCE_TYPE_LABEL[prev.sourceType],SOURCE_TYPE_LABEL[cur.sourceType]],
  ['신뢰도',RELIABILITY[prev.reliabilityLevel]?.[0],RELIABILITY[cur.reliabilityLevel]?.[0]],
 ].map(([label,a,b])=>({label,a:a||'–',b:b||'–'}));
 const recheck=data.requiresRecheck??item.requiresRecheck;
 return <>
  {/* 결론 먼저: 내 리서치에 영향이 있는지 */}
  <div className={'pc-impact'+(recheck===true?' warn':recheck===false?' ok':'')}>
   <h4>{recheck===true?<AlertTriangle size={16}/>:recheck===false?<Check size={16}/>:<HelpCircle size={16}/>} 내 리서치에 미치는 영향</h4>
   <p>{data.impactSummary||(recheck==null?'아직 내 리서치에 대한 영향 평가가 없어요.':recheck?'이 변경으로 예전에 확인한 주장을 다시 봐야 해요.':'예전에 확인한 주장은 그대로 유효해요.')}</p>
   {data.evaluatedAt&&<small>{formatDate(data.evaluatedAt)} 평가</small>}
  </div>
  <div className="pc-impact"><h4>무엇이 바뀌었나요</h4><p>{data.changeSummary}</p></div>

  <div className="diff-table" role="table" aria-label="이전 문서와 새 문서">
   <div className="diff-row head" role="row"><span role="columnheader">항목</span><span role="columnheader">이전 문서</span><span aria-hidden="true"/><span role="columnheader">새 문서</span></div>
   {rows.map(r=>r.a===r.b
    ?<div key={r.label} className="diff-row same" role="row"><span className="diff-label" role="cell">{r.label}</span><span className="diff-same" role="cell">{r.a} <small>변경 없음</small></span></div>
    :<div key={r.label} className="diff-row" role="row"><span className="diff-label" role="cell">{r.label}</span><span className="diff-before" role="cell">{r.a}</span><ArrowRight size={16} className="diff-arrow" aria-hidden="true"/><span className="diff-after" role="cell">{r.b}</span></div>)}
  </div>

  <footer className="pc-foot">
   <button className="outline-small" onClick={()=>openUrl(prev.sourceUrl)} title={prev.documentTitle}><ExternalLink size={15}/> 이전 문서 원문</button>
   <button className="outline-small" onClick={()=>openUrl(cur.sourceUrl)} title={cur.documentTitle}><ExternalLink size={15}/> 새 문서 원문</button>
  </footer>
 </>;
}

function period(d){
 if(!d.effectiveFrom&&!d.effectiveTo)return '';
 return `${formatDate(d.effectiveFrom)||'?'} ~ ${formatDate(d.effectiveTo)||''}`;
}
