import { getSession } from '../api/client';
import { DEFAULT_QUESTION } from '../data/demo';

// 내가 시작한 실제 리서치 기록 (서버에 '기록 목록' API가 아직 없어서 이 브라우저에 계정별로 저장)
// 항목: { taskId, question, startedAt }
const MAX = 20;
const key = () => 'cast-recent-' + (getSession()?.email || 'guest');

export function getRecents() {
  // 시연용 기본 질문('가상 A 청년월세지원 사업…')으로 시작한 기록은 실제 자료가 없어 목록에서 뺍니다.
  try { return (JSON.parse(localStorage.getItem(key())) || []).filter(r => r.question !== DEFAULT_QUESTION); } catch { return []; }
}

export function addRecent(taskId, question) {
  const list = [{ taskId: String(taskId), question, startedAt: new Date().toISOString() }, ...getRecents().filter(r => r.taskId !== String(taskId))].slice(0, MAX);
  try { localStorage.setItem(key(), JSON.stringify(list)); } catch { /* 저장 못 해도 화면은 동작 */ }
}

// 기록에서 지우기 (이 브라우저의 목록에서만 빠지고, 서버의 리서치 결과는 그대로 남아요)
export function removeRecent(taskId) {
  const list = getRecents().filter(r => r.taskId !== String(taskId));
  try { localStorage.setItem(key(), JSON.stringify(list)); } catch { /* 저장 불가 */ }
  return list;
}

export function clearRecents() {
  try { localStorage.removeItem(key()); } catch { /* 저장 불가 */ }
  return [];
}
