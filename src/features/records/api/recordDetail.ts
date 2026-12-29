// 요약 상세 화면에 필요한 값을 읽는다. 무엇이 보이는지는 DB 권한(RLS)이 정한다.
import { supabase } from '@/lib/supabase';

export type Sentence = {
  id: string;
  text: string;
  segmentSeqs: number[];
  startMs: number | null;
  endMs: number | null;
  explanation: string | null;
};

export type Medication = {
  id: string;
  name: string;
  dosage: string;
  instruction: string;
  confirmed: boolean;
};

export type RecordDetail = {
  visitId: string;
  patientId: string;
  patientName: string;
  /** 보고 있는 사람이 환자 본인인지 */
  isOwner: boolean;
  status: string;
  date: string;
  hospitalName: string | null;
  department: string;
  consent: string;
  audioPath: string | null;
  audioExpiresAt: string | null;
  /** 녹음 파일이 저장소에 실제로 있는지. 확인하지 못하면 false */
  audioFound: boolean;
  canListen: boolean;
  canAddQuestion: boolean;
  sentences: Sentence[];
  details: { title: string; items: string[] }[];
  medications: Medication[];
  nextVisit: { date: string | null; confirmed: boolean } | null;
};

async function canView(patientId: string, scope: 'audio' | 'questions'): Promise<boolean> {
  const { data } = await supabase.rpc('can_view', { p_patient: patientId, p_scope: scope });
  return data === true;
}

/** 경로가 적혀 있어도 파일이 없을 수 있어 저장소에 직접 물어본다. */
async function hasRecording(audioPath: string): Promise<boolean> {
  const { data } = await supabase.storage
    .from('recordings')
    .exists(audioPath)
    .catch(() => ({ data: false }));
  return data;
}

export async function fetchRecordDetail(visitId: string, userId: string): Promise<RecordDetail> {
  const { data: visit, error } = await supabase
    .from('visits')
    .select(
      `id, patient_id, status, consent, department, started_at, created_at,
       audio_path, audio_expires_at,
       hospitals(name), profiles(display_name),
       visit_summaries(*), summary_sentences(*), visit_medications(*)`,
    )
    .eq('id', visitId)
    .order('ord', { referencedTable: 'summary_sentences' })
    .maybeSingle();
  if (error) throw new Error('기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.');
  if (!visit) throw new Error('볼 수 없는 기록이에요.');

  const isOwner = visit.patient_id === userId;
  const [canListen, canAddQuestion] = isOwner
    ? [true, true]
    : await Promise.all([
        canView(visit.patient_id, 'audio'),
        canView(visit.patient_id, 'questions'),
      ]);
  const audioFound =
    canListen && visit.audio_path !== null && (await hasRecording(visit.audio_path));
  const summary = visit.visit_summaries;

  return {
    visitId: visit.id,
    patientId: visit.patient_id,
    patientName: visit.profiles?.display_name ?? '',
    isOwner,
    status: visit.status,
    date: visit.started_at ?? visit.created_at,
    hospitalName: visit.hospitals?.name ?? null,
    department: visit.department,
    consent: visit.consent,
    audioPath: visit.audio_path,
    audioExpiresAt: visit.audio_expires_at,
    audioFound,
    canListen,
    canAddQuestion,
    sentences: visit.summary_sentences.map((s) => ({
      id: s.id,
      text: s.text,
      segmentSeqs: s.segment_seqs,
      startMs: s.start_ms,
      endMs: s.end_ms,
      explanation: s.explanation,
    })),
    details: [
      { title: '증상', items: summary?.symptoms ?? [] },
      { title: '의사 선생님 소견', items: summary?.findings ?? [] },
      { title: '검사', items: summary?.tests ?? [] },
      { title: '주의할 점', items: summary?.precautions ?? [] },
      { title: '생활 습관', items: summary?.lifestyle ?? [] },
    ].filter((group) => group.items.length > 0),
    medications: visit.visit_medications,
    nextVisit: summary
      ? { date: summary.next_visit_date, confirmed: summary.next_visit_confirmed }
      : null,
  };
}

export type TranscriptLine = { seq: number; speaker: string; text: string };

/** 대화 전문은 본인에게만 보인다 (RLS). */
export async function fetchTranscript(visitId: string): Promise<TranscriptLine[]> {
  const { data, error } = await supabase
    .from('transcript_segments')
    .select('seq, speaker, text')
    .eq('visit_id', visitId)
    .order('seq');
  if (error) throw new Error('대화를 불러오지 못했어요.');
  return data;
}
