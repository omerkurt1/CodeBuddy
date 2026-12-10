import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, Animated, AppState, Easing, Keyboard, Platform,
  ScrollView, StyleSheet, TextInput, View, useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy } from '../components/ui';
import { ForestCrossing, forestArt } from '../components/ForestCrossing';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';

const themes = {
  orman: {
    title: 'Kod Ormanı',
    invitation: 'Kapibarayla yolunu kodla.',
    command: 'zıpla(4);',
    sky: '#CBE3BA', panel: '#FFF4D6', rim: '#785634', ink: '#302249',
    muted: '#59466B', field: '#FFFDF1', line: '#CBB3DD',
    button: '#6543B0', buttonEdge: '#3E226F', buttonInk: '#FFFFFF',
    chip: '#322650', chipInk: '#FFFFFF', top: '#243D38',
  },
  atolye: {
    title: 'Gece Atölyesi',
    invitation: 'Kapibarayla atölyeyi aydınlat.',
    art: require('../../assets/giris-atolye.jpg'),
    command: 'lamba.yak();',
    sky: '#151632', panel: '#252446', rim: '#7067A4', ink: '#FFF4E2',
    muted: '#D5CDEC', field: '#1B1936', line: '#847AB0',
    button: '#A2EAC7', buttonEdge: '#559879', buttonInk: '#152E2A',
    chip: '#212041', chipInk: '#B5F3DB', top: '#242244',
  },
} as const;

function Command({ world }: { world: typeof themes[keyof typeof themes] }) {
  return (
    <View style={[styles.command, { backgroundColor: world.chip }]}>
      <Feather name="terminal" color={world.chipInk} size={16} />
      <Copy style={[styles.commandText, { color: world.chipInk }]}>{world.command}</Copy>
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
  const { tema } = useLocalSearchParams<{ tema?: string }>();
  const night = tema === 'atolye';
  const world = night ? themes.atolye : themes.orman;
  const { width, height } = useWindowDimensions();
  const [crossing, setCrossing] = useState(false);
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
        {desktop && !crossing && <View style={styles.desktopCommand}><Command world={world} /></View>}
        {night && allowMotion && (
          <Action accessibilityLabel={paused ? 'Arka planı oynat' : 'Arka planı durdur'}
            onPress={() => setPaused(value => !value)} style={[styles.pause, desktop && styles.desktopPause, { backgroundColor: world.top }]}>
            <Feather name={paused ? 'play' : 'pause'} size={18} color="#FFFFFF" />
          </Action>
        )}
      </View>
  );

  return (
    <ScrollView ref={scroll} style={[styles.page, { backgroundColor: world.sky }]} contentContainerStyle={styles.scroll}
      scrollEnabled={!crossing} keyboardShouldPersistTaps="handled">
      {(!forestPhone || crossing) && scenery}
      {!crossing && <>
      <SafeAreaView edges={['top']} style={[styles.topBar, desktop && styles.desktopHeader, forestWide && styles.forestHeader]} pointerEvents="box-none">
        <View style={styles.header}>
          <View accessibilityLabel="CodeBuddy" accessible style={[styles.brand, { backgroundColor: world.top }]}>
            <Feather name="code" color="#C7F4BD" size={20} />
            <Copy style={styles.brandText}>CodeBuddy</Copy>
          </View>
          <View style={[styles.switcher, { backgroundColor: world.top }]} accessibilityLabel="Giriş teması">
            {(['orman', 'atolye'] as const).map((mode) => {
              const selected = night === (mode === 'atolye');
              return (
                <Action key={mode} accessibilityState={{ selected }} disabled={busy}
                  onPress={() => router.setParams({ tema: mode })}
                  style={[styles.tab, selected && { backgroundColor: world.button }]}>
                  <Copy style={[styles.tabText, { color: selected ? world.buttonInk : '#FFFFFF' }]}>
                    {mode === 'orman' ? 'Orman' : 'Atölye'}
                  </Copy>
                </Action>
              );
            })}
          </View>
        </View>
      </SafeAreaView>

      <SafeAreaView edges={forestPhone ? ['top'] : ['bottom']}
        style={[forestPhone ? styles.forestPhoneShell : styles.shell, desktop && styles.desktopShell,
          forestWide && styles.forestShell]} pointerEvents="box-none">
        <View style={[styles.panel, desktop && styles.desktopPanel, {
          backgroundColor: world.panel, borderColor: world.rim,
          borderRadius: night ? 22 : 32, shadowColor: night ? '#0C0A23' : '#37231C',
        }, forestWide && [styles.forestPanel, { width: width * 0.29 }], forestPhone && styles.forestPhonePanel]}>
          <View style={styles.panelTop}>
            <View style={[styles.panelMark, { backgroundColor: world.button }]}>
              <Feather name={night ? 'zap' : 'compass'} size={22} color={world.buttonInk} />
            </View>
            {!desktop && <Command world={world} />}
          </View>
          <Copy accessibilityRole="header" style={[styles.title, forestWide && width < 1000 && styles.compactTitle,
            { color: world.ink }]}>{world.title}</Copy>
          <Copy style={[styles.invite, { color: world.muted }]}>{world.invitation}</Copy>

          <View style={[styles.authTabs, { backgroundColor: world.field, borderColor: world.line }]}>
            {(['login', 'register'] as const).map((nextMode) => {
              const selected = mode === nextMode;
              return (
                <Action
                  key={nextMode}
                  accessibilityState={{ selected }}
                  disabled={busy}
                  onPress={() => { setMode(nextMode); setError(''); }}
                  style={[styles.authTab, selected && { backgroundColor: world.button }]}
                >
                  <Copy style={[styles.authTabText, { color: selected ? world.buttonInk : world.ink }]}>
                    {nextMode === 'login' ? 'Giriş yap' : 'Hesap oluştur'}
                  </Copy>
                </Action>
              );
            })}
          </View>

          <View style={styles.form}>
            <Copy style={[styles.label, { color: world.ink }]}>Oyuncu adı</Copy>
            <View style={[styles.field, { backgroundColor: world.field, borderColor: world.line }]}>
              <Feather name="user" color={world.muted} size={19} />
              <TextInput accessibilityLabel="Oyuncu adı" value={player} onChangeText={setPlayer} editable={!busy}
                autoCapitalize="none" autoCorrect={false} maxLength={20} placeholder="Örn: kapibara_can"
                placeholderTextColor={world.muted} style={[styles.input, { color: world.ink }]} />
            </View>
            <Copy style={[styles.label, styles.passwordLabel, { color: world.ink }]}>Şifre</Copy>
            <View style={[styles.field, { backgroundColor: world.field, borderColor: world.line }]}>
              <Feather name="lock" color={world.muted} size={19} />
              <TextInput accessibilityLabel="Şifre" value={password} onChangeText={setPassword} editable={!busy}
                secureTextEntry autoCapitalize="none" autoCorrect={false} maxLength={64} placeholder="En az 6 karakter"
                placeholderTextColor={world.muted} style={[styles.input, { color: world.ink }]}
                returnKeyType="go" onSubmitEditing={() => { void enter(false); }} />
            </View>
            {mode === 'register' && (
              <Copy style={[styles.privacyNote, { color: world.muted }]}>
                E-posta veya gerçek ad gerekmez, sadece takma adın yeter.
              </Copy>
            )}
            {error !== '' && <Copy accessibilityRole="alert" style={[styles.hint, { color: night ? '#FFC4AA' : '#8B3321' }]}>{error}</Copy>}
            <Action
              accessibilityLabel={mode === 'register' ? 'Hesap oluştur ve gir' : 'Oyuna gir'}
              disabled={busy}
              onPress={() => { void enter(false); }}
              style={[styles.go, styles.goMargin, { backgroundColor: world.button, borderColor: world.buttonEdge }]}
            >
              {busy ? <ActivityIndicator color={world.buttonInk} /> : <>
                <Copy style={[styles.goText, { color: world.buttonInk }]}>
                  {mode === 'register' ? 'Hesap oluştur ve gir' : 'Oyuna gir'}
                </Copy>
                <Feather name="arrow-right" color={world.buttonInk} size={22} />
              </>}
            </Action>
            <Action disabled={busy} onPress={() => { void enter(true); }} style={styles.guest}>
              <Copy style={[styles.guestText, { color: world.ink }]}>Misafir olarak oyna</Copy>
            </Action>
          </View>
        </View>
      </SafeAreaView>
      {forestPhone && scenery}
      </>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1, overflow: 'hidden' },
  artDesktop: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  forestEdge: { position: 'absolute', left: 0, overflow: 'hidden' },
  artClip: { position: 'absolute', right: 0 },
  shell: { flex: 1, paddingHorizontal: 16, paddingBottom: 18, marginTop: -18 },
  desktopShell: { minHeight: 730, marginTop: 0, paddingHorizontal: '7%', paddingBottom: 48, justifyContent: 'center' },
  forestShell: { minHeight: 640, paddingHorizontal: '4.5%', paddingTop: 94, justifyContent: 'flex-start' },
  forestPhoneShell: { paddingTop: 86, paddingBottom: 14, paddingHorizontal: 16 },
  topBar: { position: 'absolute', top: 20, left: 16, right: 16, zIndex: 2 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  desktopHeader: { left: '7%', right: '7%' },
  forestHeader: { left: '4.5%' },
  brand: { flexDirection: 'row', gap: 7, alignItems: 'center', borderRadius: 14, paddingVertical: 8, paddingHorizontal: 11 },
  brandText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 17 },
  switcher: { flexDirection: 'row', gap: 3, padding: 4, borderRadius: 14 },
  tab: { minHeight: 42, borderRadius: 10, paddingHorizontal: 10, alignItems: 'center' },
  tabText: { fontSize: 13, fontFamily: fonts.extraBold },
  panel: { alignSelf: 'center', width: '100%', maxWidth: 450, borderWidth: 2, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 12,
    shadowOffset: { width: 0, height: 12 }, shadowRadius: 24, shadowOpacity: 0.28, elevation: 8 },
  desktopPanel: { alignSelf: 'flex-start', marginTop: 62, paddingHorizontal: 33, paddingTop: 28, paddingBottom: 18, maxWidth: 420 },
  forestPanel: { marginTop: 0, paddingHorizontal: 22, paddingTop: 20 },
  forestPhonePanel: { alignSelf: 'flex-start' },
  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  panelMark: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-7deg' }] },
  title: { fontFamily: fonts.black, fontSize: 41, lineHeight: 48, letterSpacing: -1.2 },
  compactTitle: { fontSize: 30, lineHeight: 37, letterSpacing: -0.8 },
  invite: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 25, marginTop: 2 },
  authTabs: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, borderWidth: 1.5, marginTop: 14 },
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
  guestText: { fontFamily: fonts.extraBold, fontSize: 16, textDecorationLine: 'underline' },
  command: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 9 },
  desktopCommand: { position: 'absolute', right: '7%', bottom: 43 },
  commandText: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 15, fontWeight: '700' },
  pause: { position: 'absolute', bottom: 35, left: 16, minWidth: 48, alignItems: 'center', borderRadius: 14 },
  desktopPause: { left: 'auto', right: '7%', bottom: 93 },
  spark: { position: 'absolute', width: 13, height: 9, borderRadius: 7, backgroundColor: '#D0FFF2', shadowColor: '#7BFFE0',
    shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } },
  glow: { position: 'absolute', width: 58, height: 58, borderRadius: 29, backgroundColor: 'rgba(255,213,125,0.30)',
    shadowColor: '#FFD471', shadowOpacity: 1, shadowRadius: 24, shadowOffset: { width: 0, height: 2 } },
});
