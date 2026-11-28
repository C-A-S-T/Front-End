import { useMemo, useState } from 'react';
import { getSession } from '../api/client';
import { listResearch } from '../api/research';
import { useApi } from '../api/useApi';
import { DEFAULT_QUESTION } from '../data/demo';

// 리서치 기록
//  - 목록은 서버(GET /api/research-tasks)에서 가져옵니다. 서버에 못 닿으면 이 브라우저에 남긴 기록을 대신 보여 줘요.
//  - 서버에 기록 삭제 API가 없어서, '삭제'는 이 브라우저에서 숨기기만 합니다. (서버의 리서치 결과는 그대로)
// 항목: { taskId, question, title, startedAt }
const MAX = 20;
const who = () => getSession()?.email || 'guest';
const localKey = () => 'cast-recent-' + who();
const hiddenKey = () => 'cast-recent-hidden-' + who();
const read = (k, fb) => { try { return JSON.parse(localStorage.getItem(k)) ?? fb; } catch { return fb; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 저장 불가 */ } };
// 시연용 기본 질문('가상 A 청년월세지원 사업…')으로 시작한 기록은 실제 자료가 없어 뺍니다.
const visible = list => { const hidden = read(hiddenKey(), []); return list.filter(r => r.question !== DEFAULT_QUESTION && !hidden.includes(r.taskId)); };

// 이 브라우저에 남긴 기록 (서버 목록이 없을 때 대신 쓰고, 시작 시각·질문을 바로 알 때도 씀)
export function getRecents() { return visible(read(localKey(), [])); }

export function addRecent(taskId, question) {
  const list = [{ taskId: String(taskId), question, startedAt: new Date().toISOString() }, ...read(localKey(), []).filter(r => r.taskId !== String(taskId))].slice(0, MAX);
  write(localKey(), list);
}

// 서버 기록 목록 훅: { list, loading, hide(taskId), hideAll() }
export function useRecents() {
  const res = useApi(() => listResearch({ page: 0, size: MAX }), [], { refreshOnChange: false });
  // version: 숨김 목록이 바뀔 때마다 올려서 아래 useMemo가 목록을 다시 계산하게 함
  const [version, bump] = useState(0);
  const server = res.data?.items?.map(r => ({ taskId: String(r.taskId), question: r.question || '', title: r.researchTitle || '', status: r.status, startedAt: r.createdAt }));
  const list = useMemo(() => visible(server || (res.error ? read(localKey(), []) : [])), [res.data, res.error, version]); // eslint-disable-line react-hooks/exhaustive-deps
  const hide = ids => { write(hiddenKey(), [...new Set([...read(hiddenKey(), []), ...ids])]); bump(n => n + 1); };
  return { list, loading: res.loading && !res.data, hide: taskId => hide([String(taskId)]), hideAll: () => hide(list.map(r => r.taskId)) };
}
