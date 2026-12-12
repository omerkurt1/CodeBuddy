import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { GameTopBar } from '../components/GameFrame';
import { StatusBar } from 'expo-status-bar';
import { useMemo, memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Action, Copy } from '../components/ui';
import { arenaAnswer, arenaColors, arenaLesson, columns, newArena, queueTurn, rows, stepArena, tickMs, type Arena, type Burst, type Trail } from '../data/izArena';
import { fonts } from '../theme';
import { useAppTheme, useThemePalette, type AppPalette } from '../ThemeProvider';

const riders = [
  require('../../assets/iz-arena/player.webp'), require('../../assets/iz-arena/amber.webp'),
  require('../../assets/iz-arena/pink.webp'), require('../../assets/iz-arena/lime.webp'),
];
const scene = { background: require('../../assets/iz-arena/deck.webp'), actor: riders[0] };
const spark = require('../../assets/iz-arena/spark.webp');
/** Sahne dışındaki çerçeve renkleri temadan gelir; oyunun kendi renkleri sabit kalır. */
function cPalette(t: AppPalette) {
  return {
    page: t.page,
    panel: t.surface,
    ink: t.ink,
    muted: t.muted,
    line: t.line,
    purple: t.accentInk,
    accent: t.accent,
    accentDepth: t.accentDepth,
    onAccent: t.onAccent,
    deck: '#151F37',
  };
}
type CPalette = ReturnType<typeof cPalette>;

function useThemed() {
  const palette = useThemePalette();
  return useMemo(() => {
    const c = cPalette(palette);
    return { c, s: makeStyles(c) };
  }, [palette]);
}
const markers = ['Sen', 'Sarı', 'Pembe', 'Yeşil'];
const gridX = Array.from({ length: columns - 1 }, (_, i) => i + 1);
const gridY = Array.from({ length: rows - 1 }, (_, i) => i + 1);
const nativeMotion = Platform.OS !== 'web';
const rays = [[.5, 0], [1, .5], [.5, 1], [0, .5]];
const slideMs = 118;

export default function IzArena() {
  const learning = useArcadeLesson(arenaLesson, 'Arenaya gir');
  const foreground = useGameForeground();
  if (learning.intro) return learning.intro;
  return <ArenaMatch active={foreground && !learning.paused} review={learning.review} remember={learning.remember} />;
}

function ArenaMatch({ active, review, remember }: { active: boolean; review: React.ReactNode; remember: () => void }) {
  const { c, s } = useThemed();
  const { mode } = useAppTheme();
  const viewport = useWindowDimensions();
  const [state, setState] = useState(newArena);
  const hud = useGameCodeHud('donguler_kosullar');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const reduced = useReducedLessonMotion();
  const width = Math.min(1020, viewport.width - 20, Math.max(300, (viewport.height - 206) * 4 / 3));
  const height = width * .75;
  const alive = state.bikes.slice(1).filter((bike) => bike.alive).length;
  const playing = active && state.phase === 'run';
  const countdown = active && state.phase === 'countdown';
  const roundEnded = state.phase === 'won' || state.phase === 'lost';
  const analysis = useGameReview(active && state.phase === 'question');

  useEffect(() => {
    if (!playing && !countdown) return;
    const timer = setInterval(() => setState(stepArena), countdown ? 850 : tickMs);
    return () => clearInterval(timer);
  }, [countdown, playing]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !playing) return;
    function steer(event: KeyboardEvent) {
      if (event.repeat) return;
      const turn = event.code === 'ArrowLeft' || event.code === 'KeyA' ? -1
        : event.code === 'ArrowRight' || event.code === 'KeyD' ? 1 : 0;
      if (!turn) return;
      event.preventDefault();
      pushCode(turn < 0 ? 'yon_degistir("sol")' : 'yon_degistir("sag")', 'İz bırakıyor');
      setState((current) => queueTurn(current, turn));
    }
    window.addEventListener('keydown', steer);
    return () => window.removeEventListener('keydown', steer);
  }, [playing, pushCode]);

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={s.page}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar right={<RememberLesson onPress={remember} />} />
      {review}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={[s.shell, { width }]}>
          <View style={s.header}>
            <View style={s.heading}>
              <Copy accessibilityRole="header" style={s.title}>İz Arenası</Copy>
              <Copy style={s.subtitle}>{alive} rakip kaldı</Copy>
            </View>
            <View style={s.life} accessibilityLabel={`Geri dönüş hakkı ${state.life ? 1 : 0}`}>
              <Feather name="heart" size={17} color={state.life ? c.purple : c.muted} />
              <Copy style={s.lifeText}>{state.life ? '1' : '0'}</Copy>
            </View>
          </View>
          <View style={[s.deck, { height }]} testID="iz-deck">
            <Deck bikes={state.bikes} trails={state.trails} bursts={state.bursts} tick={state.tick}
              playing={playing} width={width} height={height} reduced={reduced} />
            {playing && <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} compact={width < 500} />}
            {state.phase === 'question' && (
              <InStageChallengeOverlay
                question={hud.currentQuestion}
                mode="rescue"
                compact={width < 500}
                record={analysis.record}
                onResolve={(passed) => {
                  advanceQuestion();
                  if (passed) pushCode('if yol_acik and bos: motor_ac()', 'Geri döndün!');
                  setState((current) => arenaAnswer(current, passed ? 'and' : undefined));
                }}
              />
            )}
            {state.phase === 'ready' && <View style={s.center}>
              <Action onPress={() => {
                resetCode('if motor_acik: iz_birak()', `${hud.meta.label} mod`);
                setState((current) => ({ ...current, phase: 'countdown' }));
              }} style={s.primary}>
                <Feather name="play" size={17} color={c.onAccent} /><Copy style={s.primaryText}>Maçı başlat</Copy>
              </Action>
            </View>}
            {countdown && <View style={s.center} pointerEvents="none">
              <Copy style={s.countdown}>{state.count}</Copy>
            </View>}
            {roundEnded && <View style={s.shade}>
              <View style={s.dialog}>
                <Copy accessibilityRole="header" style={s.dialogTitle}>{state.phase === 'won' ? 'Arena senin!' : 'Maç bitti'}</Copy>
                <Copy style={s.body}>{state.phase === 'won' ? 'Son ayakta kalan motor sensin.'
                  : state.wrongAnswer ? 'Geri dönmek için iki koşulu and ile bağla.' : `${3 - alive} rakip elendi.`}</Copy>
                <GameReviewLink answers={analysis.answers} />
                <Action onPress={() => {
                  analysis.reset();
                  resetCode('if motor_acik: iz_birak()', 'Yeni maç');
                  setState({ ...newArena(), phase: 'countdown' });
                }} style={s.primary}>
                  <Feather name="rotate-ccw" size={17} color={c.onAccent} /><Copy style={s.primaryText}>Yeniden oyna</Copy>
                </Action>
              </View>
            </View>}
          </View>
          <View style={s.lineup}>
            {state.bikes.map((bike) => <View key={bike.id} style={[s.rider, !bike.alive && s.out]}>
              <View style={[s.dot, { backgroundColor: arenaColors[bike.id] }]} />
              <Copy style={s.riderText} accessibilityLabel={`${markers[bike.id]}, ${bike.alive ? 'oyunda' : 'elendi'}`}>{markers[bike.id]}</Copy>
            </View>)}
          </View>
          <View style={s.controls}>
            <Action onPress={() => {
              pushCode('yon_degistir("sol")', 'Sola kır');
              setState((current) => queueTurn(current, -1));
            }} disabled={!playing} style={s.turn} accessibilityLabel="Sola dön">
              <Feather name="corner-up-left" size={21} color={c.ink} /><Copy style={s.turnText}>Sola dön</Copy>
            </Action>
            <Action onPress={() => {
              pushCode('yon_degistir("sag")', 'Sağa kır');
              setState((current) => queueTurn(current, 1));
            }} disabled={!playing} style={s.turn} accessibilityLabel="Sağa dön">
              <Copy style={s.turnText}>Sağa dön</Copy><Feather name="corner-up-right" size={21} color={c.ink} />
            </Action>
          </View>
          <Copy style={s.help}>{Platform.OS === 'web' ? '← / → ile dön. Solan izler birazdan kaybolur.' : 'Motor hep ileri gider. Dönmek için düğmelere dokun.'}</Copy>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const Deck = memo(function Deck({ bikes, trails, bursts, tick, playing, width, height, reduced }: {
  bikes: Arena['bikes']; trails: Trail[]; bursts: Burst[]; tick: number; playing: boolean; width: number; height: number; reduced: boolean;
}) {
  const tile = width * .9 / columns;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Image source={scene.background} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
      <View style={{ position: 'absolute', left: width * .05, top: height * .05, width: tile * columns, height: tile * rows }}>
        {nativeMotion ? <>
          <Grid tile={tile} />
          {trails.map((trail) => <NativeTrail key={`${trail.id}-${trail.x}-${trail.y}`} trail={trail} tile={tile} opacity={fade(trail, tick)} />)}
        </> : <TrailCanvas trails={trails} tick={tick} tile={tile} />}
        {!nativeMotion && playing && !reduced && <style>{`[data-testid^="iz-position-"] { transition: transform ${slideMs}ms linear; }`}</style>}
        {bursts.map((burst) => <Crash key={`${burst.id}-${burst.tick}`} burst={burst} tile={tile} reduced={reduced} />)}
        {bikes.filter((bike) => bike.alive).map((bike) => <Bike key={bike.id} bike={bike} tile={tile} moving={playing && !reduced} />)}
      </View>
    </View>
  );
});

function fade(trail: Trail, tick: number) {
  return Math.min(1, (trail.expires - tick) / 10);
}

const Grid = memo(function Grid({ tile }: { tile: number }) {
  const { s } = useThemed();
  return <>
    {gridX.map((column) => <View key={column} style={[s.gridV, { left: column * tile }]} />)}
    {gridY.map((row) => <View key={row} style={[s.gridH, { top: row * tile }]} />)}
  </>;
});

const NativeTrail = memo(function NativeTrail({ trail, tile, opacity }: { trail: Trail; tile: number; opacity: number }) {
  const { s } = useThemed();
  const straight = (trail.from + 2) % 4 === trail.to;
  const horizontal = trail.to % 2 === 1;
  const color = arenaColors[trail.id];
  const x = trail.x * tile;
  const y = trail.y * tile;
  if (straight) return <View style={[s.beam, { left: x + (horizontal ? 0 : tile * .36), top: y + (horizontal ? tile * .36 : 0),
    width: tile * (horizontal ? 1 : .28), height: tile * (horizontal ? .28 : 1), backgroundColor: color, opacity }]} />;
  return <View style={[s.beam, { left: x, top: y, width: tile, height: tile, opacity }]}>
    {[trail.from, trail.to].map((dir) => (
      <View key={dir} style={[s.beam, {
        left: dir === 3 ? 0 : dir === 1 ? tile * .46 : tile * .36,
        top: dir === 0 ? 0 : dir === 2 ? tile * .46 : tile * .36,
        width: dir % 2 ? tile * .56 : tile * .28, height: dir % 2 ? tile * .28 : tile * .56, backgroundColor: color,
      }]} />
    ))}
  </View>;
});

const TrailCanvas = memo(function TrailCanvas({ trails, tick, tile }: { trails: Trail[]; tick: number; tile: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const width = columns * tile;
  const height = rows * tile;
  const scale = Math.min(2, globalThis.devicePixelRatio || 1);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, width, height);
    ctx.beginPath();
    ctx.strokeStyle = '#B7C7FF12';
    ctx.lineWidth = 1;
    for (const x of gridX) { ctx.moveTo(x * tile, 0); ctx.lineTo(x * tile, height); }
    for (const y of gridY) { ctx.moveTo(0, y * tile); ctx.lineTo(width, y * tile); }
    ctx.stroke();
    ctx.lineWidth = tile * .28;
    ctx.lineJoin = 'miter';
    for (const trail of trails) {
      const [fromX, fromY] = rays[trail.from];
      const [toX, toY] = rays[trail.to];
      ctx.strokeStyle = arenaColors[trail.id];
      ctx.globalAlpha = fade(trail, tick);
      ctx.beginPath();
      ctx.moveTo((trail.x + fromX) * tile, (trail.y + fromY) * tile);
      ctx.lineTo((trail.x + .5) * tile, (trail.y + .5) * tile);
      ctx.lineTo((trail.x + toX) * tile, (trail.y + toY) * tile);
      ctx.stroke();
    }
  }, [height, scale, tick, tile, trails, width]);
  return <canvas ref={canvas} width={Math.ceil(width * scale)} height={Math.ceil(height * scale)}
    aria-hidden="true" style={{ position: 'absolute', width, height, pointerEvents: 'none' }} />;
});

const Bike = memo(function Bike({ bike, tile, moving }: { bike: Arena['bikes'][number]; tile: number; moving: boolean }) {
  const { s } = useThemed();
  const size = tile * 1.83;
  const x = (bike.x + .5) * tile - size / 2;
  const y = (bike.y + .5) * tile - size / 2;
  const [position] = useState(() => new Animated.ValueXY({ x, y }));
  useLayoutEffect(() => {
    if (!nativeMotion) return;
    if (!moving) { position.setValue({ x, y }); return; }
    const animation = Animated.timing(position, { toValue: { x, y }, duration: slideMs, easing: Easing.linear, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [moving, position, x, y]);
  const transform = nativeMotion ? position.getTranslateTransform() : [{ translateX: x }, { translateY: y }];
  return <Animated.View testID={`iz-position-${bike.id}`} style={[s.beam, { left: 0, top: 0, width: size, height: size, transform }]}>
    <View testID={`iz-bike-${bike.id}`} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${(bike.dir * 90 + 180) % 360}deg` }] }]}>
      <Image style={StyleSheet.absoluteFill} source={riders[bike.id]} accessible={false} allowDownscaling={false} />
      <View style={[s.nose, { bottom: size * .01, width: Math.max(3, tile * .32), backgroundColor: arenaColors[bike.id] }]} />
    </View>
  </Animated.View>;
});

function Crash({ burst, tile, reduced }: { burst: Burst; tile: number; reduced: boolean }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(progress, { toValue: 1, duration: reduced ? 190 : 500,
      easing: Easing.out(Easing.cubic), useNativeDriver: nativeMotion });
    anim.start();
    return () => anim.stop();
  }, [progress, reduced]);
  const size = tile * 3.9;
  return <Animated.View style={{
    position: 'absolute', left: (burst.x + .5) * tile - size / 2, top: (burst.y + .5) * tile - size / 2,
    width: size, height: size,
    opacity: progress.interpolate({ inputRange: [0, .18, 1], outputRange: [.6, 1, 0] }),
    transform: [{ scale: reduced ? 1 : progress.interpolate({ inputRange: [0, 1], outputRange: [.25, 1.65] }) }],
  }}><Image source={spark} style={StyleSheet.absoluteFill} tintColor={arenaColors[burst.id]} accessible={false} /></Animated.View>;
}

const makeStyles = (c: CPalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page },
  scroll: { alignItems: 'center', paddingHorizontal: 10, paddingVertical: 9 },
  shell: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 46, alignItems: 'center', borderRadius: 12, backgroundColor: c.panel },
  heading: { flex: 1 },
  title: { color: c.ink, fontFamily: fonts.black, fontSize: 30, lineHeight: 36, letterSpacing: -.6 },
  subtitle: { color: c.muted, fontFamily: fonts.extraBold, fontSize: 13 },
  life: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, backgroundColor: c.panel, borderRadius: 14,
    borderWidth: 1, borderColor: c.line, borderBottomWidth: 4 },
  lifeText: { color: c.ink, fontFamily: fonts.black, fontSize: 16 },
  deck: { overflow: 'hidden', backgroundColor: c.deck, borderRadius: 14 },
  gridV: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: '#B7C7FF12' },
  gridH: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#B7C7FF12' },
  beam: { position: 'absolute' },
  nose: { position: 'absolute', alignSelf: 'center', height: 2, borderRadius: 2 },
  center: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  primary: { flexDirection: 'row', gap: 8, paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center', minHeight: 46, backgroundColor: c.accent, borderRadius: 14,
    borderBottomWidth: 4, borderBottomColor: c.accentDepth },
  primaryText: { color: c.onAccent, fontSize: 16, fontFamily: fonts.black },
  countdown: { color: c.purple, fontFamily: fonts.black, fontSize: 54, textShadowColor: c.page, textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 12 },
  shade: { ...StyleSheet.absoluteFill, backgroundColor: '#101529AD', alignItems: 'center', justifyContent: 'center', padding: 9 },
  dialog: { width: '100%', maxWidth: 384, padding: 10, gap: 5, backgroundColor: c.panel, borderColor: c.purple, borderWidth: 1, borderRadius: 14 },
  dialogTitle: { color: c.purple, fontSize: 23, lineHeight: 27, fontFamily: fonts.black },
  body: { color: c.ink, fontSize: 14, lineHeight: 19 },
  source: { color: c.ink, padding: 6, borderRadius: 7, backgroundColor: c.page, fontSize: 12, lineHeight: 17,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  blank: { color: c.purple },
  answers: { flexDirection: 'row', gap: 6 },
  answer: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: c.accent },
  lineup: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 5, paddingHorizontal: 3 },
  rider: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  out: { opacity: .48 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  riderText: { color: c.ink, fontFamily: fonts.extraBold, fontSize: 13 },
  controls: { flexDirection: 'row', gap: 8 },
  turn: { flex: 1, flexDirection: 'row', minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 10,
    backgroundColor: c.panel, borderColor: c.line, borderWidth: 1 },
  turnText: { color: c.ink, fontSize: 15, fontFamily: fonts.black },
  help: { color: c.muted, fontSize: 13, textAlign: 'center' },
});
