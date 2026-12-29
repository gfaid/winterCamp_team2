/**
 * 파트 사이의 유일한 통로 (계약 5절).
 * 다른 파트의 기능은 여기로만 부른다.
 */
export type * from './types';

// 파트2 제공
export { getVisitContext } from '@/features/records/api/visitContext';
export { markQuestionAsked, dismissQuestion } from '@/features/records/api/questionStatus';

// 파트1 제공
export { startVisitManually } from '@/features/visit/startVisit';

// 파트3 제공
export { useSession } from '@/features/account/session';
export { useWards } from '@/features/family/api';
