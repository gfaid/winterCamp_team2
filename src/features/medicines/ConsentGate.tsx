// 약은 건강 정보라, 선택 동의를 한 사람에게만 화면을 연다.
import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import { useAccountStatus } from '@/features/account/session';
import { AppText, Button, Loading, Screen, Section } from '@/ui';

export function ConsentGate({ children }: { children: ReactNode }) {
  const { account } = useAccountStatus();
  const router = useRouter();
  if (!account) return <Loading />;
  if (account.healthProfileConsent) return children;
  return (
    <Screen
      footer={<Button label="동의하러 가기" onPress={() => router.push('/settings/health')} />}
    >
      <Section title="건강 정보 동의가 필요해요">
        <AppText>먹는 약을 저장하려면 건강 정보 수집에 동의해야 해요.</AppText>
        <AppText>동의를 거두면 저장한 약도 함께 지워요.</AppText>
      </Section>
    </Screen>
  );
}
