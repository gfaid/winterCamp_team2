// 담아 둔 질문 화면에서 읽고 쓰는 값. 누가 무엇을 할 수 있는지는 DB 권한(RLS)이 정한다.
import type { QuestionSource } from '@/contracts/types';
import { supabase } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type Question = {
  id: string;
  text: string;
  source: QuestionSource;
  status: 'pending' | 'asked';
  answerNote: string;
  authorId: string | null;
  authorName: string;
  /** AI 질문의 근거가 된 과거 진료. 예: "3월 20일 C병원" */
  evidenceLabel: string | null;
};

export async function fetchQuestions(patientId: string): Promise<Question[]> {
  const { data, error } = await supabase
    .from('questions')
    .select(
      `id, text, source, status, answer_note, author_id, evidence_label,
       author:profiles!questions_author_id_fkey(display_name)`,
    )
    .eq('patient_id', patientId)
    .in('status', ['pending', 'asked'])
    .order('created_at', { ascending: true });
  if (error) throw new Error('질문을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');

  return data.map((q) => ({
    id: q.id,
    text: q.text,
    source: q.source as QuestionSource,
    status: q.status as Question['status'],
    answerNote: q.answer_note,
    authorId: q.author_id,
    authorName: q.author?.display_name ?? '',
    evidenceLabel: q.evidence_label,
  }));
}

export async function fetchDisplayName(userId: string): Promise<string> {
  const { data } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', userId)
    .maybeSingle();
  return data?.display_name ?? '';
}

type QuestionUpdate = Database['public']['Tables']['questions']['Update'];

/** 환자 본인만: 물어봄으로 바꾸기, 답변 메모 저장 */
export async function updateMyQuestion(
  questionId: string,
  changes: Pick<QuestionUpdate, 'status' | 'answer_note'>,
): Promise<void> {
  const { data, error } = await supabase
    .from('questions')
    .update(changes)
    .eq('id', questionId)
    .select('id');
  if (error || data.length === 0) throw new Error('저장하지 못했어요. 다시 눌러 주세요.');
}
