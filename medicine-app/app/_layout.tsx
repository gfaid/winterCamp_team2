import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { queryClient } from '@/lib/queryClient';
import { colors, fonts, PageHeader } from '@/ui';
import { DoseReminder } from '@b/medicine/DoseReminder';

import { clearPhotos } from '../src/clearPhotos';

function Screens() {
  const { bottom } = useSafeAreaInsets();
  return (
    // 글자판과 휴대폰 아래쪽 버튼이 화면을 가리지 않게 한다.
    <KeyboardAvoidingView
      behavior={Platform.OS === 'web' ? undefined : 'padding'}
      style={styles.fill}
    >
      <View style={[styles.fill, { paddingBottom: bottom }]}>
        <Stack
          screenOptions={{
            contentStyle: { backgroundColor: colors.background },
            header: ({ options, navigation, back }) => (
              <PageHeader
                title={options.title ?? ''}
                onBack={back ? () => navigation.goBack() : undefined}
              />
            ),
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="medicines/add" options={{ title: '약 추가' }} />
          <Stack.Screen name="medicines/[courseId]" options={{ title: '약 정보' }} />
        </Stack>
        <DoseReminder />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: colors.surface } });

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    [fonts.display]: require('../fonts/Pretendard-ExtraBold.otf'),
    [fonts.regular]: require('../fonts/Pretendard-Medium.otf'),
    [fonts.bold]: require('../fonts/Pretendard-Bold.otf'),
  });
  useEffect(clearPhotos, []);
  // 글꼴을 못 불러와도 기본 글꼴로 앱은 쓸 수 있게 한다.
  if (!fontsLoaded && !fontError) return null;
  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar style="dark" />
      <Screens />
    </QueryClientProvider>
  );
}
