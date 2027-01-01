// 함께 먹으면 안 되는 약이 나왔을 때 화면을 덮는 경고창. 닫기 전에는 뒤의 화면을 누를 수 없다.
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppText, Button, colors, Notice, radius, spacing } from '@/ui';

import type { NewCourse } from './course';

type Props = {
  warnings: NewCourse[];
  onClose: () => void;
  children: ReactNode;
};

export function WarningPopup({ warnings, onClose, children }: Props) {
  const open = warnings.length > 0;
  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        aria-hidden={open}
        importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
      >
        {children}
      </View>
      {open ? (
        <View style={styles.cover}>
          <View style={[StyleSheet.absoluteFill, styles.shade]} />
          <View role="alertdialog" aria-modal aria-label="약 경고" style={styles.box}>
            <AppText variant="key" tone="danger" accessibilityLiveRegion="assertive">
              ⚠ 함께 먹으면 안 되는 약이 있어요
            </AppText>
            <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
              {warnings.map((course, i) => (
                <View key={i} style={styles.item}>
                  <AppText bold variant="bodyLarge">
                    {course.name}
                  </AppText>
                  <Notice tone="danger" message={course.warning} />
                </View>
              ))}
              <AppText bold>먹기 전에 의사나 약사에게 확인하세요.</AppText>
            </ScrollView>
            <Button label="내용 보기" onPress={onClose} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  cover: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  shade: { backgroundColor: colors.text, opacity: 0.55 },
  box: {
    maxHeight: '90%',
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.xl,
    backgroundColor: colors.surface,
  },
  scroll: { flexGrow: 0 },
  list: { gap: spacing.md },
  item: { gap: spacing.sm },
});
