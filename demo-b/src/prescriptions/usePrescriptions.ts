import { useMutation, useQuery } from '@tanstack/react-query';

import { unwrap } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';
import { demoDb } from '@b/lib/db';

import { prescriptionsKey } from './keys';
import {
  checkNew,
  dayOf,
  type DrugItem,
  prescribed,
  RECENT_DAYS,
  recentItems,
  sameDrug,
  scheduled,
  shift,
  unknownNames,
} from './safety';

export type Prescription = {
  item: DrugItem;
  instruction: string;
  days: number | null;
  /** 약 시간표에 넣었는지 */
  scheduled: boolean;
  /** 약 시간표에서 먹었다고 표시한 날의 수 */
  takenDays: number;
};
export type PrescribedVisit = {
  visitId: string;
  day: string;
  hospitalName: string | null;
  department: string;
  prescriptions: Prescription[];
};
export type Prescriptions = { visits: PrescribedVisit[]; schedule: DrugItem[] };

/** 진료마다 받은 약, 약 시간표에 있는 약, 먹었다고 표시한 날 */
export function usePrescriptions(patientId: string | null) {
  return useQuery({
    queryKey: [...prescriptionsKey, patientId],
    enabled: patientId !== null,
    queryFn: async (): Promise<Prescriptions> => {
      const [visits, medicines] = await Promise.all([
        unwrap(
          supabase
            .from('visits')
            .select('id, department, hospital_id, started_at, created_at, hospitals(name)')
            .eq('patient_id', patientId!)
            .eq('status', 'done')
            .order('created_at', { ascending: false }),
        ),
        unwrap(demoDb.from('medicines').select('id, name, created_at').eq('user_id', patientId!)),
      ]);
      const [rows, intakes] = await Promise.all([
        visits.length > 0
          ? unwrap(
              demoDb
                .from('visit_medications')
                .select('id, visit_id, name, dosage, instruction, confirmed, days')
                .in(
                  'visit_id',
                  visits.map((visit) => visit.id),
                ),
            )
          : [],
        medicines.length > 0
          ? unwrap(
              demoDb
                .from('medicine_intakes')
                .select('medicine_id, day')
                .in(
                  'medicine_id',
                  medicines.map((medicine) => medicine.id),
                ),
            )
          : [],
      ]);
      return {
        visits: visits.map((visit) => {
          const day = dayOf(new Date(visit.started_at ?? visit.created_at));
          return {
            visitId: visit.id,
            day,
            hospitalName: visit.hospitals?.name ?? null,
            department: visit.department,
            prescriptions: rows
              .filter((row) => row.visit_id === visit.id)
              .map((row) => {
                const item = prescribed({
                  ...row,
                  visitId: visit.id,
                  hospitalId: visit.hospital_id,
                  hospitalName: visit.hospitals?.name ?? null,
                  day,
                });
                const same = medicines.filter((medicine) => sameDrug(medicine.name, row.name));
                const taken = intakes.filter(
                  (intake) =>
                    same.some((medicine) => medicine.id === intake.medicine_id) &&
                    intake.day >= item.from &&
                    intake.day <= item.to,
                );
                return {
                  item,
                  instruction: row.instruction,
                  days: row.days,
                  scheduled: same.length > 0,
                  takenDays: new Set(taken.map((intake) => intake.day)).size,
                };
              }),
          };
        }),
        schedule: medicines.map((medicine) =>
          scheduled({
            id: medicine.id,
            name: medicine.name,
            since: dayOf(new Date(medicine.created_at)),
          }),
        ),
      };
    },
  });
}

const itemsOf = (visit: PrescribedVisit) => visit.prescriptions.map(({ item }) => item);

/** 한 진료의 약을 그 앞 3개월 동안 먹은 약, 먹는 기간이 겹치는 약과 비교한다. */
export function checkVisit(data: Prescriptions, visitId: string) {
  const visit = data.visits.find((item) => item.visitId === visitId);
  if (!visit) return null;
  const fresh = itemsOf(visit);
  const others = [
    ...data.visits.filter((other) => other !== visit).flatMap(itemsOf),
    ...data.schedule,
  ];
  const recent = recentItems(fresh, others, visit.day);
  // 이미 처방에 있는 약을 시간표에 넣은 것은 한 번만 센다.
  const compared = recent.filter(
    (item) =>
      item.visitId !== null ||
      ![...fresh, ...recent].some((other) => other.visitId && sameDrug(other.name, item.name)),
  );
  return {
    visit,
    since: shift(visit.day, -RECENT_DAYS),
    compared,
    findings: checkNew(fresh, recent),
    unknown: unknownNames([...fresh, ...compared]),
  };
}

/** 처방이 바뀌면 처방을 보여 주는 화면을 모두 새로 읽는다. */
const refresh = () =>
  Promise.all(
    [prescriptionsKey, ['records'], ['record'], ['events'], ['home'], ['recordedMedicines']].map(
      (queryKey) => queryClient.invalidateQueries({ queryKey }),
    ),
  );

export type PrescriptionDraft = {
  name: string;
  dosage: string;
  instruction: string;
  days: number | null;
};

/** 고친 사람이 약 봉투를 보고 적은 것이므로 확인한 것으로 둔다. */
export function useSavePrescription(visitId: string) {
  return useMutation({
    mutationFn: async ({ id, ...draft }: PrescriptionDraft & { id?: string }) => {
      const table = demoDb.from('visit_medications');
      const values = { ...draft, confirmed: true };
      await unwrap(
        id ? table.update(values).eq('id', id) : table.insert({ ...values, visit_id: visitId }),
      );
    },
    onSettled: refresh,
  });
}

export function useConfirmPrescription() {
  return useMutation({
    mutationFn: async (id: string) => {
      await unwrap(demoDb.from('visit_medications').update({ confirmed: true }).eq('id', id));
    },
    onSettled: refresh,
  });
}

export function useDeletePrescription() {
  return useMutation({
    mutationFn: async (id: string) => {
      await unwrap(demoDb.from('visit_medications').delete().eq('id', id));
    },
    onSettled: refresh,
  });
}

export function useRegisterVisit(patientId: string) {
  return useMutation({
    mutationFn: async (visit: {
      hospitalId: string | null;
      department: string;
      at: Date;
      medicines: PrescriptionDraft[];
    }) =>
      unwrap(
        demoDb.rpc('register_visit', {
          p_patient: patientId,
          p_hospital: visit.hospitalId,
          p_department: visit.department,
          p_at: visit.at.toISOString(),
          p_medicines: visit.medicines,
        }),
      ),
    onSettled: refresh,
  });
}
