// 질문 상태 바꾸기: 물어봄(asked) / 지움(dismissed)
// 질문은 환자 본인만 고칠 수 있다 (0001_init.sql의 questions_edit 정책).
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

type QuestionUpdate = Database['public']['Tables']['questions']['Update'];

async function updateQuestion(questionId: string, changes: QuestionUpdate): Promise<void> {
  // 권한이 없으면 오류 없이 0건이 바뀌므로, 바뀐 줄을 돌려받아 확인한다.
  const { data, error } = await supabase
    .from('questions')
    .update(changes)
    .eq('id', questionId)
    .select('id');
  if (error || data.length === 0) throw new Error('질문을 바꾸지 못했어요');
}

export async function markQuestionAsked(
  questionId: string,
  visitId: string,
  answerNote?: string,
): Promise<void> {
  await updateQuestion(questionId, {
    status: 'asked',
    visit_id: visitId,
    // 메모를 넘기지 않으면 이미 적어 둔 메모를 지우지 않는다.
    ...(answerNote === undefined ? {} : { answer_note: answerNote }),
  });
}

export async function dismissQuestion(questionId: string): Promise<void> {
  await updateQuestion(questionId, { status: 'dismissed' });
}
