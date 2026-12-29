import { useQuery } from '@tanstack/react-query';

import { unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

import type { RecordItem } from './records';

const LIMIT = 200;
export const recordsKey = ['records'] as const;

export function useRecords(patientId: string | null) {
  return useQuery({
    queryKey: [...recordsKey, patientId],
    enabled: patientId !== null,
    queryFn: async () => {
      const [profile, visits] = await Promise.all([
        unwrap(supabase.from('profiles').select('display_name').eq('id', patientId!).maybeSingle()),
        unwrap(
          supabase
            .from('visits')
            .select(
              `id, status, consent, department, started_at, created_at, hospital_id, audio_path,
               audio_expires_at, hospitals(name), summary_sentences(ord, text),
               visit_summaries(symptoms, findings, tests, precautions, lifestyle),
               visit_medications(name, dosage, instruction, confirmed)`,
            )
            .eq('patient_id', patientId!)
            .in('status', ['done', 'processing', 'failed'])
            .order('created_at', { ascending: false })
            .order('ord', { referencedTable: 'summary_sentences' })
            .limit(LIMIT),
        ),
      ]);
      const records = visits.map((visit): RecordItem => {
        const summary = visit.visit_summaries;
        return {
          visitId: visit.id,
          date: visit.started_at ?? visit.created_at,
          status: visit.status,
          hospitalId: visit.hospital_id,
          hospitalName: visit.hospitals?.name ?? null,
          department: visit.department,
          hasRecording:
            visit.consent === 'granted' &&
            visit.audio_path !== null &&
            (!visit.audio_expires_at || new Date(visit.audio_expires_at) > new Date()),
          sentences: visit.summary_sentences.map((s) => s.text),
          notes: summary
            ? [
                ...summary.symptoms,
                ...summary.findings,
                ...summary.precautions,
                ...summary.lifestyle,
              ]
            : [],
          tests: summary?.tests ?? [],
          medications: visit.visit_medications,
        };
      });
      return { name: profile?.display_name ?? '', records };
    },
  });
}
