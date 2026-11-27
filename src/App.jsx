import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import Login from './pages/Login';
import SignupTerms from './pages/SignupTerms';
import SignupAccount from './pages/SignupAccount';
import SignupComplete from './pages/SignupComplete';
import Main from './pages/Main';
import ResearchLive from './pages/ResearchLive';
import ResearchProgress from './pages/ResearchProgress';
import SourceArchive from './pages/SourceArchive';
import SourceDetail from './pages/SourceDetail';
import { getSession } from './api/auth';

// 로그인하지 않았으면 로그인 화면으로 보내고, 로그인 후 원래 가려던 화면으로 돌아오게 합니다.
function RequireAuth({ children }) {
  const location = useLocation();
  if (!getSession()) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return children;
}

// /research?taskId=7 → 서버의 리서치 진행·결과 화면, taskId가 없으면 새 리서치 시작 화면
function ResearchRoute() {
  const [params] = useSearchParams();
  const taskId = params.get('taskId');
  return taskId ? <ResearchLive key={taskId} taskId={taskId} /> : <Main />;
}

export default function App() {
  const nav = useNavigate();
  // API 호출 중 토큰이 만료(401)되면 로그인 화면으로 이동
  useEffect(() => {
    const onExpired = () => nav('/login', { replace: true, state: { expired: true, from: window.location.pathname + window.location.search } });
    window.addEventListener('cast:unauthorized', onExpired);
    return () => window.removeEventListener('cast:unauthorized', onExpired);
  }, [nav]);

  const guard = el => <RequireAuth>{el}</RequireAuth>;
  return <Routes>
    <Route path="/" element={<Navigate to={getSession() ? '/research' : '/login'} replace />} />
    <Route path="/login" element={<Login />} />
    <Route path="/signup/terms" element={<SignupTerms />} />
    <Route path="/signup/account" element={<SignupAccount />} />
    <Route path="/signup/complete" element={<SignupComplete />} />
    <Route path="/research" element={guard(<ResearchRoute />)} />
    <Route path="/research/progress" element={guard(<ResearchProgress />)} />
    <Route path="/archive" element={guard(<SourceArchive />)} />
    <Route path="/archive/:id" element={guard(<SourceDetail />)} />
    <Route path="*" element={<Navigate to="/login" replace />} />
  </Routes>;
}
