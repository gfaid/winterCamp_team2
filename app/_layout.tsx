import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { useSession } from '@/contracts';
// 백그라운드 지오펜스 작업은 앱이 켜질 때 등록돼야 한다 (파트1).
import '@/features/visit/arrival/task';
import { useNotificationNavigation } from '@/lib/notificationNavigation';
import { queryClient } from '@/lib/queryClient';
import { colors, fontSize, Loading } from '@/ui';

function RootNavigator() {
  const { userId, loading } = useSession();
  useNotificationNavigation(!loading && userId !== null);

  if (loading) return <Loading />;
  return (
    <Stack
      screenOptions={{
        headerTitleStyle: { fontSize: fontSize.bodyLarge, fontWeight: '700' },
        headerBackTitle: '뒤로',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={userId !== null}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="hospitals/index" options={{ title: '병원과 도착 알림' }} />
        <Stack.Screen name="visit/[visitId]" options={{ title: '진료' }} />
        <Stack.Screen name="records/index" options={{ title: '진료 기록' }} />
        <Stack.Screen name="records/[visitId]" options={{ title: '진료 요약' }} />
        <Stack.Screen name="questions/index" options={{ title: '담아 둔 질문' }} />
        <Stack.Screen name="family/index" options={{ title: '가족' }} />
        <Stack.Screen name="settings/index" options={{ title: '설정' }} />
      </Stack.Protected>
      <Stack.Protected guard={userId === null}>
        <Stack.Screen name="(auth)/login" options={{ headerShown: false }} />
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
