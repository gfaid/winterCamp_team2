import { useMutation, useQuery } from '@tanstack/react-query';

import { unwrap } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { queryClient } from '@/lib/queryClient';
import type { MedicineHistory } from '@b/calendar/medicineDays';
import { demoDb } from '@b/lib/db';
import { prescriptionsKey } from '@b/prescriptions/keys';

import { buildSlots, type Dose } from './doses';

export const medicinesKey = ['medicines'] as const;
const refresh = () =>
  Promise.all([
    queryClient.invalidateQueries({ queryKey: medicinesKey }),
    queryClient.invalidateQueries({ queryKey: prescriptionsKey }),
  ]);

/** 그 사람이 오늘 먹을 약과 표시한 것. 보호자는 피보호자의 것도 읽는다. */
export function useMedicines(userId: string | null) {
  const day = today();
  return useQuery({
    queryKey: [...medicinesKey, userId, day],
    enabled: userId !== null,
    queryFn: async () => {
      const [all, intakes] = await Promise.all([
        unwrap(
          demoDb
            .from('medicines')
            .select('id, name, memo, times, remind, course_id, ends_on')
            .eq('user_id', userId!)
            .order('created_at'),
        ),
        // 볼 수 있는 다른 사람의 것이 섞여도 buildSlots가 이 사람의 약만 고른다.
        unwrap(demoDb.from('medicine_intakes').select('medicine_id, time').eq('day', day)),
      ]);
      // 먹는 기간이 끝난 약은 시간표에서 빠지고 알리지 않는다. 먹은 기록은 달력에 남는다.
      const medicines = all.filter(({ ends_on }) => !ends_on || ends_on >= day);
      return {
        medicines,
        slots: buildSlots(
          medicines,
          intakes.map((row) => ({ medicineId: row.medicine_id, time: row.time })),
        ),
      };
    },
  });
}

/** 약 시간표에 넣은 날과 지금까지 먹었다고 표시한 것. 달력에 쓴다. */
export function useMedicineHistory(userId: string | null) {
  return useQuery({
    queryKey: [...medicinesKey, 'history', userId],
    enabled: userId !== null,
    queryFn: async (): Promise<MedicineHistory> => {
      const medicines = await unwrap(
        demoDb
          .from('medicines')
          .select('id, name, times, created_at, course_id, ends_on')
          .eq('user_id', userId!)
          .order('created_at'),
      );
      const intakes =
        medicines.length > 0
          ? await unwrap(
              demoDb
                .from('medicine_intakes')
                .select('medicine_id, day, time')
                .in(
                  'medicine_id',
                  medicines.map((medicine) => medicine.id),
                ),
            )
          : [];
      return {
        schedule: medicines.map(({ created_at, course_id, ends_on, ...medicine }) => ({
          ...medicine,
          from: today(new Date(created_at)),
          to: ends_on,
          courseId: course_id,
        })),
        intakes: intakes.map(({ medicine_id, ...mark }) => ({ medicineId: medicine_id, ...mark })),
      };
    },
  });
}

/** 먹었다고 표시하거나 되돌린다. */
export function useTakeDoses() {
  return useMutation({
    mutationFn: async ({ doses, taken }: { doses: Dose[]; taken: boolean }) => {
      const day = today();
      if (taken) {
        await unwrap(
          demoDb.from('medicine_intakes').upsert(
            doses.map((dose) => ({ medicine_id: dose.medicine.id, day, time: dose.time })),
            { ignoreDuplicates: true },
          ),
        );
        return;
      }
      for (const dose of doses) {
        await unwrap(
          demoDb
            .from('medicine_intakes')
            .delete()
            .eq('medicine_id', dose.medicine.id)
            .eq('day', day)
            .eq('time', dose.time),
        );
      }
    },
    onSettled: refresh,
  });
}

export type MedicineDraft = {
  name: string;
  memo: string;
  times: string[];
  remind: boolean;
  /** 약 일정에서 고른 약이면 그 약과 먹는 기간 */
  course_id?: string;
  starts_on?: string;
  ends_on?: string;
};

export function useSaveMedicine(patientId: string) {
  return useMutation({
    mutationFn: async ({ id, ...draft }: MedicineDraft & { id?: string }) => {
      const table = demoDb.from('medicines');
      await unwrap(
        id ? table.update(draft).eq('id', id) : table.insert({ ...draft, user_id: patientId }),
      );
    },
    onSettled: refresh,
  });
}

export function useDeleteMedicine() {
  return useMutation({
    mutationFn: async (id: string) => {
      await unwrap(demoDb.from('medicines').delete().eq('id', id));
    },
    onSettled: refresh,
  });
}
