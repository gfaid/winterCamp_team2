/** 0단계 가짜 구현. seed.sql의 데모 데이터와 맞춘다. 진짜 구현이 연결되면 해당 함수를 지운다. */
import { useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

import type { Session, VisitContext, Ward } from './types';

const YOUNGSU = '11111111-1111-4111-8111-111111111111';
const MIKYUNG = '22222222-2222-4222-8222-222222222222';
const SOONJA = '33333333-3333-4333-8333-333333333333';
const HANEUL = '44444444-4444-4444-8444-444444444444';

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

const contexts: Record<string, VisitContext> = {
  [SOONJA]: {
    pendingQuestions: [
      {
        id: '80000000-0000-4000-8000-000000000001',
        text: '아침마다 손이 저린데 왜 그럴까요?',
        source: 'patient',
      },
      {
        id: '80000000-0000-4000-8000-000000000002',
        text: '혈당은 언제 다시 검사하나요?',
        source: 'guardian',
      },
    ],
    recentVisits: [
      {
        visitId: '70000000-0000-4000-8000-000000000003',
        date: daysAgo(14),
        hospitalName: '가온내과',
        sentences: ['피검사에서 혈당이 조금 높게 나왔어요.', '단 음료를 줄이고 다시 검사하기로 했어요.'],
      },
      {
        visitId: '70000000-0000-4000-8000-000000000002',
        date: daysAgo(45),
        hospitalName: '나래정형외과',
        sentences: ['오른쪽 무릎이 아파서 엑스레이를 찍었어요.', '하루에 20분씩 천천히 걸어 보자고 하셨어요.'],
      },
      {
        visitId: '70000000-0000-4000-8000-000000000001',
        date: daysAgo(90),
        hospitalName: '가온내과',
        sentences: ['혈압이 조금 높다고 하셨어요.', '음식을 싱겁게 드시는 게 좋다고 하셨어요.'],
      },
    ],
  },
  [HANEUL]: {
    pendingQuestions: [],
    recentVisits: [
      {
        visitId: '70000000-0000-4000-8000-000000000004',
        date: daysAgo(20),
        hospitalName: '다온소아과',
        sentences: ['기침과 콧물 때문에 진료를 받았어요.', '물을 자주 마시고 푹 쉬라고 하셨어요.'],
      },
    ],
  },
};

const closedQuestions = new Set<string>();

// ── 파트2 ──
export async function getVisitContext(patientId: string): Promise<VisitContext> {
  const context = contexts[patientId] ?? { pendingQuestions: [], recentVisits: [] };
  return {
    ...context,
    pendingQuestions: context.pendingQuestions.filter((q) => !closedQuestions.has(q.id)),
  };
}

export async function markQuestionAsked(
  questionId: string,
  _visitId: string,
  _answerNote?: string,
): Promise<void> {
  closedQuestions.add(questionId);
}

export async function dismissQuestion(questionId: string): Promise<void> {
  closedQuestions.add(questionId);
}

// ── 파트3 ──
/** 실제 로그인 세션을 읽기만 한다. 가입, 프로필, 동의는 파트3이 만든다. */
export function useSession(): Session {
  const [session, setSession] = useState<Session>({ userId: null, displayName: '', loading: true });
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      const name = next?.user.user_metadata.display_name;
      setSession({
        userId: next?.user.id ?? null,
        displayName: typeof name === 'string' ? name : '',
        loading: false,
      });
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return session;
}

const wards: Record<string, Ward[]> = {
  [YOUNGSU]: [
    { userId: SOONJA, displayName: '김순자', relation: 'child_of' },
    { userId: HANEUL, displayName: '김하늘', relation: 'parent_of' },
  ],
  [MIKYUNG]: [{ userId: HANEUL, displayName: '김하늘', relation: 'parent_of' }],
};

export function useWards(): Ward[] {
  const { userId } = useSession();
  return userId ? (wards[userId] ?? []) : [];
}
