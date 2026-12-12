import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fonts } from '../theme';
import { useThemePalette } from '../ThemeProvider';
import { Action, Copy } from './ui';

type MenuButtonProps = {
  label: string;
  icon: ComponentProps<typeof Feather>['name'];
  onPress: () => void;
  primary?: boolean;
  iconOnly?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Ders tahtası ve oyun özetindeki düğmeler: ana düğme vurgu renginde, diğerleri kart renginde. */
export function MenuButton({ label, icon, onPress, primary, iconOnly, disabled, style }: MenuButtonProps) {
  const p = useThemePalette();
  const ink = primary ? p.onAccent : p.ink;
  const look = primary
    ? { backgroundColor: p.accent, borderColor: p.accent, borderBottomColor: p.accentDepth }
    : { backgroundColor: p.surface, borderColor: p.line, borderBottomColor: p.depth };
  return <Action accessibilityLabel={label} onPress={onPress} disabled={disabled} focusColor={p.focus} effect="button"
    style={[s.button, look, iconOnly && s.round, style]} pressedStyle={s.pressed}>
    <Feather name={icon} size={iconOnly ? 20 : 18} color={primary ? ink : p.accentInk} accessible={false} aria-hidden />
    {!iconOnly && <Copy style={[s.label, { color: ink }]}>{label}</Copy>}
  </Action>;
}

const s = StyleSheet.create({
  button: {
    minHeight: 49, borderRadius: 14, paddingHorizontal: 15, paddingVertical: 6,
    borderWidth: 1.5, borderBottomWidth: 4, flexDirection: 'row', alignItems: 'center', gap: 8,
  },
  pressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }], opacity: 0.96 },
  round: { width: 46, minHeight: 46, paddingHorizontal: 0, paddingVertical: 0, borderRadius: 24 },
  label: { flexShrink: 1, textAlign: 'center', fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
});
