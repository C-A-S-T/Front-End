// 백엔드 API 공통 호출 모듈
// - 개발(npm run dev) 중에는 같은 주소의 /api 로 보내고 vite.config.js 프록시가 백엔드로 전달합니다.
// - 배포 빌드에서는 백엔드 주소로 직접 보냅니다. .env 의 VITE_API_BASE_URL 로 바꿀 수 있습니다.
// - 모든 응답은 { isSuccess, code, message, timestamp, result } 형태이고, 성공하면 result만 돌려줍니다.
// - 로그인 토큰이 있으면 Authorization: Bearer <토큰> 헤더를 자동으로 붙입니다.

export const BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? '' : 'https://cast-server.duckdns.org')).replace(/\/$/, '');

const SESSION_KEY = 'cast-session';

export class ApiError extends Error {
  constructor(message, { status, code } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// ── 로그인 세션(토큰) 보관 ──────────────────────────────
// '로그인 상태 유지'를 체크하면 localStorage(브라우저를 꺼도 유지), 아니면 sessionStorage(탭을 닫으면 삭제)
export function getSession() {
  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = store.getItem(SESSION_KEY);
      if (!raw) continue;
      const s = JSON.parse(raw);
      if (s.expiresAt && Date.now() > s.expiresAt) { store.removeItem(SESSION_KEY); continue; }
      return s;
    } catch { /* 저장소 접근 불가 */ }
  }
  return null;
}

export function saveSession(auth, remember) {
  const session = {
    userId: auth.userId,
    email: auth.email,
    accessToken: auth.accessToken,
    expiresAt: Date.now() + (auth.expiresIn || 3600) * 1000,
  };
  clearSession();
  try { (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* 저장 불가 */ }
  return session;
}

export function clearSession() {
  try { sessionStorage.removeItem(SESSION_KEY); localStorage.removeItem(SESSION_KEY); } catch { /* 저장 불가 */ }
}

// ── 요청 ────────────────────────────────────────────
// path: '/api/v1/...'  query: { page: 0, keyword: '...' } (값이 비어 있으면 빠짐)
export async function request(path, { method = 'GET', body, query, auth = true } = {}) {
  const url = new URL(BASE_URL + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const session = auth ? getSession() : null;
  if (session) headers.Authorization = `Bearer ${session.accessToken}`;

  let res;
  try {
    res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 네트워크 상태를 확인해 주세요.', { status: 0 });
  }

  let data = null;
  try { data = await res.json(); } catch { /* 본문 없음 */ }

  if (!res.ok || data?.isSuccess === false) {
    // 로그인이 필요한 API에서 401이 오면 토큰이 만료된 것이므로 세션을 지우고 앱에 알립니다.
    if (res.status === 401 && auth) {
      clearSession();
      window.dispatchEvent(new Event('cast:unauthorized'));
    }
    throw new ApiError(data?.message || `요청에 실패했습니다. (${res.status})`, { status: res.status, code: data?.code });
  }
  return data?.result;
}
