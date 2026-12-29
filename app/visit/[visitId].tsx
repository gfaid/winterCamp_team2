import { useQuery } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

import { startVisitManually, useSession } from '@/contracts';
import { retryPendingUploads } from '@/features/visit/finish';
import { VisitSession } from '@/features/visit/VisitSession';
import { supabase } from '@/lib/supabase';
import { EmptyState, ErrorState, Loading, Screen } from '@/ui';

/** 도착 알림으로 들어온 경우(visitId = "new") 진료를 만들고 그 화면으로 바꾼다. */
function NewVisit({ hospitalId }: { hospitalId?: string }) {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  const started = useRef(false);

  const create = useCallback(async () => {
    setFailed(false);
    try {
      const { visitId } = await startVisitManually(hospitalId);
      router.replace({ pathname: '/visit/[visitId]', params: { visitId } });
    } catch {
      setFailed(true);
    }
  }, [hospitalId, router]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  }, [create]);

  return (
    <Screen>
      {failed ? (
        <ErrorState
          message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요."
          onRetry={() => void create()}
        />
      ) : (
        <Loading message="진료를 준비하고 있어요" />
      )}
    </Screen>
  );
}

function ExistingVisit({ visitId }: { visitId: string }) {
  const { userId } = useSession();
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['visit', visitId],
    queryFn: async () => {
      const { data: visit, error } = await supabase
        .from('visits')
        .select('id, patient_id, status, consent, started_at, manual_note')
        .eq('id', visitId)
        .maybeSingle();
      if (error) throw error;
      return visit;
    },
  });

  useEffect(() => {
    if (userId) void retryPendingUploads(userId).catch(() => undefined);
  }, [userId]);

  if (isPending) return <Loading />;
  // 진료 중 네트워크가 끊겨도 이미 불러온 화면은 유지한다.
  if (data === undefined && isError) {
    return (
      <Screen>
        <ErrorState
          message="진료를 불러오지 못했어요. 인터넷 연결을 확인해 주세요."
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }
  if (!data || data.patient_id !== userId) {
    return (
      <Screen>
        <EmptyState title="진료를 찾을 수 없어요" />
      </Screen>
    );
  }
  if (data.status !== 'arrived' && data.status !== 'in_progress') {
    return <Redirect href={{ pathname: '/records/[visitId]', params: { visitId } }} />;
  }
  return <VisitSession key={data.id} visit={data} onChanged={refetch} />;
}

export default function VisitScreen() {
  const { visitId, hospitalId } = useLocalSearchParams<{ visitId: string; hospitalId?: string }>();
  if (visitId === 'new') return <NewVisit hospitalId={hospitalId} />;
  return <ExistingVisit visitId={visitId} />;
}
