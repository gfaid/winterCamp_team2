import { supabase } from '@/lib/supabase';

import { dismissQuestion, markQuestionAsked } from '../api/questionStatus';
import { getVisitContext } from '../api/visitContext';

jest.mock('@/lib/supabase', () => ({ supabase: { from: jest.fn() } }));

type Result = { data: unknown; error: unknown };

/** supabase의 .select().eq()... 연결을 흉내 내고, 마지막에 result를 돌려준다. */
function fakeQuery(result: Result) {
  const query: Record<string, jest.Mock> & { then?: unknown } = {};
  for (const method of ['select', 'eq', 'order', 'limit', 'update']) {
    query[method] = jest.fn(() => query);
  }
  query.then = (resolve: (value: Result) => unknown) => Promise.resolve(result).then(resolve);
  return query;
}

const from = supabase.from as unknown as jest.Mock;
const useTables = (tables: Record<string, ReturnType<typeof fakeQuery>>) =>
  from.mockImplementation((name: string) => tables[name]);

test('사람이 담은 질문을 먼저 놓고, 진료는 계약 모양으로 바꾼다', async () => {
  useTables({
    questions: fakeQuery({
      data: [
        { id: 'a', text: 'AI 질문', source: 'ai' },
        { id: 'p', text: '내 질문', source: 'patient' },
        { id: 'g', text: '보호자 질문', source: 'guardian' },
      ],
      error: null,
    }),
    visits: fakeQuery({
      data: [
        {
          id: 'v',
          started_at: null,
          created_at: '2026-03-20T00:00:00Z',
          hospitals: null,
          summary_sentences: [{ ord: 1, text: '첫 문장' }],
        },
      ],
      error: null,
    }),
  });

  const context = await getVisitContext('patient');

  expect(context.pendingQuestions.map((q) => q.id)).toEqual(['p', 'g', 'a']);
  expect(context.recentVisits).toEqual([
    { visitId: 'v', date: '2026-03-20T00:00:00Z', hospitalName: null, sentences: ['첫 문장'] },
  ]);
});

test('답변 메모를 넘기지 않으면 기존 메모를 덮어쓰지 않는다', async () => {
  const questions = fakeQuery({ data: [{ id: 'q' }], error: null });
  useTables({ questions });

  await markQuestionAsked('q', 'v');

  expect(questions.update).toHaveBeenCalledWith({ status: 'asked', visit_id: 'v' });
});

test('바뀐 질문이 없으면(권한 없음) 실패로 알린다', async () => {
  useTables({ questions: fakeQuery({ data: [], error: null }) });

  await expect(dismissQuestion('q')).rejects.toThrow('질문을 바꾸지 못했어요');
});
