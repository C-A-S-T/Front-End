import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useApi } from '../api/useApi';
import { CATEGORY_COLOR, SOURCE_TYPES, getOverview } from '../api/sources';
import { clearRecents, getRecents, removeRecent } from '../utils/recent';
import { usePresence } from '../utils/presence';
import { getTheme, setTheme } from '../utils/theme';
import { getSession, logout } from '../api/auth';
import { ArrowLeft, Bookmark, ChevronDown, FileText, Folder, GitCompare, LogOut, Monitor, Moon, Plus, Sun, X } from 'lucide-react';
// filters: 보관함 화면이 넘겨주는 현재 필터 상태. 사이드바에서 켜진 항목만 선택 표시합니다.
// bare: 사이드바 없이 상단 바(로고 · 프로필)만 보여 줍니다. 새 리서치 시작 화면에서 사용
export default function AppShell({ children, page='research', crumb, filters, bare=false }) {
  const nav=useNavigate();
  const [profileOpen,setProfileOpen]=useState(false);
  const [profileShown,profileClosing]=usePresence(profileOpen);
  const [theme,setThemeState]=useState(getTheme);
  const isArchive=page==='archive';
  // 보관함 개수 · 폴더는 서버 개요(GET /sources/overview)에서. 스크랩이 바뀌면 자동으로 다시 불러옵니다.
  const overview=useApi(getOverview,[]);const o=overview.data;
  const filter=detail=>{if(window.location.pathname!=='/archive')nav('/archive');setTimeout(()=>window.dispatchEvent(new CustomEvent('cast:archive-filter',{detail})),50)};
  const newResearch=()=>{sessionStorage.removeItem('cast-question');sessionStorage.setItem('cast-new-research','true');window.dispatchEvent(new Event('cast:new-research'));nav('/research')};
  // 사이드바 리서치 기록 = 내가 실제로 시작한 리서치 (utils/recent.js)
  const [recents,setRecents]=useState(getRecents);const currentTask=new URLSearchParams(window.location.search).get('taskId');
  // 기록 삭제: 지금 보고 있는 리서치를 지우면 새 리서치 화면으로 이동
  const deleteRecent=r=>{setRecents(removeRecent(r.taskId));if(r.taskId===currentTask)newResearch()};
  const deleteAll=()=>{if(!window.confirm('리서치 기록을 모두 지울까요?\n목록에서만 지워지고, 이미 만든 리서치 결과는 서버에 남아요.'))return;setRecents(clearRecents());if(currentTask)newResearch()};
  const leave=()=>{logout();nav('/login',{replace:true})};
  // 프로필에 로그인한 이메일 표시 (아바타는 이메일 앞 두 글자)
  const email=getSession()?.email||'';const initials=(email.slice(0,2)||'CT').toUpperCase();
  const wordmark=<button className="app-wordmark" onClick={()=>nav('/research')} aria-label="C.A.S.T 메인페이지">
        <span className="mini-mark">C</span><span><strong>C.A.S.T</strong><small>신뢰형 리서치 에이전트</small></span>
      </button>;
  return <div className={'app-shell'+(bare?' no-sidebar':'')}>
    {!bare&&<aside className="app-sidebar">
      {wordmark}
      <div className="sidebar-main">
      <button className="sidebar-primary" onClick={isArchive?()=>nav('/research'):newResearch}>{isArchive?<ArrowLeft size={15}/>:<Plus size={17}/>} {isArchive?'리서치로 돌아가기':'새 리서치'}</button>
      {isArchive ? <>
        <button className={'nav-item kind-docs'+(filters?.none?' selected':'')} onClick={()=>filter({all:true})}><FileText size={15}/> 저장된 문서 <span className="pill-count">{o?.totalSavedDocumentCount??'–'}</span></button>
        {/* '자동 저장' 항목은 뺐어요: 직접 저장(MANUAL) API가 없어 모든 문서가 자동 저장이라 '저장된 문서'와 목록이 같아요. */}
        <button className={'nav-item kind-scraps'+(filters?.tab==='scraps'?' selected':'')} onClick={()=>filter({tab:'scraps'})}><Bookmark size={15}/> 내가 스크랩한 문장 <span className="sidebar-num">{o?.scrappedSentenceCount??''}</span></button>
        <button className={'nav-item kind-policies'+(filters?.tab==='policies'?' selected':'')} onClick={()=>filter({tab:'policies'})}><GitCompare size={15}/> 정책 변경</button>
        <div className="sidebar-label side-section">주제별 폴더</div>
        {(o?.folders||[]).map(f=><button key={f.folderId} className={'nav-item folder-item'+(filters?.folderId===f.folderId?' selected':'')} onClick={()=>filter({folderId:f.folderId})}><span className={'tiny-square '+(CATEGORY_COLOR[f.category]||'blue')}/>{f.folderName}<span className="sidebar-num">{f.documentCount}</span></button>)}
        <div className="sidebar-label side-section">출처 유형</div>
        {SOURCE_TYPES.map(([code,label])=><button key={code} className={'nav-item filter-side'+(filters?.type===code?' selected':'')} onClick={()=>filter({type:code})}><span className="tiny-outline"/>{label}</button>)}
      </> : <>
        <NavLink to="/archive" className="nav-item"><Folder size={15}/> 출처 보관함 <span className="pill-count">{o?.totalSavedDocumentCount??'–'}</span></NavLink>
        <div className="sidebar-label side-section recent-label">리서치 기록{recents.length>0&&<button className="recent-clear" onClick={deleteAll}>전체 삭제</button>}</div>
        {recents.length?recents.map(r=><div key={r.taskId} className="recent-item">
          <button className={'nav-item'+(r.taskId===currentTask?' selected':'')} onClick={()=>nav('/research?taskId='+r.taskId)}><FileText size={15}/> <span style={{overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap',minWidth:0}} title={r.question}>{r.question}</span></button>
          <button className="recent-del" onClick={()=>deleteRecent(r)} aria-label={`'${r.question}' 기록 삭제`} title="기록에서 삭제"><X size={13}/></button>
        </div>)
        :<p className="sidebar-empty">아직 리서치 기록이 없어요.</p>}
      </>}
      </div>
    </aside>}
    <div className="app-pane">
      <header className="app-topbar">{bare?wordmark:<div className="breadcrumb">워크스페이스 <span>/</span> {crumb?<><button className="crumb-link" onClick={()=>nav('/archive')}>출처 보관함</button> <span>/</span> <strong>{crumb}</strong></>:<strong>{isArchive?'출처 보관함':'리서치 결과'}</strong>}</div>}
        <div className="profile-shell"><button className="profile-pill" onClick={()=>setProfileOpen(!profileOpen)}>Profile <ChevronDown size={13}/></button><button className="avatar" onClick={()=>setProfileOpen(!profileOpen)}>{initials}</button>
          {profileShown&&<div className={'profile-menu'+(profileClosing?' is-closing':'')}><span>{email||'내 프로필'}</span>
            <div className="theme-pick"><small>화면 테마</small><div className="segmented" role="radiogroup" aria-label="화면 테마">{[['system','자동',Monitor],['light','라이트',Sun],['dark','다크',Moon]].map(([v,l,Icon])=><button key={v} role="radio" aria-checked={theme===v} className={theme===v?'active':''} onClick={()=>{setTheme(v);setThemeState(v)}}><Icon size={13}/>{l}</button>)}</div></div><button onClick={leave}><LogOut size={15}/> 로그아웃</button></div>}
        </div>
      </header>
      {children}
    </div>
  </div>;
}
export function SectionTitle({ children, suffix }){return <div className="section-title"><h3>{children}</h3>{suffix&&<span>{suffix}</span>}</div>}
export function StateBadge({label,tone='muted'}){return <span className={'state-badge '+tone}>{label}</span>}
// 작업 화면 맨 위 네이비 배너. aside는 오른쪽에 붙는 요약 상자, children은 제목 아래 내용(검색창 · 단계 표시 등)
export function PageHero({eyebrow,title,desc,aside,children}){return <section className="page-hero"><div className="hero-main">{eyebrow&&<span className="hero-eyebrow">{eyebrow}</span>}<h1>{title}</h1>{desc&&<p className="hero-desc">{desc}</p>}{children}</div>{aside&&<div className="hero-aside">{aside}</div>}</section>}
