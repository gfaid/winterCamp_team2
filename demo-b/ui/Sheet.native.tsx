import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from './AppText';
import { colors, radius } from './theme';

type Props = { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode };

/** 아래에서 올라오는 창. 웹에서는 Sheet.tsx를 쓴다. 글자판이 올라오면 창도 함께 올라간다. */
export function Sheet({ title, onClose, children, footer }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.back}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
        <View
          accessibilityViewIsModal
          accessibilityLabel={title}
          style={[styles.sheet, { paddingBottom: 24 + bottom }]}
        >
          <View style={styles.handle} />
          <AppText variant="heading" accessibilityRole="header">
            {title}
          </AppText>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(52,48,45,.5)' },
  sheet: {
    maxHeight: '90%',
    paddingHorizontal: 22,
    paddingTop: 10,
    gap: 14,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    backgroundColor: colors.surface,
  },
  handle: {
    alignSelf: 'center',
    width: 42,
    height: 5,
    marginBottom: 6,
    borderRadius: 3,
    backgroundColor: colors.border,
  },
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { gap: 14 },
  footer: { flexDirection: 'row', gap: 10 },
});
