// 타임라인에 필요한 값을 읽는다. 누구의 기록을 볼 수 있는지는 DB 권한(RLS)이 정한다.
import { supabase } from '@/lib/supabase';

import { periodStart, searchPattern, type TimelineFilters } from '../model/filters';

export type TimelineItem = {
  visitId: string;
  date: string;
  status: string;
  hospitalName: string | null;
  department: string;
  firstSentence: string | null;
};

// 요약이 끝났거나, 정리 중이거나, 다시 시도할 수 있는 진료만 보인다.
const SHOWN_STATUSES = ['done', 'processing', 'failed'];
const LOAD_ERROR = '기록을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';

export async function fetchTimeline(
  patientId: string,
  filters: TimelineFilters,
  limit: number,
): Promise<TimelineItem[]> {
  const search = filters.search.trim();
  // 검색할 때는 "맞는 문장이 있는 진료"만 남기는 조건(match)을 따로 붙인다.
  // 그래야 화면에 보일 첫 문장은 검색과 상관없이 그대로 가져온다.
  const match = search ? ', match:summary_sentences!inner(id)' : '';

  let query = supabase
    .from('visits')
    .select(
      `id, status, department, started_at, created_at,
       hospitals(name), summary_sentences(ord, text)${match}`,
    )
    .eq('patient_id', patientId)
    .in('status', SHOWN_STATUSES)
    .order('created_at', { ascending: false })
    .order('ord', { referencedTable: 'summary_sentences' })
    .limit(1, { referencedTable: 'summary_sentences' })
    .limit(limit);

  if (search) query = query.ilike('match.text', searchPattern(search));
  if (filters.hospitalId) query = query.eq('hospital_id', filters.hospitalId);
  const since = periodStart(filters.period);
  if (since) query = query.gte('created_at', since);

  const { data, error } = await query.returns<
    {
      id: string;
      status: string;
      department: string;
      started_at: string | null;
      created_at: string;
      hospitals: { name: string } | null;
      summary_sentences: { text: string }[];
    }[]
  >();
  if (error) throw new Error(LOAD_ERROR);

  return data.map((visit) => ({
    visitId: visit.id,
    date: visit.started_at ?? visit.created_at,
    status: visit.status,
    hospitalName: visit.hospitals?.name ?? null,
    department: visit.department,
    firstSentence: visit.summary_sentences[0]?.text ?? null,
  }));
}

export type TimelineOwner = {
  name: string;
  /** 기록이 있는 병원 (거르기 버튼용) */
  hospitals: { id: string; name: string }[];
};

export async function fetchTimelineOwner(patientId: string): Promise<TimelineOwner> {
  const [profile, visits] = await Promise.all([
    supabase.from('profiles').select('display_name').eq('id', patientId).maybeSingle(),
    supabase
      .from('visits')
      .select('hospitals(id, name)')
      .eq('patient_id', patientId)
      .in('status', SHOWN_STATUSES),
  ]);
  if (profile.error || visits.error) throw new Error(LOAD_ERROR);

  const hospitals = new Map<string, string>();
  for (const { hospitals: h } of visits.data) {
    if (h) hospitals.set(h.id, h.name);
  }
  return {
    name: profile.data?.display_name ?? '',
    hospitals: [...hospitals].map(([id, name]) => ({ id, name })),
  };
}
