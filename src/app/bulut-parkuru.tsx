import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { useAudioPlayer } from 'expo-audio';
import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import atlas from '../../assets/bulut-parkuru/atlas.json';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Action, Copy } from '../components/ui';
import { advanceDuck, cloudLesson, ground, newDuckRun, obstacleBottom, requestJump, reviveDuck, routes, sceneHeight, type Runner } from '../data/bulutParkuru';
import { playCue } from '../data/demoAudio';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';
import { GameTopBar, useFrameColors, useFrameStyles } from '../components/GameFrame';

const art = {
  forest: require('../../assets/bulut-parkuru/forest.webp'),
  winterSky: require('../../assets/bulut-parkuru/winterSky.webp'),
  snowLeft: require('../../assets/bulut-parkuru/snowLeft.webp'),
  snowTurf: require('../../assets/bulut-parkuru/snowTurf.webp'),
  snowRight: require('../../assets/bulut-parkuru/snowRight.webp'),
  crate: require('../../assets/bulut-parkuru/crate.webp'),
  stomper: require('../../assets/bulut-parkuru/stomper.webp'),
  sky: require('../../assets/bulut-parkuru/sky.webp'),
  clouds: require('../../assets/bulut-parkuru/clouds.webp'),
  hills: require('../../assets/bulut-parkuru/hills.webp'),
  left: require('../../assets/bulut-parkuru/left.webp'),
  turf: require('../../assets/bulut-parkuru/turf.webp'),
  right: require('../../assets/bulut-parkuru/right.webp'),
  rock: require('../../assets/bulut-parkuru/rock.webp'),
  barrel: require('../../assets/bulut-parkuru/barrel.webp'),
  star: require('../../assets/bulut-parkuru/star.webp'),
  sign: require('../../assets/bulut-parkuru/sign.webp'),
  duck: require('../../assets/bulut-parkuru/ducky.webp'),
};
const c = { page: '#E7F5FC', ink: '#152E48', inkSoft: '#385570', blue: '#15556F', white: '#FAFEFF', line: '#AACFDB', peach: '#FFE29E', code: '#143851' };

export default function BulutParkuru() {
  const learning = useArcadeLesson(cloudLesson, 'Parkura geç');
  const foreground = useGameForeground();
  if (learning.intro) return learning.intro;
  return <DuckRun active={foreground && !learning.paused} review={learning.review} remember={learning.remember} />;
}

function DuckRun({ active, review, remember }: { active: boolean; review: React.ReactNode; remember: () => void }) {
  const f = useFrameStyles();
  const fc = useFrameColors();
  const { mode } = useAppTheme();
  const viewport = useWindowDimensions();
  const [game, setGame] = useState(newDuckRun);
  const hud = useGameCodeHud('tur_donusumu');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const layout = routes[game.route];
  const starSound = useAudioPlayer(require('../../assets/demo-audio/star.wav'));
  const lastStarCount = useRef(0);
  useEffect(() => {
    if (active && game.stars.length > lastStarCount.current) {
      playCue(starSound, .33);
    }
    lastStarCount.current = game.stars.length;
  }, [active, game.stars.length, starSound]);
  const [loaded, setLoaded] = useState(Platform.OS !== 'web');
  const [loadError, setLoadError] = useState(false);
  const reduced = useReducedLessonMotion();
  const wide = viewport.width >= 650;
  const width = Math.max(240, Math.min(viewport.width - 22, 960, wide ? (viewport.height - 190) * 2.24 : Infinity));
  const logicalWidth = wide ? 640 : 390;
  const height = width / logicalWidth * sceneHeight;
  const playing = active && game.phase === 'run';
  const running = active && (playing || game.phase === 'revive');
  const analysis = useGameReview(active && game.phase === 'question');

  useEffect(() => {
    if (!running) return;
    let frameId: number;
    let last: number | undefined;
    function tick(now: number) {
      last ??= now;
      if (now - last >= 24) {
        const dt = Math.min(now - last, 64) / 1000;
        last = now;
        setGame((previous) => advanceDuck(previous, dt));
      }
      frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [running]);
  useEffect(() => {
    if (Platform.OS !== 'web' || !playing) return;
    function key(event: KeyboardEvent) {
      const pressedButton = event.target instanceof HTMLElement && event.target.closest('button, [role="button"]');
      if (!event.repeat && (event.code === 'ArrowUp' || event.code === 'Space' && !pressedButton)) {
        event.preventDefault();
        pushCode(hud.difficulty === 'kolay' ? 'zipla()' : 'zipla(yukseklik=12)', 'Engeli aş!');
        setGame(requestJump);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing, pushCode, hud.difficulty]);

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[s.page, f.page]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar right={<RememberLesson onPress={remember} />} />
      {review}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={[s.shell, { width }]}>
          <View style={s.top}>
            <Copy accessibilityRole="header" style={[s.title, f.ink]}>Bulut Parkuru</Copy>
            <View style={[s.stars, f.secondary]} accessibilityLabel={`${game.stars.length} yıldız`}>
              <Image source={art.star} style={s.starIcon} accessible={false} />
              <Copy style={[s.starNumber, f.ink]}>{game.stars.length}</Copy>
            </View>
          </View>
          {game.phase === 'ready' && <View style={s.routes}>
            {routes.map(({ name }, index) => <Action key={name} accessibilityLabel={name}
              accessibilityState={{ selected: index === game.route }} onPress={() => setGame(newDuckRun(index))}
              style={[s.route, f.secondary, index === game.route && f.selected]}>
              <Copy style={[s.routeLabel, f.ink]}>{name}</Copy>
            </Action>)}
          </View>}
          <View style={[s.stage, f.stage, { height }]} testID="bulut-stage">
            {Platform.OS === 'web' ? <Canvas game={game} width={width} height={height} logicalWidth={logicalWidth}
              reduced={reduced} ready={setLoaded} failed={setLoadError} /> : <NativeScene game={game} width={width} logicalWidth={logicalWidth} reduced={reduced} />}
            <View pointerEvents="none" style={s.progress} testID="bulut-progress" accessibilityRole="progressbar"
              accessibilityLabel="Parkur ilerlemesi" aria-valuemin={0} aria-valuemax={layout.finish} aria-valuenow={Math.round(game.x)}>
              <View style={[s.completion, { width: `${game.x / layout.finish * 100}%` }]} />
            </View>
            {playing && <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} compact={!wide} />}
            {playing && <Pressable accessibilityLabel="Parkura dokun ve zıpla" onTouchStart={() => {
                pushCode('zipla()', 'Parkurda zıpladı');
                setGame(requestJump);
              }}
              onPressIn={() => {
                pushCode('zipla()', 'Parkurda zıpladı');
                setGame(requestJump);
              }} style={StyleSheet.absoluteFill} />}
            {game.phase === 'question' && (
              <InStageChallengeOverlay
                question={hud.currentQuestion}
                mode="rescue"
                liveContext={`${layout.name} · Yıldız: ${game.stars.length}`}
                compact={!wide}
                record={analysis.record}
                onResolve={(passed) => {
                  advanceQuestion();
                  if (passed) pushCode('can = can + int("1")', 'Metin "1" sayıya çevrildi: +1 can!');
                  setGame((state) => reviveDuck(state, passed ? 'int' : undefined));
                }}
              />
            )}
            {game.phase === 'ready' && <View style={s.center}>
              {loadError ? <Copy style={s.status}>Parkur görselleri yüklenemedi. Sayfayı yenile.</Copy>
                : !loaded ? <Copy style={s.status}>Parkur hazırlanıyor…</Copy>
                  : <Action onPress={() => {
                    resetCode('kosu = True', `${hud.meta.label} parkur`);
                    setGame({ ...newDuckRun(game.route), phase: 'run' });
                  }} style={[s.primary, f.primary]}>
                    <Feather name="play" size={18} color={fc.onAccent} /><Copy style={[s.actionLabel, f.onPrimary]}>Koşuya başla</Copy>
                  </Action>}
            </View>}
            {game.phase === 'revive' && <View style={s.center} pointerEvents="none">
              <Copy style={s.status}>int() işe yaradı. Ördek bir can kazandı!</Copy>
            </View>}
            {(game.phase === 'won' || game.phase === 'lost') && <View style={s.shade}>
              <View style={s.dialog}>
                <Copy accessibilityRole="header" style={s.dialogTitle}>{game.phase === 'won' ? 'Finişe ulaştın!' : 'Koşu bitti'}</Copy>
                <Copy style={s.body}>{game.wrong ? 'int() ile metni tam sayıya çevirebilirsin.' : `${game.stars.length} / ${layout.stars.length} yıldız topladın.`}</Copy>
                <GameReviewLink answers={analysis.answers} codeLog={hud.liveEntries} />
                {game.phase === 'won' && game.route + 1 < routes.length && <Action style={[s.primary, f.primary]}
                  onPress={() => { analysis.reset(); setGame(newDuckRun(game.route + 1)); }}>
                  <Copy style={[s.actionLabel, f.onPrimary]}>Sonraki parkur</Copy>
                </Action>}
                <Action style={[s.primary, f.primary]} onPress={() => { analysis.reset(); setGame({ ...newDuckRun(game.route), phase: 'run' }); }}>
                  <Feather name="rotate-ccw" size={17} color={fc.onAccent} /><Copy style={[s.actionLabel, f.onPrimary]}>Yeniden oyna</Copy>
                </Action>
              </View>
            </View>}
          </View>
          <View style={s.bottom}>
            <View style={s.instructions}>
              <Copy style={[s.instruction, f.ink]}>{Platform.OS === 'web' ? 'Dokun veya Boşluk tuşuna bas.' : 'Zıplamak için ekrana dokun.'}</Copy>
              <Copy style={[s.life, f.muted]}>{game.spent ? 'Ekstra can kullanıldı' : '1 geri dönüş hakkı'}</Copy>
            </View>
            <Action accessibilityLabel="Zıpla" disabled={!playing} onPress={() => {
              pushCode('zipla()', 'Engel geçişi');
              setGame(requestJump);
            }} style={[s.jump, f.primary]}>
              <Feather name="arrow-up" size={17} color={fc.onAccent} /><Copy style={[s.jumpText, f.onPrimary]}>Zıpla</Copy>
            </Action>
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type Piece = { id: string; key: keyof typeof art; x: number; y: number; w: number; h: number; frame?: number };
function drawings(game: Runner, width: number, reduced: boolean) {
  const camera = Math.max(0, game.x - 97);
  const pieces: Piece[] = [];
  function draw(id: string, key: Piece['key'], x: number, y: number, w: number, h: number, frame?: number) {
    if (x < width && x + w > 0) pieces.push({ id, key, x, y, w, h, frame });
  }
  const layout = routes[game.route];
  draw('sky', game.route === 1 ? 'forest' : game.route === 2 ? 'winterSky' : 'sky', 0, 0, width, sceneHeight);
  if (game.route === 0) for (const [key, factor] of [['clouds', .13], ['hills', .27]] as const) {
    const backdropWidth = Math.max(510, width);
    const offset = reduced ? 0 : (camera * factor) % backdropWidth;
    draw(key, key, -offset, 0, backdropWidth + 1, sceneHeight);
    draw(`${key}-2`, key, backdropWidth - offset, 0, backdropWidth + 1, sceneHeight);
  }
  const [tileLeft, tileMiddle, tileRight] = game.route === 2
    ? ['snowLeft', 'snowTurf', 'snowRight'] as const : ['left', 'turf', 'right'] as const;
  for (const [start, end, top = ground] of layout.islands) {
    const cap = 39;
    const middle = end - start - cap * 2;
    const tiles = Math.ceil(middle / 42);
    const step = middle / tiles;
    draw(`left-${start}`, tileLeft, start - camera, top, cap + .4, sceneHeight - top);
    for (let index = 0; index < tiles; index++) {
      draw(`turf-${start}-${index}`, tileMiddle, start + cap + step * index - camera, top, step + .4, sceneHeight - top);
    }
    draw(`right-${start}`, tileRight, end - cap - camera, top, cap, sceneHeight - top);
  }
  for (const item of layout.obstacles) {
    const bottom = obstacleBottom(item, game.route, game.x);
    draw(`obstacle-${item.x}`, item.kind, item.x - camera, bottom - item.h, item.w, item.h);
  }
  for (const star of layout.stars) {
    if (!game.stars.includes(star.id)) draw(`star-${star.id}`, 'star', star.x - camera - 10, star.y - 10, 20, 20);
  }
  draw('finish', 'sign', layout.finish - camera, (layout.islands.at(-1)?.[2] ?? ground) - 57, 43, 57);
  const pose = game.phase === 'question' || game.phase === 'lost' ? 'hurt'
    : game.phase !== 'run' ? 'idle' : game.grounded ? 'run' : game.vy < 0 ? 'rise' : 'fall';
  const [offset, length] = atlas.clips[pose];
  const frame = offset + (pose === 'hurt' ? length - 1 : reduced ? 0
    : pose === 'run' ? Math.floor(game.poseAge * 22) % length : Math.min(length - 1, Math.floor(game.poseAge * 17)));
  const h = 58;
  const w = h * atlas.width / atlas.height;
  draw('duck', 'duck', game.x - w / 2 - camera, Math.min(game.feet, sceneHeight - 6) - h * atlas.feet[frame] / atlas.height, w, h, frame);
  return pieces;
}

function Canvas({ game, width, height, logicalWidth, reduced, ready, failed }: {
  game: Runner; width: number; height: number; logicalWidth: number; reduced: boolean;
  ready: (value: boolean) => void; failed: (value: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [textures, setTextures] = useState<Map<string, HTMLImageElement>>();
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  useEffect(() => {
    let active = true;
    const tasks = Object.entries(art).map(async ([key, module]) => {
      const bitmap = new window.Image();
      bitmap.src = Asset.fromModule(module).uri;
      await bitmap.decode();
      return [key, bitmap] as const;
    });
    Promise.all(tasks).then((entries) => {
      if (active) { setTextures(new Map(entries)); ready(true); }
    }).catch(() => { if (active) failed(true); });
    return () => { active = false; };
  }, [failed, ready]);
  useLayoutEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || !textures) return;
    ctx.setTransform(width * dpr / logicalWidth, 0, 0, height * dpr / sceneHeight, 0, 0);
    ctx.clearRect(0, 0, logicalWidth, sceneHeight);
    for (const item of drawings(game, logicalWidth, reduced)) {
      const bitmap = textures.get(item.key);
      if (!bitmap) continue;
      if (item.frame === undefined) ctx.drawImage(bitmap, item.x, item.y, item.w, item.h);
      else ctx.drawImage(bitmap, item.frame % atlas.columns * atlas.width, Math.floor(item.frame / atlas.columns) * atlas.height,
        atlas.width, atlas.height, item.x, item.y, item.w, item.h);
    }
  }, [dpr, game, height, logicalWidth, reduced, textures, width]);
  return <canvas ref={canvas} width={Math.ceil(width * dpr)} height={Math.ceil(height * dpr)} aria-hidden
    style={{ position: 'absolute', width, height, pointerEvents: 'none' }} />;
}

function NativeScene({ game, width, logicalWidth, reduced }: { game: Runner; width: number; logicalWidth: number; reduced: boolean }) {
  const unit = width / logicalWidth;
  return <View style={StyleSheet.absoluteFill} pointerEvents="none">
    {drawings(game, logicalWidth, reduced).map((item) => {
      const box = { position: 'absolute' as const, left: item.x * unit, top: item.y * unit, width: item.w * unit, height: item.h * unit };
      if (item.frame === undefined) return <Image key={item.id} source={art[item.key]} style={box} contentFit="fill" accessible={false} />;
      return <View key={item.id} style={[box, s.clip]}>
        <Image source={art.duck} contentFit="fill" allowDownscaling={false} accessible={false} style={{
          position: 'absolute', width: item.w * atlas.columns * unit, height: item.h * atlas.rows * unit,
          left: -(item.frame % atlas.columns) * item.w * unit, top: -Math.floor(item.frame / atlas.columns) * item.h * unit,
        }} />
      </View>;
    })}
  </View>;
}

const s = StyleSheet.create({
  routes: { flexDirection: 'row', gap: 5 },
  route: { flex: 1, paddingHorizontal: 5, paddingVertical: 7, borderRadius: 12, borderWidth: 1, borderColor: c.line, backgroundColor: c.white, justifyContent: 'center', alignItems: 'center' },
  routeActive: { backgroundColor: c.peach, borderColor: '#997331' },
  routeLabel: { color: c.ink, fontFamily: fonts.black, textAlign: 'center', fontSize: 12 },

  page: { flex: 1, backgroundColor: c.page },
  scroll: { alignItems: 'center', paddingHorizontal: 11, paddingTop: 16, paddingBottom: 24 },
  shell: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 46, alignItems: 'center', borderRadius: 12, backgroundColor: c.white },
  title: { flex: 1, fontFamily: fonts.black, color: c.ink, fontSize: 30, lineHeight: 36, letterSpacing: -.6 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: c.white, borderRadius: 14 },
  starIcon: { width: 19, height: 19 },
  starNumber: { color: c.ink, fontFamily: fonts.black, fontSize: 16 },
  stage: { overflow: 'hidden', borderRadius: 18, backgroundColor: '#88DBF3' },
  clip: { overflow: 'hidden' },
  progress: { position: 'absolute', left: 12, right: 12, top: 11, height: 4, backgroundColor: '#16374F54', borderRadius: 4, overflow: 'hidden' },
  completion: { height: '100%', backgroundColor: c.peach },
  center: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center' },
  status: { color: c.ink, fontFamily: fonts.black, backgroundColor: c.white, borderRadius: 10, padding: 9 },
  primary: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, paddingHorizontal: 16, minHeight: 46, borderRadius: 14 },
  actionLabel: { color: c.ink, fontFamily: fonts.black, fontSize: 16 },
  shade: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', padding: 9, backgroundColor: '#15345040' },
  dialog: { width: '100%', maxWidth: 320, padding: 11, gap: 5, backgroundColor: c.white, borderRadius: 13, borderWidth: 1, borderColor: c.line },
  dialogTitle: { fontFamily: fonts.black, color: c.ink, fontSize: 22, lineHeight: 26 },
  body: { color: c.inkSoft, fontSize: 14, lineHeight: 19 },
  source: { backgroundColor: c.code, color: c.white, fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }),
    fontSize: 14, lineHeight: 19, padding: 7, borderRadius: 8 },
  blank: { color: c.peach },
  options: { flexDirection: 'row', gap: 7 },
  choice: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: c.peach },
  bottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  instructions: { flex: 1, minWidth: 130 },
  instruction: { color: c.ink, fontFamily: fonts.extraBold, fontSize: 14 },
  life: { color: c.inkSoft, fontSize: 13 },
  jump: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
    minHeight: 50, paddingHorizontal: 18, borderRadius: 14 },
  jumpText: { color: c.white, fontSize: 16, fontFamily: fonts.black },
});
