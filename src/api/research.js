import { request } from './client';

// 리서치 시작: POST /api/research-tasks { question } → { queryId, taskId }
export const startResearch = question => request('/api/research-tasks', { method: 'POST', body: { question } });

// AI 리서치 결과 API (로그인 필요)
// 결과: { taskId, queryId, status(PENDING|RUNNING|COMPLETED|CANCELED|FAILED), currentStep, previewSummary, answer, summary }
export const getResearchTask = taskId => request(`/api/research-tasks/${taskId}`);

// 근거 원문: { taskId, claims: [{ claimId, claimContent, verificationStatus, evidences: [...] }] }
export const getResearchEvidences = taskId => request(`/api/research-tasks/${taskId}/evidences`);
