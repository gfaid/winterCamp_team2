import { type Href, usePathname, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSession } from '@/contracts';
import { markRead } from '@/features/notifications/api';
import { AppText, colors, Pill, radius, shadow } from '@/ui';
import { DEMO_PASSWORD, isDemoAccount } from '@b/home/demoAccounts';
import { openPhoneOf, useVisiting } from '@b/profile/profile';

/** 서버(server/push.js)가 보낸 푸시 */
type Push = {
  id: string;
  userId: string;
  name: string;
  email: string;
  body: string;
  path: string | null;
};
/** 진짜 푸시처럼 저절로 사라진다. 내용은 그 사람의 "받은 알림"에 남는다. */
const SHOW_MS = 15_000;

/**
 * 앱을 켜지 않은 사람의 휴대폰에 온 푸시. 이 화면으로는 다른 사람의 휴대폰을 볼 수 없으니 여기서 보여 준다.
 */
export function PhonePushes() {
  const router = useRouter();
  const pathname = usePathname();
  const { userId } = useSession();
  const visiting = useVisiting();
  const [pushes, setPushes] = useState<Push[]>([]);
  const holder = visiting?.own.user.id ?? userId;

  useEffect(() => {
    const receive = (event: Event) => {
      const push = (event as CustomEvent<Push>).detail;
      // 앱을 켜 둔 사람에게는 앱 안의 알림으로 뜬다.
      if (push.userId === holder) return;
      setPushes((old) => [...old, push]);
      setTimeout(() => setPushes((old) => old.filter((item) => item.id !== push.id)), SHOW_MS);
    };
    window.addEventListener('demo:push', receive);
    return () => window.removeEventListener('demo:push', receive);
  }, [holder]);

  const open = async (push: Push) => {
    setPushes((old) => old.filter((item) => item.id !== push.id));
    // 대신 보던 프로필이 있으면 접고, 그 사람의 휴대폰을 연다.
    if (router.canDismiss()) router.dismissAll();
    if (!(await openPhoneOf(push.email, DEMO_PASSWORD))) return;
    if (push.path) router.push(push.path as Href);
    void markRead(push.id);
  };

  // 진료를 녹음하는 동안에는 가리지 않고, 끝나면 보여 준다.
  if (pathname.startsWith('/visit/')) return null;
  const waiting = pushes.filter((push) => push.userId !== holder);
  // 보호자가 둘이면 같은 푸시가 두 번 오므로 한 장으로 묶고, 가장 새것만 보여 준다.
  const body = waiting.at(-1)?.body;
  const shown = waiting.filter((push) => push.body === body);
  if (shown.length === 0) return null;
  return (
    <View style={[styles.push, visiting && styles.below]} accessibilityLiveRegion="polite">
      <AppText variant="caption" style={styles.muted}>
        앱을 꺼 둔 {shown.map((push) => `${push.name}님`).join(', ')} 휴대폰에 온 푸시
      </AppText>
      <AppText bold style={styles.text}>
        {body}
      </AppText>
      <View style={styles.actions}>
        {shown
          .filter((push) => isDemoAccount(push.email))
          .map((push) => (
            <Pill
              key={push.id}
              variant="neutral"
              label={shown.length > 1 ? `${push.name}님 폰` : '눌러서 열기'}
              accessibilityLabel={`${push.name}님 휴대폰에서 푸시 열기`}
              onPress={() => void open(push)}
            />
          ))}
        <Pill
          label="닫기"
          accessibilityLabel="푸시 닫기"
          onPress={() => setPushes((old) => old.filter((push) => push.body !== body))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  push: {
    position: 'absolute',
    top: 84,
    left: 12,
    right: 12,
    borderRadius: radius.lg,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 4,
    backgroundColor: colors.text,
    ...shadow.card,
  },
  /** 피보호자 프로필에서는 이름 띠만큼 내려 뒤로 버튼을 가리지 않는다. */
  below: { top: 176 },
  text: { color: colors.surface },
  muted: { color: colors.divider },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
