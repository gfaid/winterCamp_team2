import { type Href, usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { markRead } from '@/features/notifications/api';
import { supabase } from '@/lib/supabase';
import { AppText, colors, Pill, radius, shadow } from '@/ui';
import { useVisiting } from '@b/profile/profile';

type News = { id: string; type: string; body: string; path: string | null };

/** 저절로 사라져도 "받은 알림"에 남는다. */
const SHOW_MS = 15_000;

/** 앱을 켜 둔 동안 새로 온 내 알림. 화면을 덮지 않고 아래로 민다. (데모B의 PhonePushes 자리) */
export function PhonePushes() {
  const router = useRouter();
  const pathname = usePathname();
  const { userId } = useSession();
  // 피보호자 프로필에서는 남의 알림이므로 띄우지 않는다.
  const visiting = useVisiting() !== null;
  const [news, setNews] = useState<(News & { userId: string }) | null>(null);

  useEffect(() => {
    if (!userId || visiting) return;
    let timer: ReturnType<typeof setTimeout>;
    const channel = supabase
      .channel(`news:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        ({ new: row }) => {
          // 처방 확인은 SafetyAlert가 따로 띄운다.
          if (row.type === 'prescription_check') return;
          const { id, type, body, data } = row;
          setNews({ id, type, body, path: data?.path ?? null, userId });
          clearTimeout(timer);
          timer = setTimeout(() => setNews(null), SHOW_MS);
        },
      )
      .subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [userId, visiting]);

  // 진료를 녹음하는 동안이나, 알림이 가리키는 화면을 이미 보고 있을 때는 띄우지 않는다.
  if (!news || news.userId !== userId) return null;
  if (pathname.startsWith('/visit/') || pathname === news.path) return null;
  const open = () => {
    setNews(null);
    if (news.path) router.push(news.path as Href);
    void markRead(news.id);
  };
  return (
    <View style={styles.banner} accessibilityLiveRegion="polite">
      <AppText variant="caption" style={styles.muted}>
        새 알림
      </AppText>
      <AppText bold style={styles.text}>
        {news.body}
      </AppText>
      <View style={styles.actions}>
        <Pill variant="neutral" label="열기" accessibilityLabel="새 알림 열기" onPress={open} />
        <Pill label="닫기" accessibilityLabel="새 알림 닫기" onPress={() => setNews(null)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    margin: 8,
    borderRadius: radius.lg,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 4,
    backgroundColor: colors.text,
    ...shadow.card,
  },
  text: { color: colors.surface },
  muted: { color: colors.divider },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
