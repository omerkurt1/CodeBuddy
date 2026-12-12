import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';
import { ThemeToggle } from './ThemeToggle';
import { Action, Copy, ErrorMessage, Wordmark } from './ui';

export type SiteTab = 'vitrin' | 'rota' | 'siralama';

const tabs = [
  ['vitrin', 'Ana Sayfa', 'home'],
  ['rota', 'Dersler', 'book-open'],
  ['siralama', 'Sıralama', 'award'],
] as const;

/** Sayfanın kenar boşluğu: anasayfa ve diğer sayfalar aynı hizada durur. */
export function usePagePad() {
  const { width } = useWindowDimensions();
  return Math.round(Math.min(72, Math.max(16, width * 0.04)));
}

/**
 * Sitenin üst menüsü: logo, Ana Sayfa / Dersler / Sıralama sekmeleri, giriş, sınıf, yardım ve tema düğmesi.
 * Anasayfa `onTab` verir ve sekmeleri yerinde değiştirir; diğer sayfalarda sekmeler anasayfanın o bölümünü açar.
 */
export function SiteHeader({ active = null, onTab, current }: {
  active?: SiteTab | null;
  onTab?: (tab: SiteTab) => void;
  /** Menüdeki düğmelerden hangisinin sayfasında olunduğu. */
  current?: 'giris' | 'sinif' | 'yardim';
}) {
  const { width } = useWindowDimensions();
  const pad = usePagePad();
  const wide = width >= 900;
  const { palette: p } = useAppTheme();
  const { session, logout } = useSession();
  const [error, setError] = useState('');
  const member = session.auth_mode === 'member' && !!session.user_name;

  function openTab(tab: SiteTab) {
    if (onTab) onTab(tab);
    else router.push(tab === 'vitrin' ? '/oyunlar' : { pathname: '/oyunlar', params: { sekme: tab } });
  }

  async function handleLogout() {
    setError('');
    try {
      await logout();
      router.replace('/giris');
    } catch {
      setError('Çıkış yapılamadı. Tekrar deneyebilirsin.');
    }
  }

  const chip = [styles.chip, { backgroundColor: p.surface, borderColor: p.line, borderBottomColor: p.depth }];

  const nav = (
    <View style={[styles.nav, !wide && styles.navCompact]} accessibilityRole="tablist">
      {tabs.map(([id, label, icon]) => {
        const selected = active === id;
        return (
          <Action
            key={id}
            accessibilityLabel={`${label} sekmesi`}
            aria-selected={selected}
            accessibilityState={{ selected }}
            focusColor={p.focus}
            onPress={() => openTab(id)}
            style={[styles.navItem, !wide && styles.navItemCompact, { borderBottomColor: selected ? p.accent : 'transparent' }]}
          >
            <Feather name={icon} size={16} color={selected ? p.accentInk : p.muted} />
            <Copy style={[styles.navLabel, { color: selected ? p.ink : p.muted }]}>{label}</Copy>
          </Action>
        );
      })}
    </View>
  );

  return (
    <View style={[styles.bar, { backgroundColor: p.surface, borderBottomColor: p.line, paddingHorizontal: pad }]}>
      <View style={styles.row}>
        <View style={styles.left}>
          <Action focusColor={p.focus} accessibilityLabel="Giriş sayfasına dön" onPress={() => router.replace('/')}>
            <Wordmark small />
          </Action>
          {wide && nav}
        </View>
        <View style={styles.right}>
          {member ? (
            <View style={chip}>
              <Feather name="user" size={15} color={p.accentInk} />
              <Copy style={[styles.chipText, { color: p.ink }]}>{session.user_name}</Copy>
              <View style={[styles.points, { backgroundColor: p.highlightSoft }]}>
                <Copy style={[styles.pointsText, { color: p.highlightInk }]}>{session.user_points} p</Copy>
              </View>
              <Action focusColor={p.accent} accessibilityLabel="Çıkış Yap" onPress={() => { void handleLogout(); }} style={styles.logout}>
                <Copy style={[styles.logoutText, { color: p.accentInk }]}>Çıkış</Copy>
              </Action>
            </View>
          ) : (
            <Action
              focusColor={p.focus}
              accessibilityLabel="Giriş Yap"
              accessibilityState={{ selected: current === 'giris' }}
              onPress={() => router.push('/giris')}
              effect="button"
              pressedStyle={styles.pressed}
              style={[styles.chip, { backgroundColor: p.accent, borderColor: p.accent, borderBottomColor: p.accentDepth }]}
            >
              <Feather name="log-in" size={15} color={p.onAccent} />
              <Copy style={[styles.chipText, { color: p.onAccent }]}>Giriş Yap</Copy>
            </Action>
          )}
          <Action
            focusColor={p.focus}
            accessibilityLabel="Sınıfına Katıl"
            accessibilityState={{ selected: current === 'sinif' }}
            onPress={() => router.push('/sinif')}
            effect="button"
            pressedStyle={styles.pressed}
            style={[chip, current === 'sinif' && { borderColor: p.accent }]}
          >
            <Feather name="users" size={15} color={p.accentInk} />
            <Copy style={[styles.chipText, { color: p.ink }]}>{session.class_code ? session.class_code : 'Sınıfına Katıl'}</Copy>
          </Action>
          <Action
            focusColor={p.focus}
            accessibilityLabel="Nasıl keşfederim?"
            accessibilityState={{ selected: current === 'yardim' }}
            onPress={() => router.push('/yardim')}
            effect="button"
            pressedStyle={styles.pressed}
            style={[styles.icon, { backgroundColor: p.surface, borderColor: current === 'yardim' ? p.accent : p.line, borderBottomColor: p.depth }]}
          >
            <Feather name="help-circle" size={22} color={p.ink} />
          </Action>
          <ThemeToggle />
        </View>
      </View>
      {!wide && nav}
      {!!error && <View style={styles.error}><ErrorMessage message={error} /></View>}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, zIndex: 10 },
  row: {
    minHeight: 68,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    alignContent: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: 36, flexShrink: 1 },
  right: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  nav: { flexDirection: 'row', alignItems: 'stretch', gap: 6, alignSelf: 'stretch' },
  navCompact: { marginTop: -4 },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 68,
    paddingTop: 3,
    paddingHorizontal: 12,
    borderBottomWidth: 3,
    borderRadius: 0,
  },
  navItemCompact: { minHeight: 50 },
  navLabel: { fontFamily: fonts.black, fontSize: 15 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },
  chipText: { fontFamily: fonts.bold, fontSize: 14 },
  points: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pointsText: { fontFamily: fonts.black, fontSize: 12, fontVariant: ['tabular-nums'] },
  logout: { minHeight: 36, paddingLeft: 6, justifyContent: 'center' },
  logoutText: { fontFamily: fonts.extraBold, fontSize: 13 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }], opacity: 0.96 },
  error: { paddingBottom: 12 },
});
