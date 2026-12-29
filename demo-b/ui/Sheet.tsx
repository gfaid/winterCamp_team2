import { type ComponentRef, type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { colors, radius } from './theme';

type Props = { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode };

/**
 * 아래에서 올라오는 창. 보일 때만 그린다.
 * RN의 Modal은 휴대폰 틀 밖(document.body)에 그려져서, 앱이 있는 자리에 직접 붙인다.
 */
export function Sheet({ title, onClose, children, footer }: Props) {
  const sheet = useRef<ComponentRef<typeof View>>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement;
    sheet.current?.focus();
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && close.current();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (before instanceof HTMLElement) before.focus();
    };
  }, []);

  return createPortal(
    <View style={styles.back}>
      <Pressable aria-hidden tabIndex={-1} onPress={onClose} style={StyleSheet.absoluteFill} />
      <View
        ref={sheet}
        role="dialog"
        aria-modal
        aria-label={title}
        tabIndex={-1}
        style={styles.sheet}
      >
        <View style={styles.handle} />
        <AppText variant="heading">{title}</AppText>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </View>,
    document.getElementById('root')!,
  );
}

const styles = StyleSheet.create({
  back: {
    ...StyleSheet.absoluteFill,
    zIndex: 100,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(52,48,45,.5)',
  },
  sheet: {
    maxHeight: '90%',
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 28,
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
  scroll: { flexGrow: 0 },
  body: { gap: 14 },
  footer: { flexDirection: 'row', gap: 10 },
});
