import { useMemo, type ComponentProps, type ReactNode } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePagePad } from './SiteHeader';
import { ThemeToggle } from './ThemeToggle';
import { Action, Copy } from './ui';
import { fonts } from '../theme';
import { useAppTheme, useThemePalette, type AppPalette } from '../ThemeProvider';

/** Kod editörleri iki temada da koyu kalır: anasayfadaki kod kartıyla aynı renkler. */
export const codeColors = {
  bg: '#1E2A20',
  panel: '#26352A',
  ink: '#E9F2E4',
  muted: 'rgba(233, 242, 228, 0.62)',
  line: '#3A4F40',
  keyword: '#F4B23E',
  number: '#9FDCB0',
  string: '#F7C9A8',
} as const;

/**
 * Oyun ve ders sayfalarının çerçeve renkleri: sayfa zemini, paneller, yazılar ve düğmeler.
 * Oyunun içindeki sahne kendi renklerini korur; yalnızca çerçeve temaya uyar.
 */
export function frameColors(t: AppPalette) {
  return {
    page: t.page,
    panel: t.surface,
    panelSoft: t.secondary,
    line: t.line,
    depth: t.depth,
    ink: t.ink,
    muted: t.muted,
    accent: t.accent,
    accentDepth: t.accentDepth,
    accentInk: t.accentInk,
    onAccent: t.onAccent,
    selected: t.selected,
    track: t.track,
    detail: t.ribbon,
    onDetail: t.onRibbon,
    good: t.success,
    bad: t.danger,
    badSoft: t.dangerSoft,
    focus: t.focus,
    code: codeColors,
  };
}

export type FrameColors = ReturnType<typeof frameColors>;

/** Bileşen içinde çerçeve renkleri; tema değişince yeniden hesaplanır. */
export function useFrameColors(): FrameColors {
  return frameColors(useThemePalette());
}

/**
 * Oyun ve ders sayfalarının ince üst çubuğu: anasayfaya dönüş, sayfa adı, isteğe bağlı ek düğmeler ve tema düğmesi.
 * Oyun alanı küçülmesin diye sitenin tam menüsü yerine kullanılır.
 */
export function GameTopBar({ title, right, backLabel = 'Oyunlar', onBack, safeTop = true }: {
  title?: string;
  right?: ReactNode;
  backLabel?: string;
  onBack?: () => void;
  /** Üst çubuk ekranın en üstündeyse çentik payı bırakır. */
  safeTop?: boolean;
}) {
  const { palette: p } = useAppTheme();
  const pad = usePagePad();
  const back = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/oyunlar')));

  return (
    <SafeAreaView edges={safeTop ? ['top'] : []} style={{ backgroundColor: p.surface }}>
      <View style={[styles.bar, { borderBottomColor: p.line, paddingHorizontal: pad }]}>
        <Action
          accessibilityLabel={backLabel}
          focusColor={p.focus}
          onPress={back}
          effect="button"
          pressedStyle={styles.pressed}
          style={[styles.back, { backgroundColor: p.surface, borderColor: p.line, borderBottomColor: p.depth }]}
        >
          <Feather name="arrow-left" size={17} color={p.accentInk} />
          <Copy style={[styles.backText, { color: p.ink }]}>{backLabel}</Copy>
        </Action>
        {!!title && <Copy numberOfLines={1} style={[styles.title, { color: p.ink }]}>{title}</Copy>}
        <View style={styles.right}>
          {right}
          <ThemeToggle />
        </View>
      </View>
    </SafeAreaView>
  );
}

/** Üst çubuğun sağına konan küçük simge düğmesi (yeniden başlat, ses, duraklat…). */
export function FrameIconButton({ icon, label, onPress, disabled }: {
  icon: ComponentProps<typeof Feather>['name']; label: string; onPress: () => void; disabled?: boolean;
}) {
  const { palette: p } = useAppTheme();
  return (
    <Action accessibilityLabel={label} onPress={onPress} disabled={disabled} focusColor={p.focus} effect="button"
      pressedStyle={styles.pressed}
      style={[styles.icon, { backgroundColor: p.surface, borderColor: p.line, borderBottomColor: p.depth }, disabled && styles.disabled]}>
      <Feather name={icon} size={19} color={p.accentInk} />
    </Action>
  );
}

/**
 * Oyun sayfalarında sahnenin dışında kalan parçalar için hazır stiller:
 * sayfa zemini, yazılar, kartlar ve düğmeler. Ana düğme yeşil; sarı yalnızca detay rengi.
 */
export function useFrameStyles() {
  const palette = useThemePalette();
  return useMemo(() => makeFrameStyles(frameColors(palette)), [palette]);
}

function makeFrameStyles(c: FrameColors) {
  return StyleSheet.create({
    page: { backgroundColor: c.page },
    ink: { color: c.ink },
    muted: { color: c.muted },
    accentInk: { color: c.accentInk },
    title: { color: c.ink, fontFamily: fonts.black, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
    panel: { backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, borderBottomWidth: 4, borderBottomColor: c.depth },
    stage: { borderColor: c.line, borderWidth: 1, borderBottomWidth: 5, borderBottomColor: c.depth },
    primary: { backgroundColor: c.accent, borderBottomWidth: 4, borderBottomColor: c.accentDepth },
    onPrimary: { color: c.onAccent },
    secondary: { backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, borderBottomWidth: 4, borderBottomColor: c.depth },
    chip: { backgroundColor: c.detail, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
    onChip: { color: c.onDetail, fontFamily: fonts.black, fontSize: 12 },
    selected: { backgroundColor: c.selected, borderColor: c.accent },
    track: { backgroundColor: c.track },
    fill: { backgroundColor: c.accent },
  });
}

const styles = StyleSheet.create({
  icon: { width: 44, height: 44, borderRadius: 14, borderWidth: 1.5, borderBottomWidth: 3, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.45 },
  bar: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 14, borderBottomWidth: 1, paddingVertical: 8 },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },
  backText: { fontFamily: fonts.extraBold, fontSize: 14 },
  title: { flex: 1, minWidth: 0, fontFamily: fonts.black, fontSize: 18 },
  right: { marginLeft: 'auto', flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }], opacity: 0.96 },
});
