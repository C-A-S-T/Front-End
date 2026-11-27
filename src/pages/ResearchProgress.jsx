import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertTriangle, Check, Info, Loader2, RotateCcw } from 'lucide-react';
import AppShell,{PageHero,SectionTitle,StateBadge} from '../components/AppShell';
import { STEPS } from '../data/demo';
import { getResearchTask, startResearch } from '../api/research';
import { addRecent } from '../utils/recent';
import { getQuestion } from '../utils/storage';

// 조사 중 화면 (/research/progress, Main에서 질문을 넘겨받아 옴)
//  1) 화면에 들어오면 POST /api/research-tasks 를 한 번만 호출 (StrictMode 중복 호출은 useRef로 막음)
//  2) 서버는 작업을 비동기로 처리하므로, taskId를 받은 뒤 GET /api/research-tasks/{taskId} 로 끝났는지 확인
//  3) 응답 전: 1.5초마다 한 단계씩, 5단계에서 멈춰 대기 → 응답 후: 0.4초 간격으로 6단계까지
//  4) "응답 도착 + 6단계 도착" 둘 다 되면 0.7초 뒤 결과 화면(/research?taskId=…)으로 이동
const STEP_MS=1500, FAST_MS=400, LEAVE_MS=700, POLL_MS=3000, HOLD=5, LAST=STEPS.length;
const FINISHED=['COMPLETED','CANCELED','FAILED'];

export default function ResearchProgress(){
 const nav=useNavigate();const location=useLocation();
 const question=(location.state?.question||getQuestion()).trim();
 const [stage,setStage]=useState(1);
 const [taskId,setTaskId]=useState(null);
 const [arrived,setArrived]=useState(false); // 서버가 작업을 끝냈다고 응답함
 const [error,setError]=useState(null);       // { message, retry }
 const [preview,setPreview]=useState('');     // 서버가 주는 답변 초안(previewSummary)
 const started=useRef(false);

 // 1) 시작 API: 한 번만
 function begin(){
  setError(null);
  startResearch(question).then(
   ({taskId:id})=>{addRecent(id,question);setTaskId(String(id))},
   err=>setError({message:err.message||'리서치를 시작하지 못했어요.',retry:begin}),
  );
 }
 useEffect(()=>{
  if(!question){nav('/research',{replace:true});return}
  if(started.current)return;started.current=true;begin();
 },[]); // eslint-disable-line react-hooks/exhaustive-deps

 // 2) 끝났는지 확인 (taskId를 받은 뒤, 끝날 때까지)
 const [pollTick,setPollTick]=useState(0);
 useEffect(()=>{
  if(!taskId||arrived||error)return;
  let alive=true;
  const t=setTimeout(()=>getResearchTask(taskId).then(
   r=>{if(!alive)return;if(r?.previewSummary)setPreview(r.previewSummary);if(FINISHED.includes(String(r?.status).toUpperCase()))setArrived(true);else setPollTick(n=>n+1)},
   err=>{if(alive)setError({message:err.message||'진행 상태를 확인하지 못했어요.',retry:()=>{setError(null);setPollTick(n=>n+1)}})},
  ),pollTick?POLL_MS:0);
  return()=>{alive=false;clearTimeout(t)};
 },[taskId,arrived,error,pollTick]);

 // 3) 단계 진행
 useEffect(()=>{
  if(error)return;
  if(!arrived){if(stage>=HOLD)return;const t=setTimeout(()=>setStage(s=>Math.min(s+1,HOLD)),STEP_MS);return()=>clearTimeout(t)}
  if(stage<LAST){const t=setTimeout(()=>setStage(s=>s+1),FAST_MS);return()=>clearTimeout(t)}
 },[stage,arrived,error]);

 // 4) 응답 도착 + 6단계 도착 → 0.7초 뒤 결과 화면
 const done=arrived&&stage>=LAST;
 useEffect(()=>{if(!done)return;const t=setTimeout(()=>nav('/research?taskId='+taskId,{replace:true}),LEAVE_MS);return()=>clearTimeout(t)},[done]); // eslint-disable-line react-hooks/exhaustive-deps

 return <AppShell><main className="workspace-main design-page progress-page" aria-busy={!done&&!error}>
  <PageHero eyebrow="조사 중" title={done?'검증을 마쳤어요':'근거를 찾고 검증하고 있어요'} desc={question}>
   <ol className="hero-steps" aria-label={`진행 단계 ${stage} / ${LAST}`}>{STEPS.map(([name,desc],i)=>{const n=i+1;const state=n<stage||done?'done':n===stage?'now':'next';return <li key={name} className={state} aria-current={state==='now'?'step':undefined}><span className="step-dot mono">{state==='done'?<Check size={14}/>:state==='now'?(error?n:<Loader2 size={14} className="spin" aria-hidden="true"/>):n}</span><b>{name}</b><small>{desc}</small></li>})}</ol>
   <div className={'hero-progress'+(done||error?'':' live')} aria-hidden="true"><span style={{width:`${(done?LAST:stage-0.5)/LAST*100}%`}}/></div>
   {error
    ?<p className="live-status warn" role="alert"><AlertTriangle size={14}/> {error.message} <button className="outline-small" onClick={error.retry}><RotateCcw size={14}/> 다시 시도</button></p>
    :<p className="live-status" role="status">{done?<><Check size={14}/> 검증을 마쳤어요. 결과 화면으로 이동해요…</>:<><i className="pulse-dot" aria-hidden="true"/>{STEPS[stage-1][0]} 단계 진행 중</>}</p>}
  </PageHero>

  {/* 막대 아래: 단계별 진행 상황 · 결과 미리보기 */}
  <div className="progress-layout">
   <section className="paper-card"><SectionTitle suffix={`${done?LAST:stage-1} / ${LAST} 완료`}>진행 상황</SectionTitle>
    <ul className="preview-list">{STEPS.map(([name,desc],i)=>{const n=i+1;const st=n<stage||done?['완료','success']:n===stage?(error?['멈춤','danger']:['진행 중','warning']):['대기','muted'];return <li key={name}><span className="mono">{String(n).padStart(2,'0')}</span><b>{name}<small style={{display:'block',fontWeight:400}}>{desc}</small></b><StateBadge label={st[0]} tone={st[1]}/></li>})}</ul>
   </section>
   <section className="paper-card"><SectionTitle suffix="검증이 끝나면 확정돼요">결과 미리보기</SectionTitle>
    <div className="preview-box"><span className="ev-label">AI 답변 초안</span><p style={{whiteSpace:'pre-line'}}>{preview||'답변 초안이 만들어지면 여기에 보여요.'}</p></div>
    <p className="card-note"><Info size={13}/> 주장별 근거와 판정은 결과 화면에서 볼 수 있어요.</p>
   </section>
  </div>
 </main></AppShell>;
}
