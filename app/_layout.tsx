import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { signOut } from '@/features/account/auth';
import { useAccountStatus } from '@/features/account/session';
import { useNotificationSetup } from '@/features/notifications/useNotificationSetup';
import { NETWORK_MESSAGE } from '@/lib/errorMessage';
// 백그라운드 지오펜스 작업은 앱이 켜질 때 등록돼야 한다 (파트1).
import '@/features/visit/arrival/task';
import { queryClient } from '@/lib/queryClient';
import { Button, colors, ErrorState, fontSize, Loading, Screen } from '@/ui';

function RootNavigator() {
  const { status, userId, retry } = useAccountStatus();
  useNotificationSetup(userId, status === 'ready');

  if (status === 'loading') return <Loading />;
  if (status === 'error') {
    return (
      <Screen>
        <ErrorState message={NETWORK_MESSAGE} onRetry={retry} />
        <Button label="로그아웃" variant="secondary" onPress={() => userId && void signOut(userId)} />
      </Screen>
    );
  }
  return (
    <Stack
      screenOptions={{
        headerTitleStyle: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
        headerBackTitle: '뒤로',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={status === 'ready'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="hospitals/index" options={{ title: '병원과 도착 알림' }} />
        <Stack.Screen name="visit/[visitId]" options={{ title: '진료' }} />
        <Stack.Screen name="records/index" options={{ title: '진료 기록' }} />
        <Stack.Screen name="records/[visitId]" options={{ title: '진료 요약' }} />
        <Stack.Screen name="questions/index" options={{ title: '담아 둔 질문' }} />
        <Stack.Screen name="family/index" options={{ title: '가족' }} />
        <Stack.Screen name="family/connect/[userId]" options={{ title: '가족 연결하기' }} />
        <Stack.Screen name="family/link/[linkId]" options={{ title: '가족 연결 요청' }} />
        <Stack.Screen name="settings/index" options={{ title: '설정' }} />
        <Stack.Screen name="settings/notifications" options={{ title: '알림' }} />
        <Stack.Screen name="settings/health" options={{ title: '건강 정보' }} />
        <Stack.Screen name="settings/delete-account" options={{ title: '계정 지우기' }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'onboarding'}>
        <Stack.Screen name="(auth)/onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)/signup" options={{ title: '가입하기' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <RootNavigator />
    </QueryClientProvider>
  );
}
