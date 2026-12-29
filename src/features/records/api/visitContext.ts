// 진료 중에 파트1이 부르는 "지금까지의 맥락": 담아 둔 질문 + 최근 진료 5건
import type { QuestionSource, VisitContext } from '@/contracts/types';
import { supabase } from '@/lib/supabase';

const RECENT_VISIT_LIMIT = 5;

async function fetchPendingQuestions(patientId: string): Promise<VisitContext['pendingQuestions']> {
  const { data, error } = await supabase
    .from('questions')
    .select('id, text, source')
    .eq('patient_id', patientId)
    .eq('status', 'pending')
    .order('created_at', { ascending: true }); // 오래된 순
  if (error) throw new Error('담아 둔 질문을 불러오지 못했어요');

  const questions = data.map((q) => ({ ...q, source: q.source as QuestionSource }));
  // 사람이 담은 질문이 먼저, AI 질문은 뒤로 (각 묶음 안에서는 오래된 순 유지)
  return [
    ...questions.filter((q) => q.source !== 'ai'),
    ...questions.filter((q) => q.source === 'ai'),
  ];
}

async function fetchRecentVisits(patientId: string): Promise<VisitContext['recentVisits']> {
  // 병원 이름과 요약 문장까지 한 번의 요청으로 가져와 빠르게 끝낸다.
  const { data, error } = await supabase
    .from('visits')
    .select('id, started_at, created_at, hospitals(name), summary_sentences(ord, text)')
    .eq('patient_id', patientId)
    .eq('status', 'done') // 요약이 끝난 진료만
    .order('created_at', { ascending: false })
    .order('ord', { referencedTable: 'summary_sentences', ascending: true })
    .limit(RECENT_VISIT_LIMIT);
  if (error) throw new Error('지난 진료를 불러오지 못했어요');

  return data.map((visit) => ({
    visitId: visit.id,
    date: visit.started_at ?? visit.created_at,
    hospitalName: visit.hospitals?.name ?? null,
    sentences: visit.summary_sentences.map((s) => s.text),
  }));
}

export async function getVisitContext(patientId: string): Promise<VisitContext> {
  // 두 요청을 동시에 보낸다.
  const [pendingQuestions, recentVisits] = await Promise.all([
    fetchPendingQuestions(patientId),
    fetchRecentVisits(patientId),
  ]);
  return { pendingQuestions, recentVisits };
}
