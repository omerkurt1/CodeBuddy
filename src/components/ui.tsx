import Feather from '@expo/vector-icons/Feather';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  type PressableProps,
  StyleSheet,
  Text,
  type TextProps,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { colors, fonts } from '../theme';

export function Copy({ style, ...props }: TextProps) {
  return <Text {...props} style={[styles.copy, style]} />;
}

type ActionProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  focusColor?: string;
  pressedStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function Action({ children, style, focusColor, pressedStyle, disabled, ...props }: ActionProps) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ ...props.accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.action,
        style,
        hovered && styles.hovered,
        pressed && (pressedStyle ?? styles.pressed),
        focused && Platform.OS === 'web' && [styles.focused, { outlineColor: focusColor ?? colors.focus }],
        disabled && styles.disabled,
      ]}
    >
      {children}
    </Pressable>
  );
}

export function PrimaryButton({
  label,
  onPress,
  busy = false,
}: {
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return (
    <Action accessibilityLabel={label} onPress={onPress} disabled={busy} style={styles.primary}>
      {busy ? <ActivityIndicator color={colors.white} /> : <Copy style={styles.primaryLabel}>{label}</Copy>}
      {!busy && <Feather name="arrow-right" size={20} color={colors.white} />}
    </Action>
  );
}

export function Wordmark({ small = false, palette }: { small?: boolean; palette?: { ink: string; accent: string; onAccent: string } }) {
  return (
    <View style={styles.brandRow} accessible accessibilityLabel="CodeBuddy">
      <View style={[styles.brandBadge, small && styles.smallBrandBadge, palette && { backgroundColor: palette.accent }]}>
        <Feather name="compass" size={small ? 17 : 20} color={palette?.onAccent ?? colors.sand} />
      </View>
      <Text style={[styles.wordmark, small && styles.smallWordmark, palette && { color: palette.ink }]}>
        Code<Text style={[styles.brandAccent, palette && { color: palette.accent }]}>Buddy</Text>
      </Text>
    </View>
  );
}

export function LoadingScreen() {
  return (
    <View style={styles.loading}>
      <Wordmark />
      <ActivityIndicator color={colors.teal} accessibilityLabel="CodeBuddy açılıyor" />
    </View>
  );
}

export function ErrorMessage({ message }: { message: string }) {
  return <Copy accessibilityRole="alert" style={styles.error}>{message}</Copy>;
}

const styles = StyleSheet.create({
  copy: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 25, color: colors.ink },
  action: { minHeight: 48, justifyContent: 'center' },
  hovered: { opacity: 0.88 },
  pressed: { opacity: 0.72 },
  disabled: { opacity: 0.55 },
  focused: { outlineWidth: 3, outlineStyle: 'solid', outlineOffset: 3 },
  primary: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: colors.teal,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 14,
  },
  primaryLabel: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 18, lineHeight: 24 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallBrandBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
  wordmark: { fontFamily: fonts.black, fontSize: 30, letterSpacing: -1.1, color: colors.ink },
  smallWordmark: { fontSize: 24, letterSpacing: -0.9 },
  brandAccent: { color: colors.teal },
  loading: { flex: 1, backgroundColor: colors.sand, alignItems: 'center', justifyContent: 'center', gap: 22 },
  error: {
    color: colors.error,
    backgroundColor: colors.errorBackground,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#F2C9C6',
  },
});
