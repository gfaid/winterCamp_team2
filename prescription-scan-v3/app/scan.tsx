import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { deps } from '@/adapters';
import type { Prescription } from '@/core/types';
import { PrescriptionScan } from '@/features/PrescriptionScan';
import { showToast } from '@/ui/Toast';

/** 진료 화면에서 열 때는 /scan?visitId=… 로 진료를 함께 넘긴다. */
export default function Scan() {
  const router = useRouter();
  const { visitId } = useLocalSearchParams<{ visitId?: string }>();
  const done = useCallback(
    ({ id, medicines }: Prescription) => {
      showToast(`약 ${medicines.length}개를 진료 기록에 등록할게요`);
      router.replace({ pathname: '/registered', params: { id } });
    },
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
