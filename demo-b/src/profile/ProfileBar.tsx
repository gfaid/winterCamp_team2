import { usePathname, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Art, colors, Pill } from '@/ui';

import { useVisiting } from './profile';

/** 누구의 프로필인지 늘 보이게 하는 띠. 진료를 녹음하는 동안에는 나가는 버튼을 숨긴다. */
export function ProfileBar() {
  const router = useRouter();
  const pathname = usePathname();
  const visiting = useVisiting();
  if (!visiting) return null;
  return (
    <View style={styles.bar}>
      <Art name="person" size={36} />
      <AppText bold style={styles.name}>
        {visiting.wardName}님 프로필
      </AppText>
      {pathname.startsWith('/visit/') ? null : (
        <Pill icon="back" label="내 프로필로" onPress={() => router.dismissAll()} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    minHeight: 60,
    backgroundColor: colors.selected,
  },
  name: { flex: 1 },
});
