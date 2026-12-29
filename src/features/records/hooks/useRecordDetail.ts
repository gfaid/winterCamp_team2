// 기록을 읽고, 요약이 끝나는 순간을 Realtime으로 알아챈다.
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

import { fetchRecordDetail } from '../api/recordDetail';

const POLL_MS = 5000; // Realtime을 놓쳐도 확인할 수 있게 하는 보조 간격

export function useRecordDetail(visitId: string, userId: string | null) {
  const query = useQuery({
    queryKey: ['record', visitId, userId],
    queryFn: () => fetchRecordDetail(visitId, userId ?? ''),
    enabled: userId !== null,
    refetchInterval: (q) => (q.state.data?.status === 'processing' ? POLL_MS : false),
  });
  const { refetch } = query;

  useEffect(() => {
    const channel = supabase
      .channel(`visit-${visitId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'visits', filter: `id=eq.${visitId}` },
        () => void refetch(),
      )
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [visitId, refetch]);

  return query;
}
