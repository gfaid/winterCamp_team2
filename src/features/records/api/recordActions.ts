// 요약 상세 화면에서 하는 일: 확인, 설명, 녹음, 질문 담기, 삭제
import { callFunction } from '@/lib/callFunction';
import { supabase } from '@/lib/supabase';

const AUDIO_URL_SECONDS = 600; // 서명된 임시 주소가 유효한 시간

export async function retrySummary(visitId: string): Promise<void> {
  await callFunction('summarize-visit', { visitId });
}

export async function explainSentence(sentenceId: string): Promise<string> {
  const data = await callFunction<{ explanation: string }>('explain-sentence', { sentenceId });
  return data.explanation;
}

export async function createAudioUrl(audioPath: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from('recordings')
    .createSignedUrl(audioPath, AUDIO_URL_SECONDS);
  if (error) throw new Error('녹음을 불러오지 못했어요.');
  return data.signedUrl;
}

export async function confirmMedication(
  id: string,
  changes: { name?: string; dosage?: string; instruction?: string },
): Promise<void> {
  const { data, error } = await supabase
    .from('visit_medications')
    .update({ ...changes, confirmed: true })
    .eq('id', id)
    .select('id');
  if (error || data.length === 0) throw new Error('저장하지 못했어요. 다시 눌러 주세요.');
}

export async function confirmNextVisit(visitId: string, date: string): Promise<void> {
  const { data, error } = await supabase
    .from('visit_summaries')
    .update({ next_visit_date: date, next_visit_confirmed: true })
    .eq('visit_id', visitId)
    .select('visit_id');
  if (error || data.length === 0) throw new Error('저장하지 못했어요. 다시 눌러 주세요.');
}

export async function addQuestion(input: {
  patientId: string;
  userId: string;
  /** 요약 화면에서 담을 때만 넣는다. */
  visitId?: string;
  text: string;
}): Promise<void> {
  const isOwner = input.patientId === input.userId;
  const { data, error } = await supabase
    .from('questions')
    .insert({
      patient_id: input.patientId,
      author_id: input.userId,
      source: isOwner ? 'patient' : 'guardian',
      visit_id: input.visitId,
      text: input.text,
    })
    .select('id')
    .single();
  if (error) throw new Error('질문을 담지 못했어요. 다시 눌러 주세요.');

  // 보호자가 담으면 환자에게 알린다. 알림이 실패해도 질문은 남는다.
  if (!isOwner) {
    await callFunction('notify', { type: 'question_added', questionId: data.id }).catch(() => {});
  }
}

export async function deleteData(target: 'audio' | 'visit', visitId: string): Promise<void> {
  await callFunction('delete-data', { target, visitId });
}
