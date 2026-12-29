import { useRouter } from 'expo-router';
import { useState } from 'react';

import { startVisitManually, useSession } from '@/contracts';
import { AppText, Button, Notice, Screen } from '@/ui';

/** 임시 화면(0단계). 파트3이 홈 화면으로 바꾼다. 진료 시작 버튼은 계약의 startVisitManually()를 쓴다. */
export default function HomeTab() {
  const router = useRouter();
  const { displayName } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const start = async () => {
    setBusy(true);
    setError(false);
    try {
      const { visitId } = await startVisitManually();
      router.push({ pathname: '/visit/[visitId]', params: { visitId } });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <AppText variant="title">{displayName}님, 안녕하세요</AppText>
      {error ? (
        <Notice tone="danger" message="진료를 시작하지 못했어요. 인터넷 연결을 확인해 주세요." />
      ) : null}
      <Button label="진료 시작" loading={busy} onPress={() => void start()} />
      <Button
        label="병원과 도착 알림"
        variant="secondary"
        onPress={() => router.push('/hospitals')}
      />
    </Screen>
  );
}
