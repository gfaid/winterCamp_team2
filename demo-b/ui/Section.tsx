import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { colors, radius, shadow, spacing } from './theme';

type SectionProps = {
  title?: string;
  /** 제목 뒤에 주황색으로 붙는 개수 */
  count?: number;
  /** 제목 오른쪽 */
  aside?: ReactNode;
  /** Row와 Block을 화면 끝까지 붙여 쌓을 때 */
  flush?: boolean;
  children?: ReactNode;
};

/** 화면을 나누는 흰 구역. Screen 바로 아래에 둔다. */
export function Section({ title, count, aside, flush, children }: SectionProps) {
  return (
    <View style={styles.section}>
      {title ? (
        <View style={styles.head}>
          <AppText variant="heading" style={styles.fill}>
            {title}
            {count === undefined ? null : (
              <AppText variant="heading" tone="primary">
                {` ${count}`}
              </AppText>
            )}
          </AppText>
          {typeof aside === 'string' ? (
            <AppText variant="caption" tone="muted">
              {aside}
            </AppText>
          ) : (
            // 누르는 자리가 큰 버튼 때문에 제목 줄이 벌어지지 않게 한다.
            <View style={styles.aside}>{aside}</View>
          )}
        </View>
      ) : null}
      {flush ? (
        <View style={[styles.flush, !title && styles.flushTop]}>{children}</View>
      ) : (
        <View style={styles.body}>{children}</View>
      )}
    </View>
  );
}

/** Section(flush) 안에서 위에 선을 긋고 안쪽 여백을 준다. */
export function Block({ children, soft }: { children: ReactNode; soft?: boolean }) {
  return <View style={[styles.block, soft && styles.soft]}>{children}</View>;
}

type RowProps = {
  title: string;
  /** 제목 아래 설명 */
  caption?: string | null;
  /** 제목 위 설명 (날짜 등) */
  over?: string | null;
  badge?: string;
  left?: ReactNode;
  right?: ReactNode;
  /** 진료 기록처럼 제목을 둥근 글씨로 */
  display?: boolean;
  /** 이미 안쪽 여백이 있는 곳에 둘 때 */
  inset?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  children?: ReactNode;
};

/** 한 줄. onPress가 있으면 오른쪽에 화살표가 붙는다. */
export function Row({
  title,
  caption,
  over,
  badge,
  left,
  right,
  display,
  inset,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  children,
}: RowProps) {
  const content = (
    <>
      {left}
      <View style={styles.fill}>
        {over ? (
          <AppText variant="caption" tone="muted">
            {over}
          </AppText>
        ) : null}
        <View style={styles.titleLine}>
          <AppText
            variant={display ? 'heading' : 'body'}
            bold={!display}
            accessibilityRole="text"
            style={styles.shrink}
          >
            {title}
          </AppText>
          {badge ? <Badge label={badge} /> : null}
        </View>
        {caption ? (
          <AppText variant="caption" tone="muted">
            {caption}
          </AppText>
        ) : null}
        {children}
      </View>
      {right}
      {onPress ? <Icon name="right" size={20} color={colors.chevron} /> : null}
    </>
  );
  if (!onPress) return <View style={[styles.row, inset && styles.inset]}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, badge, caption].filter(Boolean).join(', ')}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={({ pressed }) => [styles.row, inset && styles.inset, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
}

export function Badge({ label }: { label: string }) {
  return (
    <View style={styles.badge}>
      <AppText variant="caption" tone="warning" bold>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    paddingVertical: 20,
    ...shadow.card,
  },
  head: {
    paddingBottom: 12,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  body: { paddingHorizontal: spacing.lg, gap: 14 },
  aside: { marginVertical: -14 },
  // Row와 Block의 위아래 여백만큼 구역의 여백을 줄인다.
  flush: { marginBottom: -8 },
  flushTop: { marginTop: -8 },
  block: {
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  soft: { backgroundColor: 'transparent' },
  row: {
    minHeight: 68,
    paddingVertical: 8,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  inset: { minHeight: 56, paddingHorizontal: 0, paddingVertical: 0 },
  pressed: { backgroundColor: colors.field },
  fill: { flex: 1, minHeight: 0 },
  shrink: { flexShrink: 1 },
  titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: {
    paddingHorizontal: 11,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: colors.warningSoft,
  },
});
