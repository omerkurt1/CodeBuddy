import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, AppState, Easing, Keyboard, Platform,
  ScrollView, StyleSheet, TextInput, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SiteHeader } from '../components/SiteHeader';
import { Action, Copy } from '../components/ui';
import { ForestCrossing, forestArt } from '../components/ForestCrossing';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';

/** Aydınlık temada Orman manzarası, karanlık temada Gece Atölyesi açılır. */
const themes = {
  orman: {
    title: 'Kod Ormanı',
    invitation: 'Kapibarayla yolunu kodla.',
    sky: '#CBE3BA', top: '#243D38',
  },
  atolye: {
    title: 'Gece Atölyesi',
    invitation: 'Kapibarayla atölyeyi aydınlat.',
    art: require('../../assets/giris-atolye.jpg'),
    sky: '#151632', top: '#242244',
  },
} as const;

const codeColors = { bg: '#1E2A20', ink: '#E9F2E4', muted: 'rgba(233, 242, 228, 0.62)', keyword: '#F4B23E', number: '#9FDCB0' };

/** Anasayfadaki kod kartının küçük kardeşi: kapibaranın taşlardan geçen kodu. */
function CodeCard() {
  const { palette: p } = useAppTheme();
  return (
    <View style={styles.codeCard} accessible={false}>
      <View style={styles.codeHead}>
        <Copy style={styles.codeFile}>kapibara.py</Copy>
        <View style={[styles.codeRun, { backgroundColor: p.ribbon }]}>
          <Feather name="play" size={10} color={p.onRibbon} />
          <Copy style={[styles.codeRunText, { color: p.onRibbon }]}>Çalıştır</Copy>
        </View>
      </View>
      <Copy style={styles.code}>
        <Copy style={[styles.code, { color: codeColors.keyword }]}>for</Copy> tas <Copy style={[styles.code, { color: codeColors.keyword }]}>in</Copy> range(<Copy style={[styles.code, { color: codeColors.number }]}>4</Copy>):{'\n'}
        {'    '}zipla()
      </Copy>
    </View>
  );
}

function WorkshopLights({ running, width, height }: { running: boolean; width: number; height: number }) {
  const [phase] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!running) return;
    const animation = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: 3100, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    }));
    animation.start();
    return () => animation.stop();
  }, [phase, running]);

  if (!running) return null;
  const glow = phase.interpolate({
    inputRange: [0, 0.48, 0.61, 0.83, 1], outputRange: [0.08, 0.08, 0.78, 0.24, 0.08],
  });
  const spark = phase.interpolate({
    inputRange: [0, 0.12, 0.45, 0.56, 1], outputRange: [0, 1, 1, 0, 0],
  });
  const x = phase.interpolate({ inputRange: [0, 0.36, 0.48, 1], outputRange: [0, width * 0.14, width * 0.153, width * 0.153] });
  const y = phase.interpolate({ inputRange: [0, 0.36, 0.48, 1], outputRange: [0, 0, -height * 0.065, -height * 0.065] });
  const halo = width * 0.104;
  return (
    <View testID="atolye-hareketi" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.spark, {
        left: width * 0.729, top: height * 0.731 - 4, opacity: spark, transform: [{ translateX: x }, { translateY: y }],
      }]} />
      <Animated.View style={[styles.glow, {
        left: width * 0.901 - halo / 2, top: height * 0.449 - halo / 2,
        width: halo, height: halo, borderRadius: halo / 2, opacity: glow,
      }]} />
    </View>
  );
}

export default function GameLoginPreview() {
  const { mode: themeMode, palette: p } = useAppTheme();
  const night = themeMode === 'dark';
  const world = night ? themes.atolye : themes.orman;
  const { width, height: windowHeight } = useWindowDimensions();
  const [headerHeight, setHeaderHeight] = useState(0);
  const [crossing, setCrossing] = useState(false);
  const height = crossing ? windowHeight : Math.max(320, windowHeight - headerHeight);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const desktop = width >= (night ? 850 : 760);
  const forestWide = desktop && !night;
  const forestPhone = !desktop && !night;
  const focused = useIsFocused();
  const mobileArtHeight = night ? Math.min(380, width * 0.8) : Math.min(450, width * 0.865);
  const artBoxHeight = crossing ? height : desktop ? Math.max(height, night ? 730 : 640) : mobileArtHeight;
  const artWidth = forestWide ? width * 0.82 :
    desktop ? Math.max(width, artBoxHeight * 1.5) : width * (night ? 1.76 : 1.23);
  const artHeight = forestWide ? Math.min(artBoxHeight, artWidth / 1.27) : artWidth / 1.5;
  const artTop = desktop || crossing ? (artBoxHeight - artHeight) / 2 : -artHeight * (night ? 0.185 : 0);
  const { login, register, continueAsGuest } = useSession();
  const [player, setPlayer] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const finish = useCallback(() => router.replace('/oyunlar'), []);
  const [allowMotion, setAllowMotion] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== 'background');
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let useInitial = true;
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      useInitial = false;
      setAllowMotion(!reduced);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (useInitial) setAllowMotion(!reduced);
    }).catch(() => {});
    const visibility = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => {
      useInitial = false;
      preference.remove();
      visibility.remove();
    };
  }, []);

  async function enter(guest: boolean) {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      if (guest) {
        await continueAsGuest();
      } else if (mode === 'register') {
        await register(player, password);
      } else {
        await login(player, password);
      }
      if (focused && !night) {
        Keyboard.dismiss();
        setCrossing(true);
        scroll.current?.scrollTo({ y: 0, animated: false });
      } else {
        finish();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oyunlar açılamadı. Bir daha deneyelim.');
      setBusy(false);
    }
  }

  const scenery = (
      <View style={desktop && !crossing ? [styles.artDesktop, { minHeight: artBoxHeight }] : { height: artBoxHeight }}>
        {((forestWide && artHeight < artBoxHeight) || (crossing && forestPhone)) && (
          <Image source={forestArt} contentFit="cover" blurRadius={18} style={StyleSheet.absoluteFill} accessible={false} />
        )}
        {forestWide && <View pointerEvents="none" style={[styles.forestEdge, { width: width - artWidth, height: artHeight, top: artTop }]}>
          <Image source={forestArt} contentFit="fill" accessible={false}
            style={{ position: 'absolute', right: 0, width: artWidth, height: artHeight, transform: [{ scaleX: -1 }] }} />
        </View>}
        <View pointerEvents="none" style={[styles.artClip, {
          width: artWidth, height: artHeight, top: artTop,
        }]}>
          {night ? <>
            <Image source={themes.atolye.art} contentFit="fill" style={StyleSheet.absoluteFill} priority="high" accessible={false} />
            <WorkshopLights running={focused && allowMotion && active && !paused} width={artWidth} height={artHeight} />
          </> : <ForestCrossing width={artWidth} height={artHeight} crossing={crossing && focused}
            animate={allowMotion && active} onDone={finish} />}
        </View>
        {desktop && !crossing && <View style={styles.desktopCommand}><CodeCard /></View>}
        {night && allowMotion && (
          <Action accessibilityLabel={paused ? 'Arka planı oynat' : 'Arka planı durdur'}
            onPress={() => setPaused(value => !value)} style={[styles.pause, desktop && styles.desktopPause, { backgroundColor: world.top }]}>
            <Feather name={paused ? 'play' : 'pause'} size={18} color="#FFFFFF" />
          </Action>
        )}
      </View>
  );

  return (
    <View style={[styles.page, { backgroundColor: p.page }]}>
    <StatusBar style={crossing ? 'light' : p.statusBar} />
    {!crossing && (
      <SafeAreaView edges={['top']} onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
        <SiteHeader current="giris" />
      </SafeAreaView>
    )}
    <ScrollView ref={scroll} style={[styles.page, { backgroundColor: world.sky }]} contentContainerStyle={styles.scroll}
      scrollEnabled={!crossing} keyboardShouldPersistTaps="handled">
      {(!forestPhone || crossing) && scenery}
      {!crossing && <>
      <SafeAreaView edges={['bottom']}
        style={[forestPhone ? styles.forestPhoneShell : styles.shell, desktop && [styles.desktopShell, { minHeight: artBoxHeight }],
          forestWide && styles.forestShell]} pointerEvents="box-none">
        <View style={[styles.panel, desktop && styles.desktopPanel, {
          backgroundColor: p.surface, borderColor: p.line, borderBottomColor: p.depth,
        }, forestWide && [styles.forestPanel, { width: Math.min(440, Math.max(360, width * 0.3)) }], forestPhone && styles.forestPhonePanel]}>
          <View style={styles.panelTop}>
            <View style={[styles.eyebrow, { backgroundColor: p.ribbon }]}>
              <Feather name="gift" size={13} color={p.onRibbon} />
              <Copy style={[styles.eyebrowText, { color: p.onRibbon }]}>Ücretsiz · 8–12 yaş</Copy>
            </View>
          </View>
          <Copy accessibilityRole="header" style={[styles.title, forestWide && width < 1000 && styles.compactTitle,
            { color: p.ink }]}>{world.title}</Copy>
          <Copy style={[styles.invite, { color: p.muted }]}>{world.invitation}</Copy>

          <View style={[styles.authTabs, { backgroundColor: p.track }]}>
            {(['login', 'register'] as const).map((nextMode) => {
              const selected = mode === nextMode;
              return (
                <Action
                  key={nextMode}
                  accessibilityState={{ selected }}
                  disabled={busy}
                  onPress={() => { setMode(nextMode); setError(''); }}
                  focusColor={p.focus}
                  style={[styles.authTab, selected && { backgroundColor: p.accent }]}
                >
                  <Copy style={[styles.authTabText, { color: selected ? p.onAccent : p.ink }]}>
                    {nextMode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}
                  </Copy>
                </Action>
              );
            })}
          </View>

          <View style={styles.form}>
            <Copy style={[styles.label, { color: p.ink }]}>Oyuncu adı</Copy>
            <View style={[styles.field, { backgroundColor: p.page, borderColor: p.line }]}>
              <Feather name="user" color={p.muted} size={19} />
              <TextInput accessibilityLabel="Oyuncu adı" value={player} onChangeText={setPlayer} editable={!busy}
                autoCapitalize="none" autoCorrect={false} maxLength={20} placeholder="Örn: kapibara_can"
                placeholderTextColor={p.muted} style={[styles.input, { color: p.ink }]} />
            </View>
            <Copy style={[styles.label, styles.passwordLabel, { color: p.ink }]}>Şifre</Copy>
            <View style={[styles.field, { backgroundColor: p.page, borderColor: p.line }]}>
              <Feather name="lock" color={p.muted} size={19} />
              <TextInput accessibilityLabel="Şifre" value={password} onChangeText={setPassword} editable={!busy}
                secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={64} placeholder="En az 6 karakter"
                placeholderTextColor={p.muted} style={[styles.input, { color: p.ink }]}
                returnKeyType="go" onSubmitEditing={() => { void enter(false); }} />
            </View>
            {mode === 'register' && (
              <Copy style={[styles.privacyNote, { color: p.muted }]}>
                E-posta veya gerçek ad gerekmez, sadece takma adın yeter.
              </Copy>
            )}
            {error !== '' && <Copy accessibilityRole="alert" style={[styles.hint, { color: p.danger }]}>{error}</Copy>}
            <Action
              accessibilityLabel={mode === 'register' ? 'Hesap oluştur ve gir' : 'Oyuna gir'}
              disabled={busy}
              onPress={() => { void enter(false); }}
              effect="button"
              focusColor={p.focus}
              style={[styles.go, styles.goMargin, { backgroundColor: p.accent, borderColor: p.accentDepth }]}
            >
              {busy ? <ActivityIndicator color={p.onAccent} /> : <>
                <Copy style={[styles.goText, { color: p.onAccent }]}>
                  {mode === 'register' ? 'Hesap oluştur ve gir' : 'Oyuna gir'}
                </Copy>
                <Feather name="arrow-right" color={p.onAccent} size={22} />
              </>}
            </Action>
            <Action disabled={busy} focusColor={p.focus} onPress={() => { void enter(true); }} style={styles.guest}>
              <Copy style={[styles.guestText, { color: p.accentInk }]}>Misafir olarak oyna</Copy>
            </Action>
          </View>
        </View>
      </SafeAreaView>
      {forestPhone && scenery}
      </>}
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, overflow: 'hidden' },
  artDesktop: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  forestEdge: { position: 'absolute', left: 0, overflow: 'hidden' },
  artClip: { position: 'absolute', right: 0 },
  shell: { flex: 1, paddingHorizontal: 16, paddingBottom: 18, marginTop: -18 },
  // Masaüstünde giriş paneli ekranın tam ortasında durur.
  desktopShell: { marginTop: 0, paddingHorizontal: '5%', paddingVertical: 32, justifyContent: 'center', alignItems: 'center' },
  forestShell: { paddingHorizontal: '5%' },
  forestPhoneShell: { paddingTop: 20, paddingBottom: 14, paddingHorizontal: 16 },
  panel: { alignSelf: 'center', width: '100%', maxWidth: 450, borderWidth: 1.5, borderBottomWidth: 5, borderRadius: 22, shadowColor: '#000000', paddingHorizontal: 22, paddingTop: 20, paddingBottom: 12,
    shadowOffset: { width: 0, height: 12 }, shadowRadius: 24, shadowOpacity: 0.28, elevation: 8 },
  desktopPanel: { alignSelf: 'center', marginTop: 0, paddingHorizontal: 33, paddingTop: 28, paddingBottom: 18, maxWidth: 420 },
  forestPanel: { marginTop: 0, paddingHorizontal: 22, paddingTop: 20 },
  forestPhonePanel: { alignSelf: 'flex-start' },
  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  eyebrowText: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 0.3 },
  title: { fontFamily: fonts.black, fontSize: 41, lineHeight: 48, letterSpacing: -1.2 },
  compactTitle: { fontSize: 30, lineHeight: 37, letterSpacing: -0.8 },
  invite: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 25, marginTop: 2 },
  authTabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, marginTop: 16 },
  authTab: { flex: 1, minHeight: 40, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  authTabText: { fontFamily: fonts.extraBold, fontSize: 14 },
  form: { marginTop: 14 },
  label: { fontFamily: fonts.extraBold, fontSize: 15, lineHeight: 21, marginBottom: 4 },
  passwordLabel: { marginTop: 8 },
  field: { borderWidth: 1.5, borderRadius: 12, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 46, fontSize: 16, fontFamily: fonts.bold, paddingVertical: 8 },
  privacyNote: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, marginTop: 8 },
  hint: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, marginVertical: 6 },
  go: { borderBottomWidth: 4, borderRadius: 14, minHeight: 56, flexDirection: 'row', gap: 12,
    alignItems: 'center', paddingHorizontal: 14 },
  goMargin: { marginTop: 12 },
  goText: { fontFamily: fonts.black, fontSize: 21, lineHeight: 29 },
  guest: { alignItems: 'center', marginTop: 2 },
  guestText: { fontFamily: fonts.black, fontSize: 16, textDecorationLine: 'underline' },
  desktopCommand: { position: 'absolute', right: '5%', bottom: 40 },
  codeCard: { width: 240, borderRadius: 16, backgroundColor: codeColors.bg, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, gap: 8,
    boxShadow: '0 18px 40px rgba(0, 0, 0, 0.4)' },
  codeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeFile: { fontFamily: fonts.extraBold, fontSize: 13, color: codeColors.muted },
  codeRun: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  codeRunText: { fontFamily: fonts.black, fontSize: 11 },
  code: { fontFamily: Platform.select({ web: 'ui-monospace, "Cascadia Code", Consolas, Menlo, monospace', ios: 'Menlo', default: 'monospace' }),
    fontSize: 14, lineHeight: 23, color: codeColors.ink },
  pause: { position: 'absolute', bottom: 35, left: 16, minWidth: 48, alignItems: 'center', borderRadius: 14 },
  desktopPause: { left: 'auto', right: '5%', bottom: 168 },
  spark: { position: 'absolute', width: 13, height: 9, borderRadius: 7, backgroundColor: '#D0FFF2', shadowColor: '#7BFFE0',
    shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
  glow: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,213,125,0.30)',
    shadowColor: '#FFD471', shadowOpacity: 1, shadowRadius: 24, shadowOffset: { width: 0, height: 2 } },
});
