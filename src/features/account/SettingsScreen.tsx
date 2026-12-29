import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';

import { enablePush, getPushStatus, type PushStatus } from '@/features/notifications/push';
import { errorMessage } from '@/lib/errorMessage';
import { useRefreshOnFocus } from '@/lib/useRefreshOnFocus';
import { AppText, Art, Button, Notice, Row, Screen, Section } from '@/ui';

import { signOut } from './auth';
import { useSession } from './session';

const PUSH_TEXT: Record<PushStatus, string> = {
  on: '켜져 있어요. 앱을 꺼 두어도 소식을 받아요.',
  off: '꺼져 있어요. 켜면 가족의 진료 요약이 도착했을 때 알려 드려요.',
  blocked: '휴대폰 설정에서 막혀 있어요. 설정에서 CareMate 알림을 켜 주세요.',
  unavailable: '이 기기에서는 받을 수 없어요. 앱 안의 알림 목록에서 볼 수 있어요.',
  not_configured: '아직 준비 중이에요. 앱 안의 알림 목록에서 볼 수 있어요.',
};

function PushCard() {
  const client = useQueryClient();
  useRefreshOnFocus(['push-status']);
  const { data: status } = useQuery({ queryKey: ['push-status'], queryFn: getPushStatus });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enable = async () => {
    setBusy(true);
    setError(null);
    try {
      client.setQueryData(['push-status'], await enablePush(true));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (!status) return null;
  return (
    <Section title="휴대폰 알림">
      <AppText>{PUSH_TEXT[status]}</AppText>
      {error ? <Notice tone="danger" message={error} /> : null}
      {status === 'off' ? (
        <Button label="알림 켜기" loading={busy} onPress={() => void enable()} />
      ) : null}
      {status === 'blocked' ? (
        <Button
          label="휴대폰 설정 열기"
          variant="secondary"
          onPress={() => void Linking.openSettings()}
        />
      ) : null}
    </Section>
  );
}

export function SettingsScreen() {
  const router = useRouter();
  const { userId, displayName } = useSession();
  const [leaving, setLeaving] = useState(false);

  const leave = async () => {
    if (!userId) return;
    setLeaving(true);
    await signOut(userId);
    setLeaving(false);
  };

  return (
    <Screen>
      <Section>
        <View style={styles.person}>
          <Art name="person" size={54} />
          <AppText variant="heading">{displayName}님</AppText>
        </View>
      </Section>
      <PushCard />
      <Section flush>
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
        <Button
          label="로그아웃"
          variant="secondary"
          loading={leaving}
          onPress={() => void leave()}
        />
        <Button
          label="계정 지우기"
          variant="danger"
          onPress={() => router.push('/settings/delete-account')}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 14 },
});
