import { useMutation, useQuery } from '@tanstack/react-query';

import { useSession } from '@/contracts';
import { unwrap } from '@/lib/errorMessage';
import { today } from '@/lib/format';
import { queryClient } from '@/lib/queryClient';
import { demoDb } from '@b/lib/db';

import { buildSlots, type Dose } from './doses';

export const medicinesKey = ['medicines'] as const;
const refresh = () => queryClient.invalidateQueries({ queryKey: medicinesKey });

/** 오늘 먹을 약과 표시한 것 */
export function useMedicines() {
  const { userId } = useSession();
  const day = today();
  return useQuery({
    queryKey: [...medicinesKey, userId, day],
    enabled: userId !== null,
    queryFn: async () => {
      const [medicines, intakes] = await Promise.all([
        unwrap(
          demoDb.from('medicines').select('id, name, memo, times, remind').order('created_at'),
        ),
        unwrap(demoDb.from('medicine_intakes').select('medicine_id, time').eq('day', day)),
      ]);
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

export type MedicineDraft = { name: string; memo: string; times: string[]; remind: boolean };

export function useSaveMedicine() {
  return useMutation({
    mutationFn: async ({ id, ...draft }: MedicineDraft & { id?: string }) => {
      const table = demoDb.from('medicines');
      await unwrap(id ? table.update(draft).eq('id', id) : table.insert(draft));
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
