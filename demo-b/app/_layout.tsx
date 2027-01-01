import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { signOut } from '@/features/account/auth';
import { useAccountStatus } from '@/features/account/session';
import { useNotificationSetup } from '@/features/notifications/useNotificationSetup';
import { NETWORK_MESSAGE } from '@/lib/errorMessage';
import { queryClient } from '@/lib/queryClient';
import { Button, colors, ErrorState, fonts, Loading, PageHeader, Screen } from '@/ui';
import { DoseReminder } from '@b/medicine/DoseReminder';
import { SafetyAlert } from '@b/prescriptions/SafetyAlert';
import { useProfile } from '@b/profile/profile';
import { ProfileBar } from '@b/profile/ProfileBar';
import { PhonePushes } from '@b/push/PhonePushes';

const TITLES: Record<string, { title: string; subtitle?: string }> = {
  'hospitals/index': { title: '병원과 도착 알림' },
  'hospitals/[placeId]': { title: '병원' },
  'visit/[visitId]': { title: '진료 녹음' },
  'records/index': { title: '진료 기록' },
  'records/[visitId]': { title: '진료 요약' },
  'ask/index': { title: '기록에 물어보기', subtitle: '지난 진료 요약에서 찾아 드려요' },
  'questions/index': { title: '담아 둔 질문' },
  'prescriptions/index': { title: '처방 내역', subtitle: '진료마다 받은 약이에요' },
  'medicines/add': { title: '약 추가' },
  'medicines/[courseId]': { title: '약 정보' },
  'medicines/try': { title: '기능 확인하기', subtitle: '시험용 예시 약으로 해 봐요' },
  'family/index': { title: '가족' },
  'family/add': { title: '가족 추가' },
  'family/talk': { title: '가족 대화', subtitle: '가족 플랜에 있는 모두가 봐요' },
  'family/plan': { title: '가족 플랜' },
  'family/pricing': { title: '요금제' },
  'family/guardians': { title: '가족 보호자' },
  'settings/index': { title: '내 정보' },
  'settings/notifications': { title: '알림' },
  'settings/health': { title: '내 건강 정보' },
  'settings/delete-account': { title: '계정 지우기' },
};

function RootNavigator() {
  const { status, userId, retry } = useAccountStatus();
  const { switching } = useProfile();
  useNotificationSetup(userId, status === 'ready');
  // 프로필을 바꾸는 동안에는 쌓인 화면을 그대로 두고 덮기만 한다.
  const ready = status === 'ready' || switching;

  if (status === 'loading' && !switching) return <Loading />;
  if (status === 'error' && !switching) {
    return (
      <Screen
        safeTop
        footer={
          <Button
            label="로그아웃"
            variant="secondary"
            onPress={() => userId && void signOut(userId)}
          />
        }
      >
        <ErrorState message={NETWORK_MESSAGE} onRetry={retry} />
      </Screen>
    );
  }
  return (
    <View style={styles.fill}>
      <PhonePushes />
      <ProfileBar />
      <Stack
        screenOptions={{
          contentStyle: { backgroundColor: colors.background },
          header: ({ options, route, navigation, back }) => (
            <PageHeader
              title={options.title ?? ''}
              subtitle={TITLES[route.name]?.subtitle}
              // 녹음 중에는 화면이 뒤로 가기를 숨긴다.
              onBack={
                back && options.headerBackVisible !== false ? () => navigation.goBack() : undefined
              }
            />
          ),
        }}
      >
        <Stack.Protected guard={ready}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="ward" options={{ headerShown: false }} />
          {Object.entries(TITLES).map(([name, { title }]) => (
            <Stack.Screen key={name} name={name} options={{ title }} />
          ))}
        </Stack.Protected>
        <Stack.Protected guard={!ready && status === 'onboarding'}>
          <Stack.Screen name="(auth)/onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!ready && status === 'signedOut'}>
          <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/signup" options={{ title: '가입하기' }} />
        </Stack.Protected>
      </Stack>
      {status === 'ready' && !switching ? (
        <SafetyAlert>
          <DoseReminder />
        </SafetyAlert>
      ) : null}
      {switching ? (
        <View style={[StyleSheet.absoluteFill, styles.cover]}>
          <Loading />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: { backgroundColor: colors.background },
});

declare global {
  /** 데모 페이지가 넣어 준 글꼴 (demo/src/main.js) */
  var __demoFonts: Record<string, string>;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(
    Object.fromEntries(Object.values(fonts).map((name) => [name, globalThis.__demoFonts[name]!])),
  );
  if (!fontsLoaded && !fontError) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <RootNavigator />
    </QueryClientProvider>
  );
}
