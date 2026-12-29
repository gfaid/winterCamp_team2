// 질문 목록. 가족이 추가하면 바로 보이도록 Realtime을 함께 듣는다.
import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { supabase } from '@/lib/supabase';

import { fetchDisplayName, fetchQuestions } from '../api/questions';

export function useQuestions(patientId: string | null) {
  const list = useQuery({
    queryKey: ['questions', patientId],
    queryFn: () => fetchQuestions(patientId ?? ''),
    enabled: patientId !== null,
  });
  const name = useQuery({
    queryKey: ['displayName', patientId],
    queryFn: () => fetchDisplayName(patientId ?? ''),
    enabled: patientId !== null,
  });
  const { refetch } = list;
  useRefreshOnFocus(['questions', patientId]);

  useEffect(() => {
    if (patientId === null) return;
    // 같은 화면이 탭과 일반 경로에 함께 열릴 수 있어 채널 이름을 겹치지 않게 한다.
    const channel = supabase
      .channel(`questions-${patientId}-${Math.random()}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'questions', filter: `patient_id=eq.${patientId}` },
        () => void refetch(),
      )
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [patientId, refetch]);

  return { list, patientName: name.data ?? '' };
}
