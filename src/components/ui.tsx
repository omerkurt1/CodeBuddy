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

/**
 * Fare üstüne gelince ve basılınca nasıl tepki verileceği.
 * subtle: hafif soluklaşma (bağlantılar, sekmeler). button: hafif yükselir, basınca içeri çöker.
 * lift: oyun kartları gibi bloklar yumuşakça büyür.
 */
export type ActionEffect = 'subtle' | 'button' | 'lift' | 'none';

type ActionProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>;
  focusColor?: string;
  pressedStyle?: StyleProp<ViewStyle>;
  effect?: ActionEffect;
  children: ReactNode;
};

/**
 * Odak çerçevesi yalnızca klavyeyle gezinirken görünür; fareyle tıklayınca çıkmaz.
 * Tarayıcının son giriş türünü (tuş ya da işaretçi) burada takip ederiz.
 */
let keyboardModality = false;
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('keydown', (event) => {
    if (!event.metaKey && !event.altKey && !event.ctrlKey) keyboardModality = true;
  }, true);
  window.addEventListener('pointerdown', () => { keyboardModality = false; }, true);
}

/** Web'de durum değişimleri anında değil yumuşak bir geçişle olur. */
const smooth = (Platform.OS === 'web'
  ? {
    transitionProperty: 'transform, opacity, box-shadow, filter, background-color, border-color',
    transitionDuration: '200ms',
    transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  }
  : {}) as ViewStyle;

const hoverEffect: Record<ActionEffect, ViewStyle> = {
  none: {},
  subtle: { opacity: 0.8 },
  button: {
    transform: [{ translateY: -2 }],
    shadowColor: '#0F172A',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    ...(Platform.OS === 'web' ? ({ filter: 'brightness(1.06)' } as ViewStyle) : {}),
  },
  lift: {
    transform: [{ scale: 1.035 }],
    zIndex: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
};

const pressEffect: Record<ActionEffect, ViewStyle> = {
  none: {},
  subtle: { opacity: 0.65, transform: [{ scale: 0.98 }] },
  button: { transform: [{ translateY: 2 }, { scale: 0.97 }], shadowOpacity: 0 },
  lift: { transform: [{ scale: 0.985 }] },
};

export function Action({ children, style, focusColor, pressedStyle, effect = 'subtle', disabled, ...props }: ActionProps) {
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ ...props.accessibilityState, disabled: !!disabled }}
      disabled={disabled}
      onFocus={() => setFocused(Platform.OS !== 'web' || keyboardModality)}
      onBlur={() => setFocused(false)}
      onHoverIn={(event) => { setHovered(true); props.onHoverIn?.(event); }}
      onHoverOut={(event) => { setHovered(false); props.onHoverOut?.(event); }}
      style={({ pressed }) => [
        styles.action,
        smooth,
        style,
        hovered && !disabled && hoverEffect[effect],
        pressed && pressEffect[effect],
        pressed && pressedStyle,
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
