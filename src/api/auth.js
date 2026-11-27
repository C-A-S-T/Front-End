import { clearSession, request, saveSession } from './client';

// POST /api/v1/auth/login → { userId, email, accessToken, tokenType, expiresIn }
export async function login(email, password, remember = false) {
  const result = await request('/api/v1/auth/login', { method: 'POST', body: { email, password }, auth: false });
  return saveSession(result, remember);
}

// POST /api/v1/auth/signup (가입만 하고, 로그인은 로그인 화면에서 따로 합니다)
export function signup(email, password) {
  return request('/api/v1/auth/signup', { method: 'POST', body: { email, password }, auth: false });
}

export function logout() {
  clearSession();
}

export { getSession } from './client';
