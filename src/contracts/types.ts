/** 계약 5절의 타입. 바꾸려면 팀 합의가 먼저다. */
export type QuestionSource = 'ai' | 'patient' | 'guardian';

export type VisitContext = {
  /** 사람이 담은 질문 먼저, 오래된 순 */
  pendingQuestions: { id: string; text: string; source: QuestionSource }[];
  /** 최근 5건 */
  recentVisits: {
    visitId: string;
    date: string;
    hospitalName: string | null;
    sentences: string[];
  }[];
};

export type Session = { userId: string | null; displayName: string; loading: boolean };
export type Ward = { userId: string; displayName: string; relation: string };
