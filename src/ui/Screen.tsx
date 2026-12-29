import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing } from './theme';

type Props = {
  /** Section을 쌓는다. */
  children: ReactNode;
  /** 스크롤되지 않고 아래에 고정되는 영역(주요 버튼) */
  footer?: ReactNode;
  /** 스크롤되지 않고 위에 고정되는 영역 */
  header?: ReactNode;
  /** 위쪽 제목 줄이 없는 화면에서 켠다. */
  safeTop?: boolean;
};

export function Screen({ children, footer, header, safeTop }: Props) {
  return (
    <SafeAreaView
      style={styles.outer}
      edges={safeTop ? ['top', 'bottom', 'left', 'right'] : ['bottom', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {header ? <View style={styles.header}>{header}</View> : null}
        <ScrollView
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topCap} />
          {children}
          <View style={styles.bottomCap} />
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const GAP = 10;
const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.surface },
  fill: { flex: 1, backgroundColor: colors.background },
  header: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.surface,
  },
  content: { flexGrow: 1, gap: GAP },
  // 첫 구역의 위쪽과 마지막 구역의 아래쪽은 둥글지 않게 흰 바탕으로 이어 준다.
  topCap: {
    height: radius.lg,
    marginBottom: -(radius.lg + GAP),
    backgroundColor: colors.surface,
    zIndex: -1,
  },
  bottomCap: {
    flexGrow: 1,
    minHeight: radius.lg + GAP,
    marginTop: -(radius.lg + GAP),
    backgroundColor: colors.surface,
    zIndex: -1,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: 12,
    paddingBottom: spacing.md,
    gap: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
    backgroundColor: colors.surface,
  },
});
