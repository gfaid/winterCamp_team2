// 계약 7절: 본문 18 이상, 핵심 24 이상, 버튼 높이 56 이상, 한 화면에 주요 버튼 하나.
import { type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  type KeyboardTypeOptions,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextProps,
  type TextStyle,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { makeStyles, useScale } from './scale';
import { colors } from './theme';

// ───────────── 글자 ─────────────

const TONES = {
  default: colors.text,
  muted: colors.textMuted,
  accent: colors.accent,
  danger: colors.danger,
  warning: colors.warningText,
  success: colors.success,
};

type AppTextProps = TextProps & {
  /** caption은 날짜 같은 덧붙임에만 쓴다. */
  variant?: 'caption' | 'body' | 'heading' | 'key' | 'title';
  tone?: keyof typeof TONES;
  bold?: boolean;
};

export function AppText({
  variant = 'body',
  tone = 'default',
  bold,
  style,
  ...rest
}: AppTextProps) {
  const styles = useTextStyles();
  const heading = variant === 'title' || variant === 'heading';
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      {...rest}
      style={[styles[variant], { color: TONES[tone] }, bold && styles.bold, KEEP_WORDS, style]}
    />
  );
}

const KEEP_WORDS =
  Platform.OS === 'web'
    ? ({ wordBreak: 'keep-all', overflowWrap: 'anywhere' } as TextStyle)
    : undefined;

const useTextStyles = makeStyles((s) =>
  StyleSheet.create({
    caption: { fontSize: s(16), lineHeight: s(24) },
    body: { fontSize: s(18), lineHeight: s(28) },
    heading: { fontSize: s(21), lineHeight: s(30), fontWeight: '800' },
    key: { fontSize: s(24), lineHeight: s(34), fontWeight: '700' },
    title: { fontSize: s(28), lineHeight: s(38), fontWeight: '800' },
    bold: { fontWeight: '700' },
  }),
);

// ───────────── 아이콘 ─────────────

const ICONS = {
  camera:
    'M4 8.500a2 2 0 0 1 2-2h2l1.500-2h5l1.500 2h2a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM15.500 12.700a3.500 3.500 0 1 1-7 0a3.500 3.500 0 1 1 7 0',
  check: 'm5 12.500 4.500 4.500L19 7.500',
  alert: 'M12 4 21 19.500H3zM12 10v4.500M12 17v.300',
  paper:
    'M7 3.500h7l4 4V19a1.500 1.500 0 0 1-1.500 1.500h-9.500A1.500 1.500 0 0 1 5.500 19V5A1.500 1.500 0 0 1 7 3.500zM9 11h6M9 14.500h6M9 7.500h3',
  back: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
};
export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  size = 24,
  color = colors.text,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  const s = useScale();
  return (
    <Svg width={s(size)} height={s(size)} viewBox="0 0 24 24" fill="none" accessible={false}>
      <Path
        d={ICONS[name]}
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

// ───────────── 버튼 ─────────────

type ButtonProps = {
  label: string;
  onPress: () => void;
  /** 한 화면에 primary는 하나만 둔다. */
  variant?: 'primary' | 'secondary' | 'outline' | 'danger';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  flex?: boolean;
  accessibilityLabel?: string;
};

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  flex,
  accessibilityLabel,
}: ButtonProps) {
  const styles = useButtonStyles();
  const inactive = !!disabled || !!loading;
  const color =
    variant === 'secondary' ? colors.accent : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: inactive, busy: !!loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        flex && styles.flex,
        pressed && {
          backgroundColor: variant === 'primary' ? colors.primaryPressed : colors.softPressed,
        },
        disabled && !loading && styles.disabled,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={color} /> : null}
          <AppText bold style={[styles.label, { color }]}>
            {label}
          </AppText>
        </>
      )}
    </Pressable>
  );
}

const useButtonStyles = makeStyles((s) =>
  StyleSheet.create({
    base: {
      minHeight: s(56),
      borderRadius: s(18),
      paddingHorizontal: s(16),
      paddingVertical: s(10),
      flexDirection: 'row',
      gap: s(8),
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    flex: { flex: 1 },
    label: { textAlign: 'center', flexShrink: 1 },
    primary: { backgroundColor: colors.primary },
    secondary: { backgroundColor: colors.soft },
    outline: { backgroundColor: colors.surface, borderColor: colors.border },
    danger: { backgroundColor: colors.surface, borderColor: colors.border },
    disabled: { opacity: 0.5 },
  }),
);

// ───────────── 화면과 상자 ─────────────

type ScreenProps = {
  children: ReactNode;
  /** 아래에 고정되는 주요 버튼 */
  footer?: ReactNode;
  title?: string;
  onBack?: () => void;
  /** 내용을 화면 가운데에 둔다. */
  centered?: boolean;
};

export function Screen({ children, footer, title, onBack, centered }: ScreenProps) {
  const styles = useScreenStyles();
  return (
    <SafeAreaView style={styles.outer}>
      <KeyboardAvoidingView style={styles.fill} behavior="padding">
        {onBack || title ? (
          <View style={styles.header}>
            {onBack ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="뒤로"
                onPress={onBack}
                style={styles.back}
              >
                <Icon name="back" size={26} />
              </Pressable>
            ) : null}
            {title ? (
              <AppText variant="heading" style={styles.headerTitle}>
                {title}
              </AppText>
            ) : null}
          </View>
        ) : null}
        <ScrollView
          style={styles.fill}
          contentContainerStyle={[styles.content, centered && styles.centered]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useScreenStyles = makeStyles((s) => {
  // 넓은 화면에서도 한 줄이 너무 길어지지 않게 한다.
  const column = { width: '100%', maxWidth: s(480), alignSelf: 'center' } as const;
  return StyleSheet.create({
    outer: { flex: 1, backgroundColor: colors.background },
    fill: { flex: 1 },
    header: {
      ...column,
      minHeight: s(56),
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: s(16),
      gap: s(4),
    },
    back: {
      width: s(56),
      height: s(56),
      marginLeft: -s(12),
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: { flex: 1 },
    content: { ...column, flexGrow: 1, padding: s(16), paddingBottom: s(32), gap: s(16) },
    centered: { justifyContent: 'center' },
    footer: { ...column, padding: s(16), gap: s(10) },
  });
});

export function Card({
  children,
  tone = 'plain',
}: {
  children: ReactNode;
  tone?: 'plain' | 'soft';
}) {
  const styles = useCardStyles();
  return <View style={[styles.card, tone === 'soft' && styles.soft]}>{children}</View>;
}

const useCardStyles = makeStyles((s) =>
  StyleSheet.create({
    card: {
      backgroundColor: colors.surface,
      borderRadius: s(20),
      padding: s(18),
      gap: s(12),
      borderWidth: 1,
      borderColor: colors.border,
    },
    soft: { backgroundColor: colors.soft, borderColor: colors.soft },
  }),
);

/** 색만으로 알리지 않도록 늘 그림과 글을 함께 쓴다. */
export function Notice({
  tone,
  title,
  children,
}: {
  tone: 'success' | 'warning' | 'danger';
  title: string;
  children?: ReactNode;
}) {
  const styles = useNoticeStyles();
  return (
    <View style={[styles.box, styles[tone]]} accessibilityLiveRegion="polite">
      <Icon name={tone === 'success' ? 'check' : 'alert'} color={TONES[tone]} />
      <View style={styles.text}>
        <AppText bold tone={tone}>
          {title}
        </AppText>
        {typeof children === 'string' ? <AppText>{children}</AppText> : children}
      </View>
    </View>
  );
}

const useNoticeStyles = makeStyles((s) =>
  StyleSheet.create({
    box: { flexDirection: 'row', gap: s(10), borderRadius: s(18), padding: s(16) },
    text: { flex: 1, gap: s(4) },
    success: { backgroundColor: colors.successSoft },
    warning: { backgroundColor: colors.warningSoft },
    danger: { backgroundColor: colors.dangerSoft },
  }),
);

export function Pill({ label, tone }: { label: string; tone: 'success' | 'warning' | 'danger' }) {
  const styles = usePillStyles();
  return (
    <View style={[styles.pill, styles[tone]]}>
      <Icon name={tone === 'success' ? 'check' : 'alert'} size={18} color={TONES[tone]} />
      <AppText variant="caption" bold tone={tone}>
        {label}
      </AppText>
    </View>
  );
}

const usePillStyles = makeStyles((s) =>
  StyleSheet.create({
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: s(4),
      borderRadius: s(12),
      paddingHorizontal: s(10),
      paddingVertical: s(3),
    },
    success: { backgroundColor: colors.successSoft },
    warning: { backgroundColor: colors.warningSoft },
    danger: { backgroundColor: colors.dangerSoft },
  }),
);

// ───────────── 입력 ─────────────

type FieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secure?: boolean;
  maxLength?: number;
  flex?: boolean;
  accessibilityLabel?: string;
};

export function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  secure,
  maxLength = 60,
  flex,
  accessibilityLabel,
}: FieldProps) {
  const styles = useFieldStyles();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.group, flex && styles.flex]}>
      <AppText bold>{label}</AppText>
      <TextInput
        accessibilityLabel={accessibilityLabel ?? label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        keyboardType={keyboardType}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={maxLength}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[styles.input, focused && styles.focused]}
      />
    </View>
  );
}

const useFieldStyles = makeStyles((s) =>
  StyleSheet.create({
    group: { gap: s(6) },
    flex: { flex: 1 },
    input: {
      minHeight: s(56),
      borderRadius: s(15),
      borderWidth: 1.5,
      borderColor: colors.controlBorder,
      backgroundColor: colors.field,
      paddingHorizontal: s(14),
      fontSize: s(20),
      color: colors.text,
    },
    focused: { borderColor: colors.accent, borderWidth: 2.5 },
  }),
);

// ───────────── 기다림과 오류 ─────────────

export function Loading({ label }: { label: string }) {
  const s = useScale();
  return (
    <View
      style={{ alignItems: 'center', gap: s(20), paddingVertical: s(48) }}
      accessibilityLiveRegion="polite"
    >
      <ActivityIndicator size="large" color={colors.accent} />
      <AppText variant="key" style={{ textAlign: 'center' }}>
        {label}
      </AppText>
    </View>
  );
}

/** 나란히 놓는 칸 */
export function Columns({ children }: { children: ReactNode }) {
  const s = useScale();
  return <View style={{ flexDirection: 'row', gap: s(10) }}>{children}</View>;
}
