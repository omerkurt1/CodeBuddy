import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BeachCapybaraScene } from '../components/BeachCapybaraScene';
import { Action, Copy, ErrorMessage, PrimaryButton, Wordmark } from '../components/ui';
import { useSession } from '../SessionProvider';
import { colors, fonts } from '../theme';

export default function WelcomeScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 850;
  const horizontalPad = wide ? 40 : 22;
  const sceneWidth = wide ? Math.min(width * 0.48, 560) : Math.min(width - horizontalPad * 2, 480);
  const { setWelcomeSeen } = useSession();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function startAdventure() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await setWelcomeSeen(true);
      router.push('/karsilama');
    } catch {
      setError('Sayfa açılamadı. Yeniden deneyebilirsin.');
      setBusy(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: horizontalPad }]}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Wordmark />
            <Action
              accessibilityLabel="Nasıl çalışır?"
              onPress={() => router.push('/yardim')}
              style={styles.helpButton}
            >
              <Feather name="help-circle" size={22} color={colors.ink} />
            </Action>
          </View>

          <View style={[styles.hero, wide ? styles.heroWide : styles.heroMobile]}>
            <View style={[styles.copyColumn, wide && styles.copyColumnWide]}>
              <Copy
                accessibilityRole="header"
                style={[styles.title, wide && styles.titleWide]}
              >
                Hayal et, kodla,{'\n'}
                <Copy style={[styles.titleHighlight, wide && styles.titleWide]}>keşfet!</Copy>
              </Copy>
              <Copy style={styles.subtitle}>
                8-12 yaş için oyunlarla kodlama. İlk satırını dene, sonucunu hemen gör ve kendi hızında öğren.
              </Copy>
              <View style={styles.ctaWrap}>
                <PrimaryButton
                  label="Maceraya Başla"
                  busy={busy}
                  onPress={() => { void startAdventure(); }}
                />
              </View>
              {!!error && <ErrorMessage message={error} />}
            </View>

            <View style={styles.sceneColumn}>
              <BeachCapybaraScene width={sceneWidth} compact={!wide} />
            </View>
          </View>

          <View style={styles.footer}>
            <Feather name="sun" size={16} color={colors.teal} />
            <Copy style={styles.footerText}>
              Pastel sahilde kapibara arkadaşınla adım adım kodlama yolculuğu.
            </Copy>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.sand },
  scroll: { flexGrow: 1, paddingBottom: 32 },
  container: { flex: 1, width: '100%', maxWidth: 1120, alignSelf: 'center', justifyContent: 'space-between' },
  header: { minHeight: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  helpButton: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: { flex: 1, justifyContent: 'center', paddingVertical: 16, gap: 28 },
  heroWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 44 },
  heroMobile: { flexDirection: 'column-reverse', alignItems: 'center' },
  copyColumn: { width: '100%', maxWidth: 480, alignItems: 'flex-start', gap: 18 },
  copyColumnWide: { flex: 1 },
  sceneColumn: { alignItems: 'center', justifyContent: 'center' },
  title: {
    fontFamily: fonts.black,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.1,
    color: colors.ink,
  },
  titleWide: {
    fontSize: 54,
    lineHeight: 60,
    letterSpacing: -1.4,
  },
  titleHighlight: {
    fontFamily: fonts.black,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.1,
    color: colors.teal,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 27,
    color: colors.muted,
    maxWidth: 430,
  },
  ctaWrap: { marginTop: 6 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.sandDeep,
  },
  footerText: { fontSize: 14, lineHeight: 20, color: colors.muted, flexShrink: 1 },
});
