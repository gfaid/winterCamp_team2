// demo-b/src/medicine/useMedicines.ts 대신 쓴다. 약 시간과 먹은 표시를 휴대폰 안에서 읽고 쓴다.
import { useMutation, useQuery } from '@tanstack/react-query';

import { today } from '@/lib/format';
import { queryClient } from '@/lib/queryClient';
import type { MedicineHistory } from '@b/calendar/medicineDays';
import { buildSlots, type Dose } from '@b/medicine/doses';

import { changeStore, type IntakeMark, newId, readStore } from './store';

export const medicinesKey = ['medicines'] as const;
const refresh = () => queryClient.invalidateQueries({ queryKey: medicinesKey });

/** 오늘 먹을 약과 표시한 것 */
export function useMedicines(userId: string | null) {
  const day = today();
  return useQuery({
    queryKey: [...medicinesKey, userId, day],
    enabled: userId !== null,
    queryFn: async () => {
      const data = await readStore();
      // 먹는 기간이 끝난 약은 시간표에서 빠지고 알리지 않는다. 먹은 기록은 달력에 남는다.
      const medicines = data.medicines.filter(({ ends_on }) => !ends_on || ends_on >= day);
      return {
        medicines,
        slots: buildSlots(
          medicines,
          data.intakes.filter((mark) => mark.day === day),
        ),
      };
    },
  });
}

/** 약 시간을 넣은 날과 지금까지 먹었다고 표시한 것. 달력에 쓴다. */
export function useMedicineHistory(userId: string | null) {
  return useQuery({
    queryKey: [...medicinesKey, 'history', userId],
    enabled: userId !== null,
    queryFn: async (): Promise<MedicineHistory> => {
      const { medicines, intakes } = await readStore();
      return {
        schedule: medicines.map(({ id, name, times, createdOn, course_id, ends_on }) => ({
          id,
          name,
          times,
          from: createdOn,
          to: ends_on,
          courseId: course_id,
        })),
        intakes,
      };
    },
  });
}

/** 먹었다고 표시하거나 되돌린다. */
export function useTakeDoses() {
  return useMutation({
    mutationFn: ({ doses, taken }: { doses: Dose[]; taken: boolean }) => {
      const day = today();
      const marks = doses.map(({ medicine, time }): IntakeMark => ({
        medicineId: medicine.id,
        day,
        time,
      }));
      const same = (a: IntakeMark) => (b: IntakeMark) =>
        a.medicineId === b.medicineId && a.day === b.day && a.time === b.time;
      return changeStore((data) => {
        const rest = data.intakes.filter((mark) => !marks.some(same(mark)));
        return { ...data, intakes: taken ? [...rest, ...marks] : rest };
      });
    },
    onSettled: refresh,
  });
}

export type MedicineDraft = {
  name: string;
  memo: string;
  times: string[];
  remind: boolean;
  /** 약 일정에서 고른 약과 먹는 기간 */
  course_id?: string;
  starts_on?: string;
  ends_on?: string;
};

export function useSaveMedicine(_patientId: string) {
  return useMutation({
    mutationFn: ({ id, ...draft }: MedicineDraft & { id?: string }) =>
      changeStore((data) => ({
        ...data,
        medicines: id
          ? data.medicines.map((medicine) =>
              medicine.id === id ? { ...medicine, ...draft } : medicine,
            )
          : [...data.medicines, { ...draft, id: newId(), createdOn: today() }],
      })),
    onSettled: refresh,
  });
}

export function useDeleteMedicine() {
  return useMutation({
    mutationFn: (id: string) =>
      changeStore((data) => ({
        ...data,
        medicines: data.medicines.filter((medicine) => medicine.id !== id),
        intakes: data.intakes.filter((mark) => mark.medicineId !== id),
      })),
    onSettled: refresh,
  });
}
