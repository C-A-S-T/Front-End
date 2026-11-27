import { AlertTriangle, Loader2, RotateCcw } from 'lucide-react';
// 서버에서 불러오는 중 · 실패 · 빈 목록일 때 보여 줄 안내. 해당하는 게 없으면 아무것도 그리지 않습니다.
export default function LoadState({ loading, error, onRetry, empty }) {
  if (error) return <div className="load-state error" role="alert"><AlertTriangle size={18}/><p>{error.message || '불러오지 못했어요.'}</p>{onRetry&&<button className="soft-mini" onClick={onRetry}><RotateCcw size={12}/> 다시 시도</button>}</div>;
  if (loading) return <div className="load-state" role="status"><Loader2 size={18} className="spin"/><p>불러오는 중…</p></div>;
  if (empty) return <div className="empty-filter">{empty}</div>;
  return null;
}
