import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/ui';

type Props = { icon: 'plus' | 'minus'; label: string; onPress: () => void };

export function ZoomButton({ icon, label, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.button}
    >
      <Icon name={icon} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,.94)',
    boxShadow: '0 2px 8px rgba(120,78,36,.18)',
  },
});
