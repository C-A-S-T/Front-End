import { useCallback, useEffect, useRef, useState } from 'react';

// API를 불러와 { data, error, loading, reload } 로 돌려주는 훅
// deps가 바뀌면 다시 불러오고, 늦게 도착한 이전 응답은 무시합니다.
// 'cast:archive-change' 이벤트(스크랩 추가·해제 등)가 오면 자동으로 새로고침합니다.
export function useApi(fn, deps = [], { refreshOnChange = true } = {}) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const load = useCallback(() => {
    const id = ++seq.current;
    setState(s => ({ ...s, loading: true, error: null }));
    fn().then(
      data => { if (id === seq.current) setState({ data, error: null, loading: false }); },
      error => { if (id === seq.current) setState(s => ({ data: s.data, error, loading: false })); },
    );
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!refreshOnChange) return;
    window.addEventListener('cast:archive-change', load);
    return () => window.removeEventListener('cast:archive-change', load);
  }, [load, refreshOnChange]);

  return { ...state, reload: load };
}

// 스크랩 추가·해제처럼 보관함 내용이 바뀌었을 때 호출 → 화면 곳곳의 개수가 다시 불러와짐
export const notifyArchiveChange = () => window.dispatchEvent(new Event('cast:archive-change'));
