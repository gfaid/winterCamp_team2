import { useMutation, useQuery } from '@tanstack/react-query';

import { unwrap } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { demoDb } from '@b/lib/db';

import { type CalendarEvent, mergeEvents } from './events';

export const eventsKey = ['events'] as const;
const refresh = () => queryClient.invalidateQueries({ queryKey: eventsKey });

/** 직접 넣은 일정, 요약에서 온 다음 진료일, 받은 진료를 함께 읽는다. */
export function useEvents(userId: string | null) {
  return useQuery({
    queryKey: [...eventsKey, userId],
    enabled: userId !== null,
    queryFn: async () => {
      const [plans, visits, saved] = await Promise.all([
        unwrap(
          demoDb
            .from('appointments')
            .select('id, kind, title, hospital_id, starts_at')
            .eq('user_id', userId!),
        ),
        unwrap(
          supabase
            .from('visits')
            .select(
              `id, status, hospital_id, department, started_at, created_at, hospitals(name),
               visit_summaries(next_visit_date, next_visit_confirmed)`,
            )
            .eq('patient_id', userId!)
            .in('status', ['done', 'processing', 'failed']),
        ),
        unwrap(
          supabase.from('user_hospitals').select('hospitals(id, name)').eq('user_id', userId!),
        ),
      ]);
      const names = new Map<string, string>();
      for (const row of saved) if (row.hospitals) names.set(row.hospitals.id, row.hospitals.name);
      for (const visit of visits) {
        if (visit.hospital_id && visit.hospitals)
          names.set(visit.hospital_id, visit.hospitals.name);
      }
      const hospitals = [...names].map(([id, name]) => ({ id, name }));

      // 내 병원에서 지웠거나 등록하지 않은 병원의 일정도 이름을 보인다.
      const missing = plans.flatMap(({ hospital_id: id }) => (id && !names.has(id) ? [id] : []));
      if (missing.length > 0) {
        const rows = await unwrap(supabase.from('hospitals').select('id, name').in('id', missing));
        for (const row of rows) names.set(row.id, row.name);
      }

      const events: CalendarEvent[] = plans.map((plan) => {
        const at = new Date(plan.starts_at);
        return {
          id: plan.id,
          kind: plan.kind,
          from: 'plan',
          day: today(at),
          at,
          title: plan.title,
          hospitalId: plan.hospital_id,
          hospitalName: plan.hospital_id ? (names.get(plan.hospital_id) ?? null) : null,
          visitId: null,
          confirmed: true,
        };
      });
      for (const visit of visits) {
        const at = new Date(visit.started_at ?? visit.created_at);
        const place = {
          hospitalId: visit.hospital_id,
          hospitalName: visit.hospitals?.name ?? null,
          visitId: visit.id,
        };
        events.push({
          ...place,
          id: `past-${visit.id}`,
          kind: 'visit',
          from: 'past',
          day: today(at),
          at,
          title: visit.department ? `${visit.department} 진료` : '받은 진료',
          confirmed: true,
        });
        const next = visit.visit_summaries;
        if (next?.next_visit_date) {
          events.push({
            ...place,
            id: `next-${visit.id}`,
            kind: 'visit',
            from: 'next',
            day: next.next_visit_date,
            at: null,
            title: '다음 진료',
            confirmed: next.next_visit_confirmed,
          });
        }
      }
      return { events: mergeEvents(events), hospitals };
    },
  });
}

export type EventDraft = {
  kind: 'visit' | 'test';
  title: string;
  hospitalId: string | null;
  at: Date;
};

export function useAddEvent(patientId: string | null) {
  return useMutation({
    mutationFn: async (draft: EventDraft) => {
      await unwrap(
        demoDb.from('appointments').insert({
          user_id: patientId!,
          kind: draft.kind,
          title: draft.title,
          hospital_id: draft.hospitalId,
          starts_at: draft.at.toISOString(),
        }),
      );
    },
    onSettled: refresh,
  });
}

export function useDeleteEvent() {
  return useMutation({
    mutationFn: async (id: string) => {
      await unwrap(demoDb.from('appointments').delete().eq('id', id));
    },
    onSettled: refresh,
  });
}
