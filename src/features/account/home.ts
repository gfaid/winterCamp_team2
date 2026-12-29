import { useQuery } from '@tanstack/react-query';

import type { Ward } from '@/contracts/types';
import { unwrap } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export type LatestVisit = {
  visitId: string;
  date: string;
  hospitalName: string | null;
  firstSentence: string | null;
};
export type HomeData = {
  nextVisit: { visitId: string; date: string; confirmed: boolean } | null;
  questionCount: number;
  latest: LatestVisit | null;
  wards: { userId: string; displayName: string; latest: LatestVisit | null }[];
};

async function latestVisit(patientId: string): Promise<LatestVisit | null> {
  const visit = await unwrap(
    supabase.from('visits').select('id, created_at, hospitals(name), summary_sentences(text, ord)')
      .eq('patient_id', patientId).eq('status', 'done')
      .order('created_at', { ascending: false })
      .order('ord', { referencedTable: 'summary_sentences' }).limit(1).maybeSingle(),
  );
  return (
    visit && {
      visitId: visit.id,
      date: visit.created_at,
      hospitalName: visit.hospitals?.name ?? null,
      firstSentence: visit.summary_sentences[0]?.text ?? null,
    }
  );
}

export const homeKey = ['home'] as const;

export function useHome(userId: string | null, wards: Ward[]) {
  return useQuery({
    queryKey: [...homeKey, userId, wards.map((w) => w.userId)],
    enabled: userId !== null,
    queryFn: async (): Promise<HomeData> => {
      const [next, questions, latest, wardVisits] = await Promise.all([
        unwrap(
          supabase.from('visit_summaries').select('visit_id, next_visit_date, next_visit_confirmed, visits!inner(patient_id)')
            .eq('visits.patient_id', userId!).gte('next_visit_date', today())
            .order('next_visit_date').limit(1).maybeSingle(),
        ),
        supabase.from('questions').select('id', { count: 'exact', head: true })
          .eq('patient_id', userId!).eq('status', 'pending'),
        latestVisit(userId!),
        Promise.all(wards.map((ward) => latestVisit(ward.userId))),
      ]);
      if (questions.error) throw questions.error;
      return {
        nextVisit: next?.next_visit_date
          ? { visitId: next.visit_id, date: next.next_visit_date, confirmed: next.next_visit_confirmed }
          : null,
        questionCount: questions.count ?? 0,
        latest,
        wards: wards.map((ward, i) => ({ ...ward, latest: wardVisits[i] ?? null })),
      };
    },
  });
}
