import { useRouter } from 'expo-router';

import { AppText, Row, Screen, Section } from '@/ui';

import { useVisiting } from './profile';

/** 피보호자 프로필의 내 정보. 로그아웃과 계정 지우기는 본인만 한다. */
export function WardSettings() {
  const router = useRouter();
  const visiting = useVisiting();
  return (
    <Screen>
      <Section flush title={`${visiting?.wardName ?? ''}님의 정보`}>
        <Row
          title="건강 정보"
          caption="앓는 병, 먹는 약, 알레르기"
          accessibilityLabel="건강 정보"
          onPress={() => router.push('/settings/health')}
        />
        <Row title="병원과 도착 알림" onPress={() => router.push('/hospitals')} />
        <Row title="받은 알림 보기" onPress={() => router.push('/settings/notifications')} />
      </Section>
      <Section>
        <AppText tone="muted">
          동의 바꾸기, 로그아웃, 계정 지우기는 본인이 직접 로그인해야 할 수 있어요.
        </AppText>
      </Section>
    </Screen>
  );
}
