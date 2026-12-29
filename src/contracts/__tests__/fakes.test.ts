import { dismissQuestion, getVisitContext, markQuestionAsked } from '../fakes';

const SOONJA = '33333333-3333-4333-8333-333333333333';

test('가짜 구현이 seed의 데이터를 돌려주고, 처리한 질문은 빠진다', async () => {
  const context = await getVisitContext(SOONJA);
  expect(context.pendingQuestions.map((q) => q.source)).toEqual(['patient', 'guardian']);
  expect(context.recentVisits).toHaveLength(3);

  await markQuestionAsked(context.pendingQuestions[0]!.id, 'visit');
  await dismissQuestion(context.pendingQuestions[1]!.id);
  expect((await getVisitContext(SOONJA)).pendingQuestions).toEqual([]);
  expect((await getVisitContext('unknown')).recentVisits).toEqual([]);
});
