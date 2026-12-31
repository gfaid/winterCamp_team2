import { Jua_400Regular } from '@expo-google-fonts/jua/400Regular';
import { NanumGothic_400Regular } from '@expo-google-fonts/nanum-gothic/400Regular';
import { NanumGothic_700Bold } from '@expo-google-fonts/nanum-gothic/700Bold';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { signOut } from '@/features/account/auth';
import { useAccountStatus } from '@/features/account/session';
import { useNotificationSetup } from '@/features/notifications/useNotificationSetup';
import { NETWORK_MESSAGE } from '@/lib/errorMessage';
// 백그라운드 지오펜스 작업은 앱이 켜질 때 등록돼야 한다 (파트1).
import '@/features/visit/arrival/task';
import { queryClient } from '@/lib/queryClient';
import { Button, colors, ErrorState, fonts, headerOptions, Loading, Screen } from '@/ui';

function RootNavigator() {
  const { status, userId, retry } = useAccountStatus();
  useNotificationSetup(userId, status === 'ready');

  if (status === 'loading') return <Loading />;
  if (status === 'error') {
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
    <Stack
      screenOptions={{
        ...headerOptions,
        headerBackTitle: '뒤로',
        headerBackButtonDisplayMode: 'minimal',
        contentStyle: { backgroundColor: colors.surface },
      }}
    >
      <Stack.Protected guard={status === 'ready'}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="hospitals/index" options={{ title: '병원과 도착 알림' }} />
        <Stack.Screen name="visit/[visitId]" options={{ title: '진료 녹음' }} />
        <Stack.Screen name="records/index" options={{ title: '진료기록' }} />
        <Stack.Screen name="records/[visitId]" options={{ title: '진료 요약' }} />
        <Stack.Protected guard={__DEV__}>
          <Stack.Screen name="records/scan-test" options={{ title: '약 글자 읽기 시험' }} />
        </Stack.Protected>
        <Stack.Screen name="questions/index" options={{ title: '담아 둔 질문' }} />
        <Stack.Screen name="medicines/index" options={{ title: '약 일정' }} />
        <Stack.Screen name="medicines/add" options={{ title: '약 추가' }} />
        <Stack.Screen name="medicines/[courseId]" options={{ title: '약 정보' }} />
        <Stack.Screen name="family/index" options={{ title: '가족' }} />
        <Stack.Screen name="family/plan" options={{ title: '가족 플랜' }} />
        <Stack.Screen name="family/share/[linkId]" options={{ title: '공유 설정' }} />
        <Stack.Screen name="family/connect/[userId]" options={{ title: '가족 연결하기' }} />
        <Stack.Screen name="family/link/[linkId]" options={{ title: '가족 연결 요청' }} />
        <Stack.Screen name="settings/index" options={{ title: '설정' }} />
        <Stack.Screen name="settings/notifications" options={{ title: '알림' }} />
        <Stack.Screen name="settings/health" options={{ title: '내 건강 정보' }} />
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
  const [fontsLoaded, fontError] = useFonts({
    [fonts.display]: Jua_400Regular,
    [fonts.regular]: NanumGothic_400Regular,
    [fonts.bold]: NanumGothic_700Bold,
  });
  // 글꼴을 못 불러와도 기본 글꼴로 앱은 쓸 수 있게 한다.
  if (!fontsLoaded && !fontError) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <RootNavigator />
    </QueryClientProvider>
  );
}
