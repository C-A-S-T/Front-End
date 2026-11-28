import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronRight, Clock, FileSearch, Folder, ListChecks, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { useApi } from '../api/useApi';
import { formatDate, getOverview } from '../api/sources';
import AppShell,{StateBadge} from '../components/AppShell';
import { getQuestion } from '../utils/storage';
import { useRecents } from '../utils/recent';
// 검증 결과 표시 예시 (범례)
const VERDICTS=[['success','근거 확인'],['danger','근거와 충돌'],['warning','부분 확인'],['muted','근거 부족']];
const SUGGESTIONS=[
 ['서울 청년 월세 지원','서울시 청년 월세 지원 대상과 지원 금액, 신청 기간을 알려줘.'],
 ['신혼부부 전세대출 금리','2026년 신혼부부 전세자금 대출 금리와 한도를 알려줘.'],
 ['국민취업지원제도 수당','국민취업지원제도 구직촉진수당 지급 기준을 정리해줘.'],
 ['청년도약계좌 가입 요건','청년도약계좌 가입 요건과 정부 기여금을 알려줘.'],
];
const HOW=[
 [ListChecks,'질문을 주장으로 나눠요','답변을 지원 대상 · 금액 · 기간처럼 확인할 수 있는 문장 단위로 쪼개요.'],
 [FileSearch,'공식 자료를 찾아요','정부 공고문 · 보고서 · 공식 통계처럼 믿을 만한 출처를 우선으로 모아요.'],
 [ShieldCheck,'원문과 하나씩 대조해요','주장마다 근거 원문을 붙이고, 맞는지 · 다른지 · 근거가 없는지 표시해요.'],
];
export default function Main(){
 const nav=useNavigate();
 const overview=useApi(getOverview,[]);
 const recent=useRecents().list[0];
 const [question,setQuestion]=useState(()=>sessionStorage.getItem('cast-new-research')==='true'?'':(getQuestion()||''));
 // 사이드바 '새 리서치'를 누르면 입력창을 비움
 useEffect(()=>{const onNew=()=>{if(sessionStorage.getItem('cast-new-research')==='true'){setQuestion('');sessionStorage.removeItem('cast-new-research')}};window.addEventListener('focus',onNew);window.addEventListener('cast:new-research',onNew);return()=>{window.removeEventListener('focus',onNew);window.removeEventListener('cast:new-research',onNew)}},[]);
 const inputRef=useRef(null);
 // 조사 시작: 조사 중 화면(ResearchProgress)으로 이동하고, 시작 API는 그 화면에서 한 번만 부릅니다.
 function start(e){e.preventDefault();const q=question.trim();if(!q)return;
  sessionStorage.setItem('cast-question',q);sessionStorage.removeItem('cast-new-research');
  nav('/research/progress',{state:{question:q}})}
 // 예시 질문을 누르면 입력창에 채우고 커서를 끝으로
 function suggest(q){setQuestion(q);requestAnimationFrame(()=>{const el=inputRef.current;if(el){el.focus();el.setSelectionRange(q.length,q.length)}})}
 return <AppShell bare><main className="workspace-main design-page launch">
  <section className="launch-hero">
   <span className="launch-badge"><Sparkles size={14}/> 새 리서치</span>
   <h1>무엇을 조사해 볼까요?</h1>
   <p>질문을 입력하면 공식 자료를 찾아 답변을 만들고,<br/>답변 속 주장 하나하나를 원문 근거와 대조해 드려요.</p>
   <form onSubmit={start} className="launch-search">
    <Search size={20}/>
    <input ref={inputRef} autoFocus value={question} onChange={e=>setQuestion(e.target.value)} placeholder="예: 2026년 청년 월세 지원 대상과 신청 기간은?" aria-label="리서치 질문"/>
    <button type="submit" disabled={!question.trim()}>조사 시작 <ArrowRight size={15}/></button>
   </form>
   <div className="launch-suggest" aria-label="예시 질문">
    <span>이렇게 물어보세요</span>
    {SUGGESTIONS.map(([label,q])=><button key={label} type="button" onClick={()=>suggest(q)}>{label}</button>)}
   </div>
  </section>

  <section className="launch-how" aria-label="C.A.S.T 작동 방식">
   {HOW.map(([Icon,title,desc],i)=><div key={title} className="how-step"><span className="how-icon"><Icon size={18}/></span><span className="how-no mono">{i+1}</span><b>{title}</b><p>{desc}</p></div>)}
  </section>
  <div className="launch-legend"><span>검증 결과는 이렇게 표시돼요</span>{VERDICTS.map(([tone,label])=><StateBadge key={tone} label={label} tone={tone}/>)}</div>

  <section className="launch-continue">
   <h2>이어서 보기</h2>
   <div className="continue-grid">
    {recent&&<button className="continue-card" onClick={()=>nav('/research?taskId='+recent.taskId)}>
     <span className="cc-icon docs"><Clock size={18}/></span>
     <span className="cc-body"><small>최근 리서치</small><b>{recent.title||recent.question}</b><em>{formatDate(recent.startedAt)} 시작</em></span><ChevronRight size={16}/>
    </button>}
    <button className="continue-card" onClick={()=>nav('/archive')}>
     <span className="cc-icon archive"><Folder size={18}/></span>
     <span className="cc-body"><small>출처 보관함</small><b>저장된 문서 {overview.data?.totalSavedDocumentCount??'–'}건</b><em>스크랩한 문장 {overview.data?.scrappedSentenceCount??'–'}개</em></span><ChevronRight size={16}/>
    </button>
   </div>
  </section>
 </main></AppShell>;
}
