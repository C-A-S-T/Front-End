import { request } from './client';

// 출처보관함 API (모두 로그인 필요). page는 0부터 시작합니다.

// 개요: 저장 문서 수, 스크랩 수, 폴더 목록 등
export const getOverview = () => request('/api/v1/sources/overview');

// 저장 문서 목록  { folderId, keyword, sourceType, saveMethod, page, size }
export const getDocuments = (query = {}) => request('/api/v1/sources/documents', { query });
export const getDocument = savedSourceId => request(`/api/v1/sources/documents/${savedSourceId}`);

// 스크랩 문장  { keyword, verificationStatus, sourceType, folderId, page, size }
export const getScraps = (query = {}) => request('/api/v1/sources/scraps', { query });
export const addScrap = evidenceId => request('/api/v1/sources/scraps', { method: 'POST', body: { evidenceId } });
export const removeScrap = scrapId => request(`/api/v1/sources/scraps/${scrapId}`, { method: 'DELETE' });

// 정책 변경  { keyword, requiresRecheck, page, size }
export const getPolicyChanges = (query = {}) => request('/api/v1/sources/policy-changes', { query });
export const getPolicyChange = policyChangeId => request(`/api/v1/sources/policy-changes/${policyChangeId}`);

// ── 서버 값 → 화면 표시용 ───────────────────────────────
export const SOURCE_TYPES = [
  ['GOVERNMENT', '정부자료'], ['REPORT', '보고서'], ['PAPER', '논문'],
  ['OFFICIAL_STATISTICS', '공식통계'], ['NEWS', '뉴스기사'], ['OTHER', '기타'],
];
export const SOURCE_TYPE_LABEL = Object.fromEntries(SOURCE_TYPES);

export const RELIABILITY = { HIGH: ['높음', 'success'], MEDIUM: ['보통', 'warning'], LOW: ['낮음', 'danger'] };

export const SAVE_METHOD_LABEL = { AUTO: '자동 저장', MANUAL: '직접 저장' };

// 폴더 색: 카테고리별 고정
export const CATEGORY_COLOR = { HOUSING: 'blue', GOV_SUPPORT: 'green', EDUCATION: 'gold' };
export const CATEGORY_LABEL = { HOUSING: '청약·주거', GOV_SUPPORT: '정부 지원정책', EDUCATION: '교육' };

// 검증 결과: [표시 이름, 색(tone)]
export const VERIFICATION = {
  SUPPORTED: ['근거 확인', 'success'],
  CONTRADICTED: ['근거와 충돌', 'danger'],
  PARTIAL: ['부분 확인', 'warning'],
  INSUFFICIENT: ['근거 부족', 'muted'],
  IN_PROGRESS: ['검증 중', 'muted'],
};
export const verification = status => VERIFICATION[status] || ['알 수 없음', 'muted'];

export const RELATION_LABEL = { SUPPORTS: '뒷받침', CONTRADICTS: '반박', NEUTRAL: '관련' };

// '2026-11-14T08:30:00Z' 또는 '2026-10-15' → '2026.11.14'
export function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

// 원문 URL을 새 탭으로 엽니다.
export function openUrl(url) {
  if (url) window.open(url, '_blank', 'noopener');
  else window.alert('이 문서에는 연결된 원문 주소가 없어요.');
}

// 인용문: “문장” — 문서 제목, 발행 기관 (발행일)
export function citeDocument(doc, quote) {
  const tail = [doc.sourceName, doc.publishedAt && formatDate(doc.publishedAt) + ' 발행'].filter(Boolean).join(', ');
  return `${quote ? `“${quote}” — ` : ''}${doc.documentTitle}${tail ? ', ' + tail : ''}${doc.sourceUrl ? ' ' + doc.sourceUrl : ''}`;
}

// 문서 메모 저장: PATCH { memo } (최대 1000자, 빈 문자열이면 삭제) → { savedSourceId, memo }
export const updateMemo = (savedSourceId, memo) => request(`/api/v1/sources/documents/${savedSourceId}/memo`, { method: 'PATCH', body: { memo: memo.trim() ? memo : null } });
