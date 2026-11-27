import { useState } from 'react';
import { AlertTriangle, ArrowRight, ChevronDown, FileText, Loader2, RotateCcw, Sparkles } from 'lucide-react';
import { StateBadge } from './AppShell';
import { useApi } from '../api/useApi';
import { changeType, comparisonErrorMessage, formatValue, getPolicyComparison, reviewLabel } from '../api/policies';

// 보관함 '정책 변경' 탭 맨 위의 'AI 항목별 비교' 카드
// GET /api/v1/policy-comparisons/{policyKey}
// AI 서버에 그때그때 물어보는 API라 느리거나 실패할 수 있어서, 카드를 펼칠 때만 불러옵니다.
// 결과는 AI 초안(REVIEW_REQUIRED)이라 확정 정보가 아니라는 점을 항상 보여 줍니다.
export default function PolicyComparison({policyKey,title}){
 const [open,setOpen]=useState(false);
 return <section className={'paper-card policy-compare cmp-card'+(open?'':' closed')}>
  <header className="pc-head">
   <button className="pc-toggle-head" aria-expanded={open} onClick={()=>setOpen(o=>!o)}>
    <ChevronDown size={18} className="pc-caret" aria-hidden="true"/>
    <span><h3><Sparkles size={15} className="cmp-spark" aria-hidden="true"/> {title} · 항목별 비교</h3><p>AI가 이전 공고와 새 공고를 항목별로 비교하고 PDF 원문 근거를 붙였어요.</p></span>
   </button>
   <span className="pc-flag warn">AI 초안</span>
  </header>
  <div className={'pc-body'+(open?' open':'')} inert={open?undefined:''}><div className="pc-body-inner">
   {open&&<ComparisonBody policyKey={policyKey}/>}
  </div></div>
 </section>;
}

function ComparisonBody({policyKey}){
 const {data,error,loading,reload}=useApi(()=>getPolicyComparison(policyKey),[policyKey],{refreshOnChange:false});
 const [onlyChanged,setOnlyChanged]=useState(true);
 if(loading)return <div className="load-state" role="status"><Loader2 size={18} className="spin"/><p>AI 비교 결과를 불러오는 중… 길게는 1분 정도 걸릴 수 있어요.</p></div>;
 if(error)return <div className="load-state error" role="alert"><AlertTriangle size={18}/><p>{comparisonErrorMessage(error)}</p>{error.status!==404&&<button className="soft-mini" onClick={reload}><RotateCcw size={12}/> 다시 시도</button>}</div>;

 const items=data?.items||[];
 const isSame=it=>changeType(it.proposedChangeType)[0]==='변경 없음'||JSON.stringify(it.previousValue)===JSON.stringify(it.currentValue);
 const changed=items.filter(it=>!isSame(it));
 const shown=onlyChanged?changed:items;
 return <>
  {/* 확정 정보가 아님을 맨 먼저 알림 */}
  <div className="pc-impact warn cmp-warning">
   <h4><AlertTriangle size={16}/> {reviewLabel(data.reviewStatus)} · 확정된 정책 안내가 아니에요</h4>
   <p>{data.warning||'AI가 만든 비교 초안이에요. 신청 전에는 반드시 원문 공고를 확인해 주세요.'}</p>
   <small>{[data.humanApproved?'담당자 확인 완료':'담당자 확인 전',data.sourceProvenanceVerified?'원문 출처 확인됨':'원문 출처 확인 전'].join(' · ')}</small>
  </div>

  <div className="cmp-toolbar">
   <p>전체 <b className="mono">{data.totalItems??items.length}</b>개 항목 중 <b className="mono">{changed.length}</b>개가 달라졌어요.</p>
   <div className="segmented" role="radiogroup" aria-label="비교 항목 거르기">
    {[[true,'바뀐 항목만'],[false,'전체 항목']].map(([v,l])=><button key={l} role="radio" aria-checked={onlyChanged===v} className={onlyChanged===v?'active':''} onClick={()=>setOnlyChanged(v)}>{l}</button>)}
   </div>
  </div>

  {shown.length?<ol className="cmp-list">{shown.map((it,i)=><ComparisonRow key={it.comparisonId||i} item={it} same={isSame(it)}/>)}</ol>
  :<p className="tab-empty"><FileText size={14}/> {items.length?'달라진 항목이 없어요.':'비교 항목이 없어요.'}</p>}
 </>;
}

function ComparisonRow({item,same}){
 const [label,tone]=same?['변경 없음','muted']:changeType(item.proposedChangeType);
 const before=formatValue(item.previousValue);const after=formatValue(item.currentValue);
 const [showEv,setShowEv]=useState(false);
 const evCount=(item.previousEvidence?.length||0)+(item.currentEvidence?.length||0);
 return <li className={'cmp-item v-'+tone}>
  <div className="cmp-item-head"><b>{item.label||item.comparisonId}</b><StateBadge label={label} tone={tone}/></div>
  {same?<p className="cmp-same">{after||before||'–'}</p>
  :<div className="cmp-values">
   <div className="cmp-before"><span className="ev-label">이전</span><p>{before||'없음'}</p></div>
   <ArrowRight size={16} className="cmp-arrow" aria-hidden="true"/>
   <div className="cmp-after"><span className="ev-label">변경 후</span><p>{after||'없음'}</p></div>
  </div>}
  {evCount>0&&<>
   <button className="inline-link cmp-ev-toggle" aria-expanded={showEv} onClick={()=>setShowEv(s=>!s)}>{showEv?'근거 원문 접기':`근거 원문 ${evCount}개 보기`}</button>
   {showEv&&<div className="cmp-evidence">
    <EvidenceList title="이전 공고" list={item.previousEvidence}/>
    <EvidenceList title="새 공고" list={item.currentEvidence}/>
   </div>}
  </>}
 </li>;
}

function EvidenceList({title,list}){
 if(!list?.length)return null;
 return <div><span className="ev-label">{title}</span>
  {list.map((e,i)=><blockquote key={i} className="ev-quote cmp-quote">“{e.quote}”<cite>{[e.source||e.documentId,e.page&&`${e.page}쪽`].filter(Boolean).join(' · ')}</cite></blockquote>)}
 </div>;
}
