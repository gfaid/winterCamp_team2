import { useQuery } from '@tanstack/react-query';

import { notificationsKey, pathFromData } from '@/features/notifications/api';
import { unwrap } from '@/lib/errorMessage';
import { supabase } from '@/lib/supabase';

export type SafetyNotice = {
  id: string;
  visitId: string;
  patientId: string;
  /** 같은 확인으로 본인과 보호자에게 간 알림은 만든 시각이 같다. */
  createdAt: string;
};

/** 아직 읽지 않은 처방 확인 알림 가운데 가장 새것. 알림이 오면 Realtime이 다시 읽게 한다. */
export function useSafetyAlert(userId: string | null): SafetyNotice | null {
  const { data } = useQuery({
    queryKey: [...notificationsKey, 'safety', userId],
    enabled: userId !== null,
    queryFn: async () => {
      const row = await unwrap(
        supabase
          .from('notifications')
          .select('id, data, created_at')
          .eq('type', 'prescription_check')
          .is('read_at', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      );
      const visitId = row && pathFromData(row.data)?.split('/').at(-1);
      if (!row || !visitId) return null;
      const visit = await unwrap(
        supabase.from('visits').select('patient_id').eq('id', visitId).maybeSingle(),
      );
      return (
        visit && { id: row.id, visitId, patientId: visit.patient_id, createdAt: row.created_at }
      );
    },
  });
  return data ?? null;
}
