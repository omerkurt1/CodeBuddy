import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fonts } from '../theme';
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

export function MenuButton({ label, icon, onPress, primary, iconOnly, disabled, style }: MenuButtonProps) {
  const ink = primary ? '#352819' : '#FFF4D8';
  return <Action accessibilityLabel={label} onPress={onPress} disabled={disabled} focusColor="#FFE39E"
    style={[s.button, primary ? s.honey : s.board, iconOnly && s.round, style]} pressedStyle={s.pressed}>
    <Feather name={icon} size={iconOnly ? 20 : 18} color={ink} accessible={false} aria-hidden />
    {!iconOnly && <Copy style={[s.label, { color: ink }]}>{label}</Copy>}
  </Action>;
}

const s = StyleSheet.create({
  button: {
    minHeight: 49, borderRadius: 12, paddingHorizontal: 13, paddingVertical: 6,
    borderWidth: 1, borderBottomWidth: 5, flexDirection: 'row', alignItems: 'center', gap: 7,
  },
  honey: { backgroundColor: '#EBD29D', borderColor: '#A47A45', borderTopColor: '#FAE6B8', borderBottomColor: '#735032' },
  board: { backgroundColor: '#304640', borderColor: '#76938A', borderTopColor: '#A2B4A3', borderBottomColor: '#182A26' },
  pressed: { borderTopWidth: 4, borderBottomWidth: 2, opacity: 1 },
  round: { width: 46, minHeight: 46, paddingHorizontal: 0, paddingVertical: 0, borderRadius: 24 },
  label: { flexShrink: 1, textAlign: 'center', fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
});
