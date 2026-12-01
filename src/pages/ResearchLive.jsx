import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Bookmark, Check, ChevronLeft, ChevronRight, ExternalLink, FileText, HelpCircle, Info, Loader2, X } from 'lucide-react';
import AppShell,{PageHero,SectionTitle,StateBadge} from '../components/AppShell';
import LoadState from '../components/LoadState';
import { STEPS } from '../data/demo';
import { useApi, notifyArchiveChange } from '../api/useApi';
import { getResearchEvidences, getResearchTask } from '../api/research';
import { getRecents } from '../utils/recent';
import { RELATION_LABEL, SOURCE_TYPE_LABEL, addScrap, openUrl, removeScrap, verification } from '../api/sources';

// 서버에 저장된 실제 리서치 결과 화면 (/research?taskId=7)
//  - GET /api/research-tasks/{taskId}            답변 · 요약 · 진행 상태
//  - GET /api/research-tasks/{taskId}/evidences  주장별 근거 원문 (완료된 작업만)
// 진행 중이면 3초마다 상태를 다시 확인하고, 끝나면(COMPLETED) 버튼 없이 바로 결과 화면으로 바뀝니다.
// 주소에 taskId가 없으면 새 리서치 시작 화면(Main)이 나옵니다.
const POLL_MS=3000;
const TONE_ORDER=['success','danger','warning','muted'];
const TONE_LABEL={success:'근거 확인',danger:'근거와 충돌',warning:'부분 확인',muted:'근거 부족'};
const TONE_ICON={success:<Check size={15}/>,danger:<X size={15}/>,warning:<AlertTriangle size={15}/>,muted:<HelpCircle size={15}/>};
const RANK={danger:0,warning:1,muted:2,success:3};

// 답변 본문을 [문자열 | [claimId, 주장 부분 텍스트]] 조각으로 나눕니다. (예전 ANSWER_PARTS와 같은 형태)
//  - 백엔드가 주장 위치(start/end)를 주면 그 위치를 쓰고, 없으면 answer.indexOf(주장 문장)로 찾습니다.
//  - 못 찾은 주장은 밑줄 없이 넘어가고, 앞서 찾은 주장과 겹치면 건너뜁니다.
export function splitAnswer(answer,claims){
 const text=answer||'';if(!text)return [];
 const spans=[];
 for(const c of claims||[]){
  const start=c.start??c.startIndex??c.startOffset, end=c.end??c.endIndex??c.endOffset;
  let s=-1,e=-1;
  if(Number.isInteger(start)&&Number.isInteger(end)&&start>=0&&end>start&&end<=text.length){s=start;e=end}
  else{
   const body=String(c.claimContent||'').trim();
   // 문장 끝 마침표 유무가 답변과 다를 수 있어 둘 다 찾아봄
   for(const q of [body,body.replace(/[.。!?]+$/,'')]){if(q&&(s=text.indexOf(q))>=0){e=s+q.length;break}}
  }
  if(s<0||spans.some(x=>s<x.e&&e>x.s))continue;
  spans.push({s,e,id:c.claimId});
 }
 // 답변에 그대로 없는 주장(AI가 문장을 바꿔 쓴 경우)은 가장 비슷한 줄·문장을 찾아 밑줄을 긋습니다.
 const segs=segments(text);
 for(const c of claims||[]){
  if(spans.some(x=>x.id===c.claimId))continue;
  const want=bigrams(c.claimContent);if(!want.size)continue;
  // 연도(2026 등)는 주장 앞머리에 습관처럼 붙어 본문 줄에는 없는 경우가 많아 숫자 비교에서 뺌
  const nums=(String(c.claimContent).match(/\d+/g)||[]).filter(n=>!/^(19|20)\d\d$/.test(n));
  let best=null,score=0;
  for(const g of segs){
   if(spans.some(x=>g.s<x.e&&g.e>x.s))continue;
   const seg=text.slice(g.s,g.e);
   const have=bigrams(seg);if(have.size<4)continue; // 너무 짧은 구절은 우연히 겹치기 쉬움
   // 숫자(금액·나이·날짜)가 핵심이라, 주장의 숫자가 그 문장에 하나라도 없으면 같은 내용으로 보지 않음
   const segNums=new Set(seg.match(/\d+/g)||[]);if(nums.some(n=>!segNums.has(n)))continue;
   let hit=0;for(const b of want)if(have.has(b))hit++;
   // 답변 줄이 주장에 얼마나 담겼는지(정밀도)를 더 크게, 주장이 줄에 얼마나 담겼는지(재현율)를 함께 봄
   // (도입 문장처럼 주장과 단어만 많이 겹치는 긴 문장보다, 주장 내용 그 자체인 짧은 줄을 고르기 위함)
   const P=hit/have.size,R=hit/want.size;if(R<0.3||P<0.4)continue;
   const sc=0.6*P+0.4*R;
   if(sc>score){score=sc;best=g}
  }
  if(best&&score>=0.35)spans.push({s:best.s,e:best.e,id:c.claimId});
 }
 spans.sort((a,b)=>a.s-b.s);
 const parts=[];let at=0;
 for(const x of spans){if(x.s>at)parts.push(text.slice(at,x.s));parts.push([x.id,text.slice(x.s,x.e)]);at=x.e}
 if(at<text.length)parts.push(text.slice(at));
 return parts;
}
// 공백·문장부호를 뺀 글자 2개씩 묶음 (한국어 문장 유사도용)
function bigrams(s){const t=String(s||'').replace(/[\s.,·:;()\[\]"'“”‘’~!?-]+/g,'');const set=new Set();for(let i=0;i<t.length-1;i++)set.add(t.slice(i,i+2));return set}
// 소제목 줄: '1. 지원 대상', '■ 신청대상', '## 지원금액'
const HEADING=/^\s*(?:\d+[.)]|[■□▶●◆#]+)\s*\S/;
// 답변을 줄 단위로, 긴 줄은 문장 단위로 나눈 구간 {s,e}. 줄 앞의 '- ', '1. ' 같은 표시는 빼고 잡습니다.
function segments(text){
 const out=[];let at=0;
 for(const line of text.split('\n')){
  const lead=line.match(/^\s*(?:[-*•]|\d+[.)])?\s*/)[0].length;
  const body=line.slice(lead);
  // '3. 신청 기간', '■ 지원금액' 같은 소제목 줄은 주장이 아니므로 후보에서 뺌
  if(HEADING.test(line)&&body.trim().length<=20){at+=line.length+1;continue}
  // 문장 단위: '4.5%'처럼 숫자 사이 마침표에서는 나누지 않음
  const re=/(?:[^.!?。]|\.(?=\d))+(?:[.!?。]+|$)/g;let m;
  while((m=re.exec(body))){const raw=m[0];const trimmed=raw.trim();if(trimmed.length<4){if(!raw)re.lastIndex++;continue}
   const s=at+lead+m.index+raw.indexOf(trimmed);out.push({s,e:s+trimmed.length});
   // 긴 문장은 구절 하나만 주장일 수 있어 구절도 후보로 둠:
   // 바깥 쉼표에서 나누고, '청년 (군 복무…)'처럼 괄호 덧붙임도 따로 떼어 봄 (괄호 안의 쉼표에서는 나누지 않음)
   const subs=[];let depth=0,from=0;
   const push=(a,b)=>{const t=trimmed.slice(a,b);const t2=t.trim();if(t2.length>=4){const o=s+a+t.indexOf(t2);subs.push({s:o,e:o+t2.length})}};
   for(let i=0;i<trimmed.length;i++){const ch=trimmed[i];
    if('(（['.includes(ch)){if(!depth&&i>0){push(from,i);from=i}depth++}
    else if(')）]'.includes(ch)){depth=Math.max(0,depth-1);if(!depth){push(from,i+1);from=i+1}}
    else if((ch===','||ch==='，')&&!depth){push(from,i);from=i+1}}
   push(from,trimmed.length);
   if(subs.length>1)out.push(...subs)}
  at+=line.length+1;
 }
 return out;
}
// 조각 배열을 줄 단위로 다시 묶음: [[조각...], ...]
function toLines(parts){
 const lines=[[]];
 for(const p of parts){
  if(typeof p!=='string'){lines[lines.length-1].push(p);continue}
  p.split('\n').forEach((seg,i)=>{if(i)lines.push([]);if(seg)lines[lines.length-1].push(seg)});
 }
 return lines;
}
// 질문 → 결과 제목: 끝의 요청 말투('알려줘', '정리해줘', '뭐야?' 등)와 그 앞 조사를 뗍니다. 길면 제목에서 2줄 말줄임.
// 예) '서울시 청년 월세 지원 대상과 지원 금액, 신청 기간을 알려줘.' → '서울시 청년 월세 지원 대상과 지원 금액, 신청 기간'
const ASK=/\s*(?:좀\s*)?(?:자세히\s*)?(?:알려\s*(?:줘|주세요|줄래|주실래요)|정리\s*해\s*(?:줘|주세요|줄래)|설명\s*해\s*(?:줘|주세요|줄래)|찾아\s*(?:줘|주세요)|비교\s*해\s*(?:줘|주세요)|뭐야|뭐예요|무엇인가요|어떻게\s*돼|어떻게\s*되나요|궁금해(?:요)?)\s*[.?!~]*$/;
const TAIL_PARTICLE=/\s*(?:에\s*대해서?|을|를|이|가|은|는|도)$/;
export function titleFromQuestion(q){
 const text=String(q||'').trim();if(!text)return '';
 const t=text.replace(ASK,'').replace(/[.?!~\s]+$/,'').replace(TAIL_PARTICLE,'').trim();
 return t.length>=4?t:text.replace(/[.\s]+$/,'');
}
// 2줄까지만 보이고 말줄임 (제목이 긴 질문일 때)
const CLAMP2={display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'};

// 끝난 상태. 이 밖의 값(PENDING · RUNNING 등)은 모두 진행 중으로 보고 계속 확인합니다.
const FINISHED=['COMPLETED','CANCELED','FAILED'];
const MAX_BACKOFF_MS=30000;

export default function ResearchLive({taskId}){
 const task=useApi(()=>getResearchTask(taskId),[taskId],{refreshOnChange:false});
 const status=String(task.data?.status||'').toUpperCase();
 const running=!!task.data&&!FINISHED.includes(status);
 // 진행 중이면 응답이 올 때마다(성공이든 실패든) 다음 확인을 예약합니다.
 // 실패가 이어지면 간격을 늘려(3초→6초→…최대 30초) 서버가 돌아오면 자동으로 이어집니다.
 const fails=useRef(0);
 useEffect(()=>{
  if(!running||task.loading)return;
  fails.current=task.error?fails.current+1:0;
  const delay=fails.current?Math.min(POLL_MS*2**fails.current,MAX_BACKOFF_MS):POLL_MS;
  const t=setTimeout(task.reload,delay);return()=>clearTimeout(t);
 },[running,task.loading]); // eslint-disable-line react-hooks/exhaustive-deps
 // 다른 탭에 있다가 돌아오면 기다리지 않고 바로 확인
 useEffect(()=>{
  if(!running)return;
  const onVisible=()=>{if(document.visibilityState==='visible')task.reload()};
  document.addEventListener('visibilitychange',onVisible);return()=>document.removeEventListener('visibilitychange',onVisible);
 },[running]); // eslint-disable-line react-hooks/exhaustive-deps

 if(!task.data)return <AppShell><main className="workspace-main design-page"><section className="paper-card"><LoadState loading={task.loading} error={task.error?.status===404?{message:'찾을 수 없는 리서치예요. 본인이 만든 리서치만 볼 수 있어요.'}:task.error} onRetry={task.error?.status===404?null:task.reload}/></section></main></AppShell>;
 if(running)return <Progress data={task.data} taskId={taskId} reconnecting={!!task.error}/>;
 if(status!=='COMPLETED')return <AppShell><main className="workspace-main design-page">
  <PageHero eyebrow="리서치" title={status==='CANCELED'?'중지된 리서치예요':'리서치를 완료하지 못했어요'} desc={task.data.previewSummary||'다시 시도해 주세요.'}/>
 </main></AppShell>;
 return <Result data={task.data}/>;
}

// 진행 중 화면: currentStep(1~6)을 단계 표시에 반영
const STALL_MS=90000;
// 경과 시간 'm분 s초'
function formatElapsed(ms){const s=Math.max(0,Math.floor(ms/1000));const m=Math.floor(s/60);return m?`${m}분 ${String(s%60).padStart(2,'0')}초`:`${s}초`}
function Progress({data,taskId,reconnecting}){
 const stage=Math.min(Math.max(data.currentStep||1,1),STEPS.length);
 // 진행 단계가 한동안 바뀌지 않으면 알려 줌 (AI 서버가 작업을 받지 못한 경우 등)
 const [stalled,setStalled]=useState(false);
 useEffect(()=>{setStalled(false);const t=setTimeout(()=>setStalled(true),STALL_MS);return()=>clearTimeout(t)},[stage,data.status,data.previewSummary]);
 // 경과 시간: 이 브라우저에서 시작한 리서치면 시작 시각부터, 아니면 화면을 연 시각부터
 const [startedAt]=useState(()=>{const t=Date.parse(getRecents().find(r=>r.taskId===String(taskId))?.startedAt);return Number.isNaN(t)?Date.now():t});
 const [now,setNow]=useState(Date.now());
 useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(t)},[]);
 const pending=String(data.status).toUpperCase()==='PENDING';
 return <AppShell><main className="workspace-main design-page progress-page" aria-busy="true">
  <PageHero eyebrow="조사 중" title="근거를 찾고 검증하고 있어요" desc={pending?'곧 조사를 시작해요.':'끝나면 자동으로 결과 화면으로 넘어가요.'}>
   <ol className="hero-steps" aria-label={`진행 단계 ${stage} / ${STEPS.length}`}>{STEPS.map(([name,desc],i)=>{const n=i+1;const state=n<stage?'done':n===stage?'now':'next';return <li key={name} className={state} aria-current={state==='now'?'step':undefined}><span className="step-dot mono">{state==='done'?<Check size={14}/>:state==='now'?<Loader2 size={14} className="spin" aria-hidden="true"/>:n}</span><b>{name}</b><small>{desc}</small></li>})}</ol>
   <div className="hero-progress live" aria-hidden="true"><span style={{width:`${(stage-0.5)/STEPS.length*100}%`}}/></div>
   <p className={'live-status'+(reconnecting?' warn':'')} role="status"><i className="pulse-dot" aria-hidden="true"/>
    {reconnecting?'서버 응답이 없어 다시 연결하는 중…':`${STEPS[stage-1][0]} 단계 진행 중`}
    <span className="mono live-elapsed">{formatElapsed(now-startedAt)} 경과</span></p>
  </PageHero>
  {stalled&&<section className="paper-card stall-note" role="status"><Info size={18}/><p><b>진행이 평소보다 오래 멈춰 있어요.</b><br/>AI 서버가 아직 이 작업을 처리하지 못하고 있을 수 있어요. 이 화면을 열어 두면 진행되는 대로 바로 바뀌고, 나중에 왼쪽 '리서치 기록'에서 다시 열 수도 있어요.</p></section>}
  {data.previewSummary&&<section className="paper-card"><SectionTitle suffix="검증이 끝나면 확정돼요">결과 미리보기</SectionTitle><div className="preview-box"><span className="ev-label">AI 답변 초안</span><p>{data.previewSummary}</p></div></section>}
 </main></AppShell>;
}

function Result({data}){
 const nav=useNavigate();
 const ev=useApi(()=>getResearchEvidences(data.taskId),[data.taskId],{refreshOnChange:false});
 const claims=(ev.data?.claims||[]).slice().sort((a,b)=>(a.claimIndex??0)-(b.claimIndex??0)).map(c=>{const [label,tone]=verification(c.verificationStatus);return {...c,label,tone}});
 const [selected,setSelected]=useState(null);
 const [pick,setPick]=useState(0);const [busy,setBusy]=useState(null);const [toast,setToast]=useState('');
 const panelRef=useRef(null);
 // 조사 중 화면에서 자동으로 넘어오면 결과 맨 위부터 보이게
 useEffect(()=>{window.scrollTo(0,0)},[]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),2200);return()=>clearTimeout(t)},[toast]);
 const claim=claims.find(c=>c.claimId===selected)||claims[0];const idx=claim?claims.indexOf(claim):-1;
 const issues=claims.filter(c=>c.tone!=='success').sort((a,b)=>RANK[a.tone]-RANK[b.tone]);
 const counts=TONE_ORDER.map(t=>[t,TONE_LABEL[t],claims.filter(c=>c.tone===t).length]);
 const evidence=claim?.evidences?.[Math.min(pick,(claim.evidences?.length||1)-1)];
 const question=data.question||getRecents().find(r=>r.taskId===String(data.taskId))?.question;
 const parts=splitAnswer(data.answer,claims);
 const clash=counts[1][2],ok=counts[0][2];
 const docCount=new Set(claims.flatMap(c=>(c.evidences||[]).map(e=>e.documentId))).size;
 function choose(id,reveal){setSelected(id);setPick(0);if(reveal&&window.matchMedia('(max-width: 999px)').matches)requestAnimationFrame(()=>panelRef.current?.scrollIntoView({behavior:'smooth',block:'start'}))}
 async function toggleScrap(e){
  setBusy(e.evidenceId);
  try{
   if(e.isScrapped&&e.scrapId){await removeScrap(e.scrapId);setToast('스크랩을 해제했어요.')}
   else{await addScrap(e.evidenceId);setToast('문장을 스크랩했어요. 출처 보관함에서 다시 볼 수 있어요.')}
   notifyArchiveChange();ev.reload();
  }catch(err){setToast(err.message)}
  finally{setBusy(null)}
 }

 // 서버 제목이 질문을 그대로 담아 오는 경우가 있어 요청 말투('알려줘' 등)를 한 번 더 떼고,
 // 제목이 질문과 사실상 같으면 아래 설명 줄에 질문을 또 보여 주지 않습니다.
 const title=titleFromQuestion(data.researchTitle||data.title||question)||`리서치 #${data.taskId}`;
 const norm=s=>String(s||'').replace(/[\s.?!~]+/g,'');
 const showQuestion=question&&norm(question)!==norm(title)&&norm(titleFromQuestion(question))!==norm(title);

 return <AppShell><main className="workspace-main design-page">
  <PageHero eyebrow="리서치 결과" title={<span style={CLAMP2} title={question}>{title}</span>}
   desc={showQuestion?question:undefined}
   aside={claims.length>0&&<div className="verdict-summary"><div className="vs-head"><span>검증 요약</span><small>주장 {claims.length}개</small></div>
    {clash>0
     ?<p className="vs-big"><b className="mono">{clash}</b> / {claims.length} <span>근거와 충돌</span></p>
     :<p className="vs-big"><b className="mono" style={{color:'var(--a-blue)'}}>{ok}</b> / {claims.length} <span style={{color:'var(--a-blue)'}}>근거 확인</span></p>}
    <div className="vs-bar" aria-hidden="true">{counts.map(([tone,,n])=>n>0&&<span key={tone} className={'v-'+tone} style={{flex:n}}/>)}</div>
    <ul className="vs-legend">{counts.map(([tone,label,n])=><li key={tone}><i className={'v-'+tone}/>{label}<b className="mono">{n}</b></li>)}</ul></div>}>
   <div className="hero-meta"><span>참조 문서 <b className="mono">{docCount}</b>건</span><span>주장 <b className="mono">{claims.length}</b>개</span></div>
  </PageHero>

  {ev.error||(ev.loading&&!ev.data)?<section className="paper-card"><LoadState loading={ev.loading} error={ev.error} onRetry={ev.reload}/></section>
  :!claims.length?<section className="paper-card stall-note" role="status"><Info size={18}/><p><b>이 리서치는 아직 주장별 검증 결과가 없어요.</b><br/>서버에서 주장별 판정과 근거 원문이 오지 않아 AI 답변만 먼저 보여 드려요. 검증 결과가 들어오면 이 자리에 검증 요약과 근거가 나타나요.</p></section>
  :<section className={'verdict-callout '+(issues.length?(issues.some(c=>c.tone==='danger')?'danger':'warn'):'ok')}>
   <span className="vc-icon">{issues.length?<AlertTriangle size={20}/>:<Check size={20}/>}</span>
   <div className="vc-body">
    <strong>{issues.length?`그대로 쓰기 전에 ${issues.length}곳을 확인하세요`:'모든 주장이 근거와 일치해요'}</strong>
    <p>{issues.length?`주장 ${claims.length}개 중 ${claims.length-issues.length}개만 근거로 확인됐어요. 아래 항목을 누르면 근거 원문이 열려요.`:'검색된 자료와 답변 내용이 모두 맞아요.'}</p>
    {issues.length>0&&<div className="vc-issues">{issues.map(c=><button key={c.claimId} className={'vc-issue v-'+c.tone+(c===claim?' on':'')} onClick={()=>choose(c.claimId,true)} aria-pressed={c===claim}>
     <span className="vc-issue-top"><i/><b>주장 {String((c.claimIndex??claims.indexOf(c))+1).padStart(2,'0')}</b><StateBadge label={c.label} tone={c.tone}/></span>
     <small>{c.claimContent}</small></button>)}</div>}
   </div>
  </section>}

  <div className="result-layout">
   <div className="result-col">
    <section className="paper-card answer-card"><SectionTitle suffix={parts.some(p=>typeof p!=='string')?'밑줄 친 부분을 누르면 오른쪽에 근거가 나와요':undefined}>AI 답변</SectionTitle>
     <div className="answer-text">{parts.length?toLines(parts).map((line,li)=>{
      if(!line.length)return null;
      // 줄 머리 표시: '1. 제목' → 소제목, '- 항목' → 글머리 목록
      const first=typeof line[0]==='string'?line[0]:'';
      const bullet=first.match(/^\s*[-*•]\s+/),heading=!bullet&&HEADING.test(first)&&line.length===1;
      const items=line.map((part,i)=>{
       if(typeof part==='string')return i===0&&bullet?part.slice(bullet[0].length):part;
       const [cid,text]=part;const c=claims.find(x=>x.claimId===cid);const no=claims.indexOf(c)+1;
       return <button key={i} className={'claim-mark v-'+c.tone+(c===claim?' on':'')} onClick={()=>choose(cid,true)} aria-pressed={c===claim}>{text}<sup className="mono">{no}</sup></button>;
      });
      return <p key={li} className={'ans-line'+(bullet?' ans-li':heading?' ans-h':'')}>{items}</p>;
     }):<p className="ans-line">답변이 없어요.</p>}</div>
    </section>
    {claims.length>0&&<section className="paper-card"><SectionTitle suffix={`주장 ${claims.length}개`}>주장별 근거 검증</SectionTitle>
     <div className="claim-cards">{claims.map((c,i)=><button key={c.claimId} className={'claim-card'+(c===claim?' on':'')} onClick={()=>choose(c.claimId)} aria-pressed={c===claim}>
      <span className="claim-no mono">{String(i+1).padStart(2,'0')}</span>
      <span className="claim-body"><b>{c.claimContent}</b><small>근거 {c.evidences?.length||0}개</small></span>
      <StateBadge label={c.label} tone={c.tone}/></button>)}</div>
    </section>}
   </div>
   {claim&&<div className="result-col">
    <section ref={panelRef} className={'paper-card evidence-panel v-'+claim.tone} aria-live="polite">
     <div className="ev-head">
      <span className="ev-step">근거 원문 <b className="mono">{idx+1}</b> / {claims.length}</span>
      <span className="ev-nav"><button aria-label="이전 주장" disabled={idx===0} onClick={()=>choose(claims[idx-1].claimId)}><ChevronLeft size={16}/></button><button aria-label="다음 주장" disabled={idx===claims.length-1} onClick={()=>choose(claims[idx+1].claimId)}><ChevronRight size={16}/></button></span>
     </div>
     <div className="ev-claim-block"><span className="ev-label">AI 답변의 주장</span><h4 className="ev-claim">{claim.claimContent}</h4></div>
     <div className={'ev-verdict v-'+claim.tone}><span className="ev-verdict-head">{TONE_ICON[claim.tone]}<b>{claim.label}</b></span>{claim.reason&&<p>{claim.reason}</p>}</div>
     {evidence?<>
      {claim.evidences.length>1&&<div className="segmented" role="radiogroup" aria-label="근거 선택">{claim.evidences.map((e,i)=><button key={e.evidenceId} role="radio" aria-checked={e===evidence} className={e===evidence?'active':''} onClick={()=>setPick(i)}>근거 {i+1}</button>)}</div>}
      <div>
       <p className="ev-label">원문에 적힌 내용 · {RELATION_LABEL[evidence.evidenceRelation]||'관련'}</p>
       <blockquote className={'ev-quote v-'+claim.tone}>“{evidence.evidenceText}”</blockquote>
      </div>
      <dl className="ev-meta">
       <dt>자료명</dt><dd>{evidence.documentTitle}</dd>
       {evidence.sourceName&&<><dt>발행 기관</dt><dd>{evidence.sourceName}</dd></>}
       {evidence.sourceType&&<><dt>출처 유형</dt><dd>{SOURCE_TYPE_LABEL[evidence.sourceType]||evidence.sourceType}</dd></>}
       {(evidence.sectionTitle||evidence.pageStart)&&<><dt>위치</dt><dd>{[evidence.sectionTitle,evidence.pageStart&&(evidence.pageEnd&&evidence.pageEnd!==evidence.pageStart?`${evidence.pageStart}~${evidence.pageEnd}쪽`:`${evidence.pageStart}쪽`)].filter(Boolean).join(' · ')}</dd></>}
      </dl>
      <div className="ev-actions"><button className="outline-small" onClick={()=>openUrl(evidence.sourceUrl)}><ExternalLink size={15}/> 출처 열기</button><button className={'navy-btn'+(evidence.isScrapped?' done':'')} disabled={busy===evidence.evidenceId} onClick={()=>toggleScrap(evidence)}><Bookmark size={15} fill={evidence.isScrapped?'currentColor':'none'}/>{evidence.isScrapped?'스크랩됨':'이 문장 스크랩'}</button></div>
     </>:<p className="tab-empty"><FileText size={14}/> 이 주장에 연결된 근거 원문이 없어요.</p>}
    </section>
   </div>}
  </div>
  <p className="page-footnote"><Info size={13}/> 검증 표시는 검색된 근거와 주장의 관계를 뜻하며, 사실 전체의 진실성을 보장하지 않습니다. <button className="inline-link" onClick={()=>nav('/archive')}>출처 보관함 보기</button></p>
  {toast&&<div className="archive-toast" role="status">{toast}</div>}
 </main></AppShell>;
}
