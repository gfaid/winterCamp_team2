import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useSession } from '@/adapters/session';
import { Loading, Screen } from '@/ui';
import { colors } from '@/ui/theme';
import { ToastHost } from '@/ui/Toast';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1 } } });

export default function RootLayout() {
  const session = useSession();
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        {session === undefined ? (
          <Screen centered>
            <Loading label="여는 중이에요" />
          </Screen>
        ) : (
          <Stack
            // 다른 사람으로 로그인하면 앞사람의 목록이 남지 않게 새로 만든다.
            key={session?.user.id ?? 'signed-out'}
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          >
            <Stack.Protected guard={session !== null}>
              <Stack.Screen name="index" />
              <Stack.Screen name="scan" options={{ gestureEnabled: false }} />
              <Stack.Screen name="registered" />
              <Stack.Screen name="prescription/[id]" />
            </Stack.Protected>
            <Stack.Protected guard={session === null}>
              <Stack.Screen name="sign-in" />
            </Stack.Protected>
          </Stack>
        )}
        <ToastHost />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
