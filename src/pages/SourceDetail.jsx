import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, ArrowRight, Bookmark, Check, Copy, ExternalLink, FileText, Info } from 'lucide-react';
import AppShell,{SectionTitle,StateBadge} from '../components/AppShell';
import ScrapCard from '../components/ScrapCard';
import LoadState from '../components/LoadState';
import { useLingering } from '../utils/presence';
import { useApi, notifyArchiveChange } from '../api/useApi';
import { RELATION_LABEL, RELIABILITY, SAVE_METHOD_LABEL, SOURCE_TYPE_LABEL, addScrap, citeDocument, formatDate, getDocument, getOverview, openUrl, removeScrap, updateMemo, verification } from '../api/sources';

// 보관함 출처 상세 (GET /sources/documents/{savedSourceId})
// 맨 위에서 세 가지를 바로 답합니다: 1) 믿을 만한가요  2) 어디에 썼나요  3) 내가 남긴 것
export default function SourceDetail(){
 const {id}=useParams();const nav=useNavigate();
 // 메모 저장 때마다 다시 불러오지 않도록 자동 새로고침은 끄고, 스크랩을 바꾼 뒤에만 직접 새로고침
 const doc=useApi(()=>getDocument(id),[id],{refreshOnChange:false});
 const overview=useApi(getOverview,[],{refreshOnChange:false});
 const [toast,setToast]=useState('');const [busy,setBusy]=useState(null);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),2200);return()=>clearTimeout(t)},[toast]);
 const [toastText,toastClosing]=useLingering(toast);
 const d=doc.data;
 const noteKey='doc-'+id;

 if(!d)return <AppShell page="archive" crumb="출처 상세"><main className="workspace-main policy-page detail-page">
  <button className="link-small back-link" onClick={()=>nav('/archive')}><ArrowLeft size={14}/> 출처 보관함으로</button>
  <section className="paper-card"><LoadState loading={doc.loading} error={doc.error?.status===404?{message:'보관함에 없는 문서예요.'}:doc.error} onRetry={doc.error?.status===404?null:doc.reload}/></section>
 </main></AppShell>;

 function copy(text,msg){(navigator.clipboard?.writeText(text)||Promise.reject()).then(()=>setToast(msg),()=>window.prompt('아래 내용을 복사해 주세요.',text))}
 // 근거 문장 스크랩 켜기/끄기
 async function toggleScrap(ev){
  setBusy(ev.evidenceId);
  try{
   if(ev.isScrapped&&ev.scrapId){await removeScrap(ev.scrapId);setToast('스크랩을 해제했어요.')}
   else{await addScrap(ev.evidenceId);setToast('문장을 스크랩했어요.')}
   notifyArchiveChange();doc.reload();
  }catch(err){setToast(err.message)}
  finally{setBusy(null)}
 }
 async function unscrap(scrapId){
  try{await removeScrap(scrapId);setToast('스크랩을 해제했어요.');notifyArchiveChange();doc.reload()}catch(err){setToast(err.message)}
 }

 const [trust,trustTone]=RELIABILITY[d.reliabilityLevel]||['미평가','muted'];
 const folder=overview.data?.folders?.find(f=>f.folderId===d.folderId)?.folderName||'미분류';
 const evidences=d.verificationEvidences||[];const researches=d.relatedResearches||[];const scraps=d.scrappedSentences||[];
 // 판정별 개수
 const verdicts=Object.entries(evidences.reduce((acc,e)=>{const [label,tone]=verification(e.verificationStatus);acc[label]=acc[label]||{tone,n:0};acc[label].n++;return acc},{}));
 const effective=[d.effectiveFrom&&formatDate(d.effectiveFrom),d.effectiveTo&&formatDate(d.effectiveTo)];
 const fresh=d.reliabilityLevel==='HIGH'
  ?{tone:'ok',icon:<Check size={18}/>,title:'믿고 써도 좋아요',desc:'신뢰도가 높은 출처예요.'}
  :d.reliabilityLevel==='LOW'
  ?{tone:'warn',icon:<AlertTriangle size={18}/>,title:'주의해서 써 주세요',desc:'신뢰도가 낮은 자료예요. 공식 자료로 꼭 다시 확인해 주세요.'}
  :{tone:'caution',icon:<Info size={18}/>,title:'확인하며 써 주세요',desc:d.reliabilityLevel?'신뢰도가 보통인 자료예요. 공식 자료로 한 번 더 확인하면 좋아요.':'아직 신뢰도 평가가 없는 자료예요.'};

 return <AppShell page="archive" crumb={d.documentTitle}><main className="workspace-main policy-page detail-page">
  <button className="link-small back-link" onClick={()=>nav('/archive')}><ArrowLeft size={14}/> 출처 보관함으로</button>

  <header className="paper-card detail-hero">
   <div className="detail-hero-main">
    <div className="detail-kind">
     <span className="kind-chip docs"><FileText size={12}/> {SAVE_METHOD_LABEL[d.saveMethod]||'저장된'} 문서</span>
     <span className="source-type">{SOURCE_TYPE_LABEL[d.sourceType]||d.sourceType}</span>
     {d.documentVersion&&<span className="version-chip current">{d.documentVersion}</span>}
    </div>
    <h1>{d.documentTitle}</h1>
    <p className="detail-sub">{[d.sourceName,d.publishedAt&&`${formatDate(d.publishedAt)} 발행`,(effective[0]||effective[1])&&`${effective[0]||'?'} ~ ${effective[1]||''} 시행`].filter(Boolean).join(' · ')}</p>
   </div>
   <div className="detail-actions">
    <button className="outline-small" onClick={()=>openUrl(d.sourceUrl)}><ExternalLink size={15}/> 원문 열기</button>
    <button className="outline-small" onClick={()=>copy(citeDocument(d),'출처 표기를 복사했어요.')}><Copy size={15}/> 인용 복사</button>
   </div>
  </header>

  <section className="glance-grid" aria-label="한눈에 보기">
   <div className={'glance-tile '+fresh.tone}>
    <span className="glance-q">믿을 만한 자료인가요?</span>
    <strong>{fresh.icon}{fresh.title}</strong>
    <p>{fresh.desc}</p>
   </div>
   <div className="glance-tile">
    <span className="glance-q">어디에 썼나요?</span>
    <strong>{researches[0]?.researchTitle||'연결된 리서치 없음'}{d.relatedResearchTotalCount>1&&` 외 ${d.relatedResearchTotalCount-1}건`}</strong>
    <p>{d.verificationEvidenceTotalCount?`주장 ${d.verificationEvidenceTotalCount}개의 근거로 썼어요.`:'아직 이 문서를 근거로 쓴 주장이 없어요.'}</p>
    {verdicts.length>0&&<div className="glance-verdicts">{verdicts.map(([label,{tone,n}])=><span key={label} className={'v-'+tone}><i/>{label} <b>{n}</b></span>)}</div>}
   </div>
   <div className="glance-tile">
    <span className="glance-q">내가 남긴 것</span>
    <strong>스크랩 {d.scrappedSentenceTotalCount??scraps.length}개 · 메모 {d.memo?'있음':'없음'}</strong>
    <p>{formatDate(d.savedAt)}에 {SAVE_METHOD_LABEL[d.saveMethod]||'저장'}됐어요. ‘{folder}’ 폴더에 있어요.</p>
   </div>
  </section>

  <div className="detail-grid">
   <div className="detail-col">
    <section className="paper-card"><SectionTitle suffix={evidences.length?`${d.verificationEvidenceTotalCount}개`:null}>이 문서로 확인한 주장</SectionTitle>
     {evidences.length?<ol className="claim-lines">
      {evidences.map((e,i)=>{const [label,tone]=verification(e.verificationStatus);return <li key={e.evidenceId} className="claim-line">
       <span className="claim-num">{String(i+1).padStart(2,'0')}</span>
       <div><b>{e.claimContent}</b>
        <p>“{e.evidenceText}”</p>
        <small className="ev-loc">{[RELATION_LABEL[e.evidenceRelation],e.sectionTitle,e.pageStart&&(e.pageEnd&&e.pageEnd!==e.pageStart?`${e.pageStart}~${e.pageEnd}쪽`:`${e.pageStart}쪽`)].filter(Boolean).join(' · ')}</small></div>
       <span className="claim-badges"><StateBadge label={label} tone={tone}/>
        <button className={'soft-mini'+(e.isScrapped?' selected-mini':'')} disabled={busy===e.evidenceId} onClick={()=>toggleScrap(e)} aria-pressed={e.isScrapped}><Bookmark size={12} fill={e.isScrapped?'currentColor':'none'}/>{e.isScrapped?'스크랩됨':'스크랩'}</button></span>
      </li>})}
     </ol>:<p className="tab-empty">아직 이 문서를 근거로 쓴 주장이 없어요.</p>}
     {d.verificationEvidenceHasMore&&<p className="disclaimer"><Info size={11}/> 최근 {evidences.length}개만 보여 드려요.</p>}
    </section>
    {scraps.length>0&&<section className="paper-card"><SectionTitle suffix={`${d.scrappedSentenceTotalCount}개`}>이 문서에서 스크랩한 문장</SectionTitle>
     <div className="scrap-list">{scraps.map(q=>{const s={id:q.scrapId,quote:q.evidenceText,date:formatDate(q.scrappedAt)};return <ScrapCard key={q.scrapId} scrap={s} showSource={false} onCopy={()=>copy(`“${q.evidenceText}” — ${d.documentTitle}`,'문장을 복사했어요.')} onRemove={()=>unscrap(q.scrapId)}/>})}</div>
    </section>}
   </div>
   <div className="detail-col">
    <section className="paper-card"><SectionTitle>출처 정보</SectionTitle>
     <dl className="evidence-details reliability-meta">
      <dt>발행 기관</dt><dd>{d.sourceName||'–'}</dd>
      {d.publishedAt&&<><dt>발행일</dt><dd>{formatDate(d.publishedAt)}</dd></>}
      {d.documentVersion&&<><dt>버전</dt><dd>{d.documentVersion}</dd></>}
      <dt>신뢰도</dt><dd><StateBadge label={trust} tone={trustTone}/></dd>
      <dt>저장 방식</dt><dd>{SAVE_METHOD_LABEL[d.saveMethod]||'–'}</dd>
     </dl>
    </section>
    <section className="paper-card memo-card"><SectionTitle>내 메모</SectionTitle><Memo key={noteKey} id={d.savedSourceId??id} initial={d.memo||''} onSaved={doc.reload}/></section>
    <section className="paper-card"><SectionTitle suffix={researches.length?`${d.relatedResearchTotalCount}건`:null}>이 문서를 쓴 리서치</SectionTitle>
     {researches.length
      ?<ul className="related-list">{researches.map(r=><li key={r.taskId}><button onClick={()=>nav('/research?taskId='+r.taskId)}><span className="related-research"><strong>{r.researchTitle||r.question}</strong>{r.summaryContent&&<small>{r.summaryContent}</small>}<small>{r.completedAt?formatDate(r.completedAt)+' 완료':'진행 중'}</small></span><ArrowRight size={15}/></button></li>)}</ul>
      :<p className="tab-empty">이 문서를 쓴 리서치가 없어요.</p>}
    </section>
   </div>
  </div>
  {toastText&&<div className={'archive-toast'+(toastClosing?' is-closing':'')} role="status">{toastText}</div>}
 </main></AppShell>;
}

// 내 메모: 입력을 멈추면 서버에 자동 저장 (PATCH /api/v1/sources/documents/{id}/memo, 최대 1000자)
const MEMO_MAX=1000;
function Memo({id,initial,onSaved}){
 const [text,setText]=useState(initial);const [state,setState]=useState(initial?'saved':'idle');const timer=useRef();const seq=useRef(0);
 useEffect(()=>()=>clearTimeout(timer.current),[]);
 function save(v){const n=++seq.current;setState('saving');updateMemo(id,v).then(()=>{if(n===seq.current){setState('saved');onSaved?.()}},()=>{if(n===seq.current)setState('error')})}
 function change(v){v=v.slice(0,MEMO_MAX);setText(v);setState('typing');clearTimeout(timer.current);timer.current=setTimeout(()=>save(v),600)}
 return <div className="memo-box">
  <textarea value={text} onChange={e=>change(e.target.value)} rows={4} placeholder={'왜 저장했는지, 어디에 쓸지 적어 두세요.\n예) 보고서 2장 지원 대상 근거로 사용'} aria-label="내 메모"/>
  <span className="memo-state">{state==='typing'?'입력 중…':state==='saving'?'저장 중…':state==='error'?<>저장하지 못했어요. <button className="inline-link" onClick={()=>save(text)}>다시 저장</button></>:state==='saved'&&text?`✓ 저장됨 · ${text.length}/${MEMO_MAX}자`:'입력하면 자동 저장돼요'}</span>
 </div>;
}
