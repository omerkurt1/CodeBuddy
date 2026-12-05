import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import atlas from '../../assets/bulut-parkuru/atlas.json';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LifeQuestion } from '../components/LifeQuestion';
import { Action, Copy } from '../components/ui';
import { advanceDuck, cloudLesson, finishX, ground, islands, newDuckRun, obstacles, requestJump, reviveDuck, sceneHeight, stars, type Runner } from '../data/bulutParkuru';
import { fonts } from '../theme';

const art = {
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
  const viewport = useWindowDimensions();
  const [game, setGame] = useState(newDuckRun);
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
        setGame(requestJump);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [playing]);

  return (
    <SafeAreaView style={s.page}>
      <StatusBar style="dark" />
      {review}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={[s.shell, { width }]}>
          <View style={s.top}>
            <Action accessibilityLabel="Oyunlar" onPress={() => router.replace('/oyunlar')} style={s.back}>
              <Feather name="arrow-left" size={22} color={c.ink} />
            </Action>
            <Copy accessibilityRole="header" style={s.title}>Bulut Parkuru</Copy>
            <View style={s.stars} accessibilityLabel={`${game.stars.length} yıldız`}>
              <Image source={art.star} style={s.starIcon} accessible={false} />
              <Copy style={s.starNumber}>{game.stars.length}</Copy>
            </View>
          </View>
          <RememberLesson onPress={remember} ink={c.blue} />
          {game.phase === 'question' && <LifeQuestion record={analysis.record} prompt="Tırnak içindeki 1’i tam sayıya çevir." code={'can = can + ___("1")'}
            answer="int" feedback="Tırnak içindeki 1 bir metin. Toplamadan önce sayıya çevirmelisin."
            hints={['Python, tırnak içindeki rakamı metin gibi okur. Tam sayı elde etmek için türünü değiştir.',
              '"4" bir metindir. int("4") ise 4 sayısını verir.']}
            resolve={(value) => setGame((state) => reviveDuck(state, value))} />}
          <View style={[s.stage, { height }]} testID="bulut-stage">
            {Platform.OS === 'web' ? <Canvas game={game} width={width} height={height} logicalWidth={logicalWidth}
              reduced={reduced} ready={setLoaded} failed={setLoadError} /> : <NativeScene game={game} width={width} logicalWidth={logicalWidth} reduced={reduced} />}
            <View pointerEvents="none" style={s.progress} testID="bulut-progress" accessibilityRole="progressbar"
              accessibilityLabel="Parkur ilerlemesi" aria-valuemin={0} aria-valuemax={finishX} aria-valuenow={Math.round(game.x)}>
              <View style={[s.completion, { width: `${game.x / finishX * 100}%` }]} />
            </View>
            {playing && <Pressable accessibilityLabel="Parkura dokun ve zıpla" onTouchStart={() => setGame(requestJump)}
              onPressIn={() => setGame(requestJump)} style={StyleSheet.absoluteFill} />}
            {game.phase === 'ready' && <View style={s.center}>
              {loadError ? <Copy style={s.status}>Parkur görselleri yüklenemedi. Sayfayı yenile.</Copy>
                : !loaded ? <Copy style={s.status}>Parkur hazırlanıyor…</Copy>
                  : <Action onPress={() => setGame({ ...newDuckRun(), phase: 'run' })} style={s.primary}>
                    <Feather name="play" size={18} color={c.ink} /><Copy style={s.actionLabel}>Koşuya başla</Copy>
                  </Action>}
            </View>}
            {game.phase === 'revive' && <View style={s.center} pointerEvents="none">
              <Copy style={s.status}>int() işe yaradı. Ördek bir can kazandı!</Copy>
            </View>}
            {(game.phase === 'won' || game.phase === 'lost') && <View style={s.shade}>
              <View style={s.dialog}>
                <Copy accessibilityRole="header" style={s.dialogTitle}>{game.phase === 'won' ? 'Finişe ulaştın!' : 'Koşu bitti'}</Copy>
                <Copy style={s.body}>{game.wrong ? 'int() ile metni tam sayıya çevirebilirsin.' : `${game.stars.length} / ${stars.length} yıldız topladın.`}</Copy>
                <GameReviewLink answers={analysis.answers} />
                <Action style={s.primary} onPress={() => { analysis.reset(); setGame({ ...newDuckRun(), phase: 'run' }); }}>
                  <Feather name="rotate-ccw" size={17} color={c.ink} /><Copy style={s.actionLabel}>Yeniden oyna</Copy>
                </Action>
              </View>
            </View>}
          </View>
          <View style={s.bottom}>
            <View style={s.instructions}>
              <Copy style={s.instruction}>{Platform.OS === 'web' ? 'Dokun veya Boşluk tuşuna bas.' : 'Zıplamak için ekrana dokun.'}</Copy>
              <Copy style={s.life}>{game.spent ? 'Ekstra can kullanıldı' : '1 geri dönüş hakkı'}</Copy>
            </View>
            <Action accessibilityLabel="Zıpla" disabled={!playing} onPress={() => setGame(requestJump)} style={s.jump}>
              <Feather name="arrow-up" size={17} color={c.white} /><Copy style={s.jumpText}>Zıpla</Copy>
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
  draw('sky', 'sky', 0, 0, width, sceneHeight);
  for (const [key, factor] of [['clouds', .13], ['hills', .27]] as const) {
    const backdropWidth = Math.max(510, width);
    const offset = reduced ? 0 : (camera * factor) % backdropWidth;
    draw(key, key, -offset, 0, backdropWidth + 1, sceneHeight);
    draw(`${key}-2`, key, backdropWidth - offset, 0, backdropWidth + 1, sceneHeight);
  }
  for (const [start, end] of islands) {
    const cap = 39;
    const middle = end - start - cap * 2;
    const tiles = Math.ceil(middle / 42);
    const step = middle / tiles;
    draw(`left-${start}`, 'left', start - camera, ground, cap + .4, 68);
    for (let index = 0; index < tiles; index++) {
      draw(`turf-${start}-${index}`, 'turf', start + cap + step * index - camera, ground, step + .4, 68);
    }
    draw(`right-${start}`, 'right', end - cap - camera, ground, cap, 68);
  }
  for (const item of obstacles) draw(`obstacle-${item.x}`, item.kind, item.x - camera, ground - item.h, item.w, item.h);
  for (const star of stars) {
    if (!game.stars.includes(star.id)) draw(`star-${star.id}`, 'star', star.x - camera - 10, star.y - 10, 20, 20);
  }
  draw('finish', 'sign', finishX - camera, ground - 57, 43, 57);
  const pose = game.phase === 'question' || game.phase === 'lost' ? 'hurt'
    : game.phase !== 'run' ? 'idle' : game.grounded ? 'run' : game.vy < 0 ? 'rise' : 'fall';
  const [offset, length] = atlas.clips[pose];
  const frame = offset + (pose === 'hurt' ? length - 1 : reduced ? 0
    : pose === 'run' ? Math.floor(game.poseAge * 22) % length : Math.min(length - 1, Math.floor(game.poseAge * 17)));
  const h = 58;
  const w = h * atlas.width / atlas.height;
  draw('duck', 'duck', game.x - w / 2 - camera, Math.min(game.feet, sceneHeight - 6) - h + 2, w, h, frame);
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
  page: { flex: 1, backgroundColor: c.page },
  scroll: { alignItems: 'center', paddingHorizontal: 11, paddingVertical: 10 },
  shell: { gap: 10 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  back: { width: 46, alignItems: 'center', borderRadius: 12, backgroundColor: c.white },
  title: { flex: 1, fontFamily: fonts.black, color: c.ink, fontSize: 25, lineHeight: 31, letterSpacing: -.6 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 9, backgroundColor: c.white, borderRadius: 10 },
  starIcon: { width: 19, height: 19 },
  starNumber: { color: c.ink, fontFamily: fonts.black, fontSize: 16 },
  stage: { overflow: 'hidden', borderRadius: 15, backgroundColor: '#88DBF3' },
  clip: { overflow: 'hidden' },
  progress: { position: 'absolute', left: 12, right: 12, top: 11, height: 4, backgroundColor: '#16374F54', borderRadius: 4, overflow: 'hidden' },
  completion: { height: '100%', backgroundColor: c.peach },
  center: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center' },
  status: { color: c.ink, fontFamily: fonts.black, backgroundColor: c.white, borderRadius: 10, padding: 9 },
  primary: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 7, paddingHorizontal: 12, borderRadius: 10, backgroundColor: c.peach },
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
    minHeight: 50, paddingHorizontal: 13, backgroundColor: c.blue, borderRadius: 11 },
  jumpText: { color: c.white, fontSize: 16, fontFamily: fonts.black },
});
