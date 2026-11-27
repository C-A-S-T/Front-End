import { request } from './client';

// 정책 비교 API (로그인 필요)
// GET /api/v1/policy-comparisons/{policyKey}
//  → { policyKey, policyTitle, previousDocumentKey, currentDocumentKey, reviewStatus, humanApproved,
//      sourceProvenanceVerified, warning, totalItems, items: [ComparisonItem] }
// AI 서버에 그때그때 물어보는 API라서 AI가 꺼져 있으면 503, 시간이 지나면 504, AI 응답 오류는 502가 옵니다.
export const getPolicyComparison = policyKey => request(`/api/v1/policy-comparisons/${encodeURIComponent(policyKey)}`);

// 서버가 지원하는 정책 키. 지금은 서울 청년 월세 하나뿐이에요. (늘어나면 여기에 추가)
export const COMPARISON_POLICIES = [
  { key: 'seoul-youth-rent', title: '서울 청년 월세 지원' },
];

// 비교 API 실패 원인을 사용자에게 보여 줄 문장으로
export function comparisonErrorMessage(error) {
  switch (error?.status) {
    case 404: return '이 정책은 아직 항목별 비교를 지원하지 않아요.';
    case 502: return 'AI 서버의 비교 결과를 받지 못했어요. 잠시 후 다시 시도해 주세요.';
    case 503: return 'AI 서버가 지금 응답하지 않아요. 잠시 후 다시 시도해 주세요.';
    case 504: return 'AI 서버의 응답이 너무 늦어요. 잠시 후 다시 시도해 주세요.';
    default: return error?.message || '비교 결과를 불러오지 못했어요.';
  }
}

// 변경 유형 → [표시 이름, 색]. 서버 값이 여기에 없으면 원래 값을 그대로 보여 줍니다.
const CHANGE_TYPE = {
  ADDED: ['추가', 'success'], NEW: ['추가', 'success'], CREATED: ['추가', 'success'],
  REMOVED: ['삭제', 'danger'], DELETED: ['삭제', 'danger'],
  MODIFIED: ['변경', 'warning'], CHANGED: ['변경', 'warning'], UPDATED: ['변경', 'warning'],
  UNCHANGED: ['변경 없음', 'muted'], SAME: ['변경 없음', 'muted'], NO_CHANGE: ['변경 없음', 'muted'],
};
export const changeType = t => CHANGE_TYPE[String(t || '').toUpperCase()] || [t || '확인 필요', 'muted'];

// 검토 상태 → 표시 이름
const REVIEW = {
  REVIEW_REQUIRED: '검토 필요', PENDING_REVIEW: '검토 필요',
  APPROVED: '검토 완료', REVIEWED: '검토 완료', REJECTED: '반려',
};
export const reviewLabel = s => REVIEW[String(s || '').toUpperCase()] || s || '검토 필요';

// 이전 값 · 현재 값은 문자열 · 숫자 · 배열 · 객체 무엇이든 올 수 있어 읽기 좋은 글로 바꿉니다.
export function formatValue(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'boolean') return v ? '예' : '아니오';
  if (typeof v === 'number') return v.toLocaleString('ko-KR');
  if (Array.isArray(v)) return v.map(formatValue).filter(Boolean).join(', ');
  if (typeof v === 'object') return Object.entries(v).map(([k, x]) => `${k}: ${formatValue(x) || '–'}`).join('\n');
  return String(v);
}
