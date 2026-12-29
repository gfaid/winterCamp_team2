import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Button } from './Button';
import { Card } from './Card';
import { spacing } from './theme';

type Props = {
  label: string;
  /** 다시 묻는 말. 되돌릴 수 없으면 그렇게 적는다. */
  question: string;
  confirmLabel: string;
  onConfirm: () => void;
  loading?: boolean;
  accessibilityLabel?: string;
};

/** 되돌리기 어려운 일은 한 번 더 확인한다. */
export function ConfirmButton({
  label,
  question,
  confirmLabel,
  onConfirm,
  loading,
  accessibilityLabel,
}: Props) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <Button
        label={label}
        accessibilityLabel={accessibilityLabel}
        variant="danger"
        loading={loading}
        onPress={() => setAsking(true)}
      />
    );
  }
  return (
    <Card tone="danger" accessibilityLiveRegion="polite">
      <AppText>{question}</AppText>
      <View style={styles.row}>
        <Button flex label="아니요" variant="secondary" onPress={() => setAsking(false)} />
        <Button
          flex
          label={confirmLabel}
          variant="danger"
          onPress={() => {
            setAsking(false);
            onConfirm();
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: spacing.sm } });
