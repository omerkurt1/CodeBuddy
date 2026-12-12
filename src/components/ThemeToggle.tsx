import Feather from '@expo/vector-icons/Feather';
import { StyleSheet } from 'react-native';
import { useAppTheme } from '../ThemeProvider';
import { Action } from './ui';

/** Aydınlık ve karanlık tema arasında geçiş yapan ikon düğmesi. */
export function ThemeToggle() {
  const { mode, palette, toggleMode } = useAppTheme();
  const dark = mode === 'dark';
  const label = dark ? 'Aydınlık temaya geç' : 'Karanlık temaya geç';

  return (
    <Action
      accessibilityLabel={label}
      focusColor={palette.focus}
      onPress={toggleMode}
      effect="button"
      pressedStyle={styles.pressed}
      style={[styles.button, { backgroundColor: palette.surface, borderColor: palette.line, borderBottomColor: palette.depth }]}
    >
      <Feather name={dark ? 'sun' : 'moon'} size={21} color={palette.ink} />
    </Action>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }], opacity: 0.96 },
});
