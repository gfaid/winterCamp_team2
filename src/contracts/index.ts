/**
 * 파트 사이의 유일한 통로 (계약 5절).
 * 각 파트는 자기 함수의 연결 줄만 진짜 구현으로 바꾼다.
 */
export type * from './types';

// 파트2 제공
export { getVisitContext } from '@/features/records/api/visitContext';
export { markQuestionAsked, dismissQuestion } from '@/features/records/api/questionStatus';

// 파트1 제공
export async function startVisitManually(_hospitalId?: string): Promise<{ visitId: string }> {
  return { visitId: '70000000-0000-4000-8000-000000000003' };
}

// 파트3 제공
export { useSession } from '@/features/account/session';
export { useWards } from '@/features/family/api';
