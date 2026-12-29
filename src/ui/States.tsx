import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { Mascot } from './Mascot';
import { colors, spacing } from './theme';

export function Loading({ message = '불러오고 있어요' }: { message?: string }) {
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <Mascot pose="hurry" />
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText>{message}</AppText>
    </View>
  );
}

export function EmptyState({ title, message }: { title: string; message?: string }) {
  return (
    <View style={styles.center}>
      <Mascot pose="question" />
      <AppText variant="bodyLarge" bold>
        {title}
      </AppText>
      {message ? (
        <AppText tone="muted" style={styles.text}>
          {message}
        </AppText>
      ) : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.center} accessibilityLiveRegion="assertive">
      <Mascot pose="bandage" />
      <AppText variant="bodyLarge" bold tone="danger" style={styles.text}>
        {message}
      </AppText>
      {onRetry ? <Button label="다시 시도" variant="secondary" onPress={onRetry} /> : null}
    </View>
  );
}

export function Notice({
  message,
  tone = 'warning',
}: {
  message: string;
  tone?: 'warning' | 'danger' | 'soft';
}) {
  return (
    <Card tone={tone} accessibilityLiveRegion="polite" style={styles.notice}>
      <AppText tone={tone === 'warning' ? 'warning' : tone === 'danger' ? 'danger' : 'default'}>
        {message}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    backgroundColor: colors.surface,
  },
  text: { textAlign: 'center' },
  notice: { padding: spacing.md },
});
