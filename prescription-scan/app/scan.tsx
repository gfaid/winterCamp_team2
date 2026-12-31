import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { deps } from '@/adapters';
import type { Prescription } from '@/core/types';
import { PrescriptionScan } from '@/features/PrescriptionScan';

/** 진료 화면에서 열 때는 /scan?visitId=… 로 진료를 함께 넘긴다. */
export default function Scan() {
  const router = useRouter();
  const { visitId } = useLocalSearchParams<{ visitId?: string }>();
  const done = useCallback(
    ({ id }: Prescription) =>
      router.replace({ pathname: '/prescription/[id]', params: { id, saved: '1' } }),
    [router],
  );
  return (
    <PrescriptionScan
      deps={deps}
      visitId={visitId ?? null}
      onDone={done}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
