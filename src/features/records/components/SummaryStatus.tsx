// 요약이 아직 없는 상태: 정리 중, 실패, 진료 중
import { useMutation } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { AppText, Button, ErrorState, Loading } from '@/ui';

import { retrySummary } from '../api/recordActions';

const STUCK_AFTER_MS = 3 * 60 * 1000; // 이보다 오래 걸리면 다시 요청할 수 있게 한다

export function SummaryStatus({
  visitId,
  status,
  isOwner,
  onRetried,
}: {
  visitId: string;
  status: string;
  isOwner: boolean;
  onRetried: () => void;
}) {
  const [stuck, setStuck] = useState(false);
  const retry = useMutation({ mutationFn: () => retrySummary(visitId), onSuccess: onRetried });

  useEffect(() => {
    if (status !== 'processing') return;
    const timer = setTimeout(() => setStuck(true), STUCK_AFTER_MS);
    return () => clearTimeout(timer);
  }, [status]);

  if (status !== 'processing' && status !== 'failed') {
    return <ErrorState message="진료가 아직 끝나지 않았어요." />;
  }
  return (
    <>
      {status === 'processing' ? (
        <Loading message="내용을 정리하고 있어요" />
      ) : (
        <ErrorState message="내용을 정리하지 못했어요." />
      )}
      {isOwner && (status === 'failed' || stuck) ? (
        <Button label="다시 시도" loading={retry.isPending} onPress={() => retry.mutate()} />
      ) : null}
      {retry.error ? <AppText tone="danger">{retry.error.message}</AppText> : null}
    </>
  );
}
