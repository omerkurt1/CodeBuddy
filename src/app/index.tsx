import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BeachCapybaraScene } from '../components/BeachCapybaraScene';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader, usePagePad } from '../components/SiteHeader';
import { Copy, ErrorMessage, PrimaryButton } from '../components/ui';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';

export default function WelcomeScreen() {
  const { width } = useWindowDimensions();
  const pad = usePagePad();
  const wide = width >= 850;
  const sceneWidth = wide ? Math.min(width * 0.46, 560) : Math.min(width - pad * 2, 480);
  const { palette: p } = useAppTheme();
  const { setWelcomeSeen } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function startAdventure() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await setWelcomeSeen(true);
      router.replace('/oyunlar');
    } catch {
      setError('Sayfa açılamadı. Yeniden deneyebilirsin.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: p.page }]}>
      <StatusBar style={p.statusBar} />
      <ScrollView contentContainerStyle={styles.scroll} stickyHeaderIndices={[0]}>
        <SiteHeader />

        <View style={[styles.main, { paddingHorizontal: pad }]}>
          <View style={[styles.hero, wide ? styles.heroWide : styles.heroMobile]}>
            <View style={[styles.copyColumn, wide && styles.copyColumnWide]}>
              <View style={[styles.eyebrow, { backgroundColor: p.ribbon }]}>
                <Feather name="gift" size={13} color={p.onRibbon} />
                <Copy style={[styles.eyebrowText, { color: p.onRibbon }]}>Ücretsiz · 8–12 yaş</Copy>
              </View>
              <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide, { color: p.ink }]}>
                Hayal et, kodla,{'\n'}
                <Copy style={[styles.title, wide && styles.titleWide, { color: p.accentInk }]}>keşfet!</Copy>
              </Copy>
              <Copy style={[styles.subtitle, { color: p.muted }]}>
                8-12 yaş için oyunlarla kodlama. İlk satırını dene, sonucunu hemen gör ve kendi hızında öğren.
              </Copy>
              <View style={styles.ctaWrap}>
                <PrimaryButton label="Maceraya Başla" busy={busy} onPress={() => { void startAdventure(); }} />
              </View>
              {!!error && <ErrorMessage message={error} />}
            </View>

            <View style={styles.sceneColumn}>
              <BeachCapybaraScene width={sceneWidth} compact={!wide} />
            </View>
          </View>
        </View>

        <SiteFooter pad={pad} width={width} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1 },
  main: { flex: 1, width: '100%', maxWidth: 1240, alignSelf: 'center', paddingVertical: 48 },
  hero: { flex: 1, justifyContent: 'center', gap: 28 },
  heroWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 44 },
  heroMobile: { flexDirection: 'column-reverse', alignItems: 'center' },
  copyColumn: { width: '100%', maxWidth: 500, alignItems: 'flex-start', gap: 16 },
  copyColumnWide: { flex: 1 },
  sceneColumn: { alignItems: 'center', justifyContent: 'center' },
  eyebrow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  eyebrowText: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 0.3 },
  title: { fontFamily: fonts.black, fontSize: 40, lineHeight: 46, letterSpacing: -1.1 },
  titleWide: { fontSize: 56, lineHeight: 62, letterSpacing: -1.4 },
  subtitle: { fontSize: 17, lineHeight: 27, maxWidth: 440 },
  ctaWrap: { marginTop: 6 },
});
