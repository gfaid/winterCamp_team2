import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, pageGlow, shadow, spacing } from './theme';

type Props = {
  /** Section을 쌓는다. */
  children: ReactNode;
  /** 스크롤되지 않고 아래에 고정되는 영역(주요 버튼) */
  footer?: ReactNode;
  /** 스크롤되지 않고 위에 고정되는 영역 */
  header?: ReactNode;
  /** 위쪽 제목 줄이 없는 화면에서 켠다. */
  safeTop?: boolean;
  /** 화면 맨 위까지 채우는 그림. 함께 스크롤된다. */
  hero?: ReactNode;
  /** 대화처럼 아래가 최신인 화면. 이 값이 바뀔 때마다 맨 아래로 간다. */
  stickToEnd?: string;
};

export function Screen({ children, footer, header, safeTop, hero, stickToEnd }: Props) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (stickToEnd) scroll.current?.scrollToEnd({ animated: false });
  }, [stickToEnd]);
  return (
    <SafeAreaView
      style={[styles.outer, safeTop && pageGlow]}
      edges={safeTop && !hero ? ['top', 'left', 'right'] : ['left', 'right']}
    >
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {header ? <View style={styles.header}>{header}</View> : null}
        <ScrollView
          ref={scroll}
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {hero}
          <View style={[styles.sections, !!hero && styles.overHero]}>{children}</View>
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  outer: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  header: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm, gap: spacing.sm },
  content: { flexGrow: 1 },
  sections: {
    flexGrow: 1,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  overHero: { marginTop: -30 },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    gap: 10,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: colors.surface,
    ...shadow.bar,
  },
});
