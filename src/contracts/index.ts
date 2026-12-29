/**
 * 파트 사이의 유일한 통로 (계약 5절).
 * 각 파트는 자기 함수의 연결 줄만 진짜 구현으로 바꾼다.
 */
export type * from './types';

// 파트2 제공
export { getVisitContext, markQuestionAsked, dismissQuestion } from './fakes';

// 파트1 제공
export { startVisitManually } from '@/features/visit/startVisit';

// 파트3 제공
export { useSession, useWards } from './fakes';
