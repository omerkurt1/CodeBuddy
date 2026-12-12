import Feather from '@expo/vector-icons/Feather';
import { useAudioPlayer } from 'expo-audio';
import { Image } from 'expo-image';
import { GameTopBar } from '../components/GameFrame';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { RememberLesson, useArcadeLesson, useGameForeground, useReducedLessonMotion } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Action, Copy } from '../components/ui';
import { GameReview, useGameReview } from '../components/GameReview';
import { advanceFight, answerFight, arenaWidth, botProfiles, canDash, chapters, dashCapacity, enterChapter, fightLesson, fightQuestion, fighterClips, maxHealth, newFight, nextFightWave, specialReward, startWave, waveCount, type FightAnswer, type FightReward, type Move } from '../data/stickFight';
import { playCue } from '../data/demoAudio';
import { fonts } from '../theme';
import { useAppTheme, useThemePalette, type AppPalette } from '../ThemeProvider';

const art = {
  skyline: require('../../assets/cizgi-arenasi/background1.webp'),
  rooftops: require('../../assets/cizgi-arenasi/background2.webp'),
  player: require('../../assets/cizgi-arenasi/fighter.webp'),
  bot: require('../../assets/cizgi-arenasi/bot.webp'),
  yardBot: require('../../assets/cizgi-arenasi/bot-yard.webp'),
  ruinsBot: require('../../assets/cizgi-arenasi/bot-ruins.webp'),
  sword: require('../../assets/cizgi-arenasi/sword.webp'),
  tree: require('../../assets/cizgi-arenasi/tree1.webp'),
  grove: require('../../assets/cizgi-arenasi/tree2.webp'),
  tower: require('../../assets/cizgi-arenasi/building1.webp'),
  walls: require('../../assets/cizgi-arenasi/building3.webp'),
  rocks: require('../../assets/cizgi-arenasi/rocks.webp'),
  spark: require('../../assets/cizgi-arenasi/spark_05.webp'),
  light: require('../../assets/cizgi-arenasi/light_01.webp'),
};
/** Sahne dışındaki çerçeve renkleri temadan gelir; oyunun kendi renkleri sabit kalır. */
function cPalette(t: AppPalette) {
  return {
    night: t.page,
    panel: t.surface,
    text: t.ink,
    dim: t.muted,
    line: t.line,
    mint: t.accentInk,
    accent: t.accent,
    onAccent: t.onAccent,
    gold: t.highlightInk,
    red: t.danger,
    sky: '#31546B',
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
const armedFrames = { idle: 18, run: 26, dash: 34, hit: 40, fall: 44 } as const;
const arenaArt = [
  { sky: '#31546B', floor: '#172937', line: '#8FD7B8', light: '#F5DA9E' },
  { sky: '#457F87', floor: '#1D403C', line: '#BFDF89', light: '#FFF1C1' },
  { sky: '#9D6059', floor: '#392D40', line: '#EDBA86', light: '#FFE1A5' },
];
const dashButton = { move: 'dash', icon: 'wind', label: 'Sıyrıl', keys: ['L', 'C'] } as const;
const hitButtons = [
  { move: 'punch', icon: 'target', label: 'Yumruk', keys: ['N', 'Z'] },
  { move: 'kick', icon: 'zap', label: 'Tekme', keys: ['K', 'X'] },
  dashButton,
] as const;
const swordButtons = [{ move: 'slash', icon: 'zap', label: 'Kılıç salla', keys: ['N', 'K', 'J'] }, dashButton] as const;

export default function CizgiArenasi() {
  const learning = useArcadeLesson(fightLesson, 'Arenaya gir');
  const foreground = useGameForeground();
  return learning.intro ?? <FightScreen active={foreground && !learning.paused} review={learning.review} remember={learning.remember} />;
}

function FightScreen({ active, review, remember }: { active: boolean; review: ReactNode; remember: () => void }) {
  const { c, s } = useThemed();
  const { mode } = useAppTheme();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedLessonMotion();
  const [game, setGame] = useState(newFight);
  const hud = useGameCodeHud('donguler_kosullar');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const fightReview = useGameReview(active && game.phase === 'question');
  const hitSound = useAudioPlayer(require('../../assets/demo-audio/hit.wav'));
  const armorSound = useAudioPlayer(require('../../assets/demo-audio/armor.wav'));
  const burst = game.burst;
  useEffect(() => {
    if (!active || !burst) return;
    const effect = burst.blocked ? armorSound : hitSound;
    playCue(effect, burst.blocked ? .39 : .31);
  }, [active, armorSound, burst, hitSound]);

  const held = useRef(new Set<'ArrowLeft' | 'ArrowRight'>());
  const touch = useRef<-1 | 0 | 1>(0);
  const tap = useRef<-1 | 0 | 1>(0);
  const buffered = useRef<{ action: Move; until: number } | null>(null);
  const playing = active && game.phase === 'fight';
  const ticking = active && (playing || game.phase === 'round');
  const stageWidth = Math.min(1000, width - 24);
  const stageHeight = Math.max(300, Math.min(468, stageWidth * .55, height - 154));
  const spriteSize = Math.max(112, Math.min(249, stageWidth * .30, stageHeight * .70));
  const floor = stageHeight * .78;
  const scene = arenaArt[game.chapter];

  useEffect(() => {
    if (!ticking) return;
    let last: number | undefined;
    let id: number;
    function tick(now: number) {
      last ??= now;
      if (now - last >= 16) {
        const dt = Math.min(now - last, 50) / 1000;
        last = now;
        const keys = Number(held.current.has('ArrowRight')) - Number(held.current.has('ArrowLeft'));
        const direction = (touch.current || keys || tap.current) as -1 | 0 | 1;
        tap.current = 0;
        const input = buffered.current;
        if (input && now > input.until) buffered.current = null;
        setGame((current) => advanceFight(current, dt, direction, input && now <= input.until ? input.action : undefined));
      }
      id = requestAnimationFrame(tick);
    }
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [ticking]);

  useEffect(() => {
    if (!playing) {
      touch.current = 0;
      tap.current = 0;
      held.current.clear();
      buffered.current = null;
    }
    if (!playing || Platform.OS !== 'web') return;
    const keys = held.current;
    function down(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') {
        event.preventDefault();
        keys.add(event.code);
      }
      const attack = hitButtons.find((button) => button.keys.some((key) => 'Key' + key === event.code));
      if (attack || event.code === 'KeyJ') {
        event.preventDefault();
        if (!event.repeat) {
          const mv = attack?.move ?? 'slash';
          buffered.current = { action: mv, until: performance.now() + 150 };
          pushCode(`${mv}()`, `Dalga ${game.wave}`);
        }
      }
    }
    function up(event: KeyboardEvent) {
      if (event.code === 'ArrowLeft' || event.code === 'ArrowRight') keys.delete(event.code);
    }
    function clear() { keys.clear(); touch.current = 0; buffered.current = null; }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', clear);
      clear();
    };
  }, [playing, pushCode, game.wave]);

  function begin() {
    fightReview.reset();
    resetCode('dalga = 1', `${hud.meta.label} arena`);
    setGame(startWave(newFight(Math.floor(Math.random() * 30))));
  }
  function changeChapter() {
    pushCode(`bolum = ${game.chapter + 2}`, 'Yeni bölüm!');
    setGame(enterChapter);
  }
  function proceed(reward: FightReward) {
    pushCode(`odul = "${reward}"`, 'Sonraki dalga');
    setGame((state) => nextFightWave(state, reward));
  }

  const strike = game.move;
  const attackClip = strike?.kind === 'punch' ? (['punch', 'punchAlt', 'hook'] as const)[strike.variation]
    : strike?.kind === 'kick' && strike.variation === 1 ? 'kickAlt' : strike?.kind;
  const playerClip = game.phase === 'lost' ? 'fall' : strike?.kind === 'slash' || strike?.kind === 'dash' ? strike.kind
    : game.hurt > .73 ? 'hit' : attackClip ?? (game.moving ? 'run' : 'idle');
  const armedFrame = game.sword > 0 && playerClip in armedFrames
    ? armedFrames[playerClip as keyof typeof armedFrames] : undefined;
  const swordVisible = playerClip === 'slash' || armedFrame !== undefined;
  const playerElapsed = playerClip === 'fall' ? .48 : playerClip === 'hit' ? 1 - game.hurt : strike ? game.clock - strike.at : game.clock;
  const between = game.phase === 'question' || game.phase === 'reward';
  const question = between ? fightQuestion(game.chapter, game.wave) : undefined;
  const swordPrize = specialReward(game) === 'sword';
  const swordBroken = game.swordBroken > 0 && game.clock >= game.swordBroken && game.clock < game.swordBroken + 1.2;
  const burstAge = game.burst ? game.clock - game.burst.at : Infinity;
  const ended = game.phase === 'won' || game.phase === 'lost';
  const chapterGate = game.phase === 'ready' || game.phase === 'chapter';
  const actorMargin = spriteSize * .32;
  const x = (position: number) => actorMargin + position / arenaWidth * (stageWidth - actorMargin * 2);

  return <SafeAreaView edges={['bottom', 'left', 'right']} style={s.page}>
    <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    <GameTopBar right={<RememberLesson onPress={remember} />} />
    {review}
    <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
      <View style={[s.shell, { width: stageWidth }]}>
        <View style={s.top}>
          <Copy accessibilityRole="header" style={s.heading}>{`Çizgi Arenası · ${hud.meta.label}`}</Copy>
        </View>
        {ended ? <FightReview answers={game.answers} defeated={game.defeated} won={game.phase === 'won'}
          retry={game.phase === 'won' ? begin : changeChapter} /> : <>
          <View style={[s.stage, { height: stageHeight, backgroundColor: scene.sky }]} testID="cizgi-sahne">
            <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={[s.moon, { backgroundColor: scene.light }]} />
              {game.chapter === 0 ? <>
                <Image source={art.skyline} contentFit="fill" style={s.skyline} />
                <Image source={art.rooftops} contentFit="fill" style={s.rooftops} />
              </> : game.chapter === 1 ? <>
                <Image source={art.grove} style={[s.grove, { bottom: stageHeight - floor }]} contentFit="contain" />
                <Image source={art.tree} style={[s.tree, { bottom: stageHeight - floor }]} contentFit="contain" />
              </> : <>
                <Image source={art.tower} style={[s.tower, { bottom: stageHeight - floor }]} contentFit="contain" />
                <Image source={art.walls} style={[s.walls, { bottom: stageHeight - floor }]} contentFit="contain" />
                <Image source={art.rocks} style={[s.rocks, { bottom: stageHeight - floor }]} contentFit="contain" />
              </>}
              <View style={[s.ground, { top: floor, borderColor: scene.line, backgroundColor: scene.floor }]}>
                <View style={s.track} />
                <View style={s.trackMarkRow}>{Array.from({ length: 9 }, (_, i) => <View key={i} style={s.trackMark} />)}</View>
              </View>
              {!between && <>
                {game.aura && <Image source={art.light} tintColor={c.gold} style={{
                  position: 'absolute', width: spriteSize, height: spriteSize, left: x(game.x) - spriteSize / 2,
                  top: floor - spriteSize * .76, opacity: reduced ? .68 : .67 + Math.sin(game.clock * 10) * .22,
                }} />}
                <Actor source={swordVisible ? art.sword : art.player} rows={swordVisible ? 7 : 9}
                  firstFrame={armedFrame} variation={strike?.variation} x={x(game.x)} y={floor} size={spriteSize} facing={game.facing}
                  clip={playerClip} time={playerElapsed} reduced={reduced} />
                {game.bots.map((bot) => {
                  const armed = bot.kind === 'swordsman';
                  const profile = botProfiles[bot.kind];
                  const attackClip = armed ? 'slash' : bot.kind === 'brawler' && bot.combo === 1 ? 'kick' : 'punch';
                  const clip = bot.health === 0 ? 'fall' : bot.hurt > 0 ? 'hit' : bot.windup > 0 ? attackClip : bot.wait > 0 ? 'idle' : 'run';
                  const travel = bot.recoil ? Math.min(1, (game.clock - bot.recoil.at) / .4) : 1;
                  const rise = reduced ? 0 : 4 * travel * (1 - travel) * spriteSize * (bot.recoil?.lift ?? 0);
                  const attack = bot.windup > 0;
                  const time = clip === 'fall' ? game.clock - bot.fallen : clip === 'hit' ? (bot.recoil?.lift ? .39 : .29) - bot.hurt :
                    attack ? Math.max(0, (bot.combo === 1 && profile.strikes === 2 ? .33 : profile.windup) - bot.windup) : game.clock + bot.id * .17;
                  const source = armed ? art.ruinsBot : bot.kind === 'guard' ? art.yardBot : art.bot;
                  return <Actor key={bot.id} source={source} rows={armed ? 7 : 6} x={x(bot.x)} y={floor - rise} size={spriteSize} facing={bot.side}
                    firstFrame={armed && clip !== 'slash' && clip !== 'kick' && clip !== 'punch' ? armedFrames[clip] : undefined}
                    variation={armed && bot.combo === 1 ? 1 : 0} clip={clip} time={time} reduced={reduced} warning={attack} />;
                })}
                {game.burst && burstAge < .21 && <Image source={art.spark} tintColor={game.burst.gold ? c.gold : game.burst.blocked ? "#B4D7FA" : c.mint} style={{
                  position: 'absolute', width: 58, height: 58, left: x(game.burst.x) - 29, top: floor - spriteSize * .18 - 29,
                  opacity: 1 - burstAge * 3, transform: [{ scale: reduced ? 1 : .62 + burstAge * 3 }],
                }} />}
              </>}
            </View>
            <View pointerEvents="none" style={s.hud}>
              <View style={s.health} accessibilityLabel={`${game.health} / ${maxHealth} can`} testID="cizgi-can">
                <Feather name="heart" size={17} color={c.red} />
                {Array.from({ length: maxHealth }, (_, i) => <View key={i} style={[s.healthCell, i < game.health && s.fullHealth]} />)}
              </View>
              <View style={s.waveGroup}>
                <Copy style={s.wave}>Bölüm {game.chapter + 1}</Copy>
                <Copy style={s.wave} testID="cizgi-dalga">Dalga {game.wave}/{waveCount}</Copy>
              </View>
            </View>
            {game.aura && <View pointerEvents="none" style={s.aura} testID="cizgi-aura"><Feather name="zap" size={16} color={c.gold} /><Copy style={s.gold}>Aura hazır</Copy></View>}
            {!between && (game.sword > 0 || strike?.kind === 'slash' || swordBroken) && <View
              pointerEvents="none" style={s.swordStatus} testID="cizgi-kilic">
              <Feather name={swordBroken ? 'slash' : 'zap'} color={c.gold} size={17} />
              <Copy style={s.controlText}>{swordBroken ? 'Kılıç kırıldı' : `Kılıç · ${game.sword}/3`}</Copy>
            </View>}
            {game.phase === 'round' && <View pointerEvents="none" style={s.cover}>
              <View style={s.summary}><Copy style={s.dialogTitle}>{chapters[game.chapter].name}</Copy>
                <Copy style={s.mint}>Dalga {game.wave}</Copy></View>
            </View>}
            {chapterGate && <View style={s.cover}>
              <View style={s.summary}>
                <Copy accessibilityRole="header" style={s.dialogTitle}>
                  {game.phase === 'chapter' ? 'Bölüm tamam!' : chapters[0].name}
                </Copy>
                <Copy style={s.body}>{game.phase === 'chapter' ? chapters[game.chapter + 1].name : 'Üç bölüm, her bölümde üç dalga.'}</Copy>
                {game.phase === 'chapter' && <Copy style={s.mint}>İlk dalgadan sonra kılıç kazanabilirsin.</Copy>}
                <FightButton label={game.phase === 'chapter' ? 'Sonraki bölüm' : 'Dövüşe başla'}
                  onPress={game.phase === 'chapter' ? changeChapter : begin} primary />
              </View>
            </View>}
            {playing && <LiveCodeStrip entries={hud.liveEntries} level={hud.liveLevel} compact={stageWidth < 500} />}
            {between && question && game.phase === 'question' && (
              <InStageChallengeOverlay
                question={hud.currentQuestion}
                mode="boost"
                heading="Arena Ödül Kodu"
                rewardText={swordPrize ? 'Kılıç veya +1 Can' : 'Güç veya +1 Can'}
                compact={stageWidth < 500}
                record={fightReview.record}
                onResolve={(passed) => {
                  advanceQuestion();
                  if (passed) pushCode('if kod_dogru: odul_ac()', 'Ödül seç!');
                  setGame((state) => answerFight(state, passed ? question.answer : '__wrong__', 1000));
                }}
              />
            )}
            {between && question && game.phase === 'reward' && <View style={s.intermission}>
              <>
                <Copy accessibilityRole="header" style={s.dialogTitle}>Doğru! Ödülünü seç</Copy>
                <View style={s.options}>
                  <FightButton label="Can" note={game.health === maxHealth ? 'Canın dolu' : '+1 can'} icon="heart"
                    disabled={game.health === maxHealth} onPress={() => proceed('health')} />
                  {swordPrize ? <FightButton label="Kılıç" note="Kuşan · 3 savuruş" icon="shield" onPress={() => proceed('sword')} primary />
                    : <FightButton label="Güç" note="İlk isabet botu devirir" icon="zap" onPress={() => proceed('power')} primary />}
                </View>
              </>
            </View>}
          </View>
          {!between && <>
            <View style={s.staminaRow}>
              <Feather name={game.dashLocked ? 'lock' : 'wind'} color={game.dashLocked ? c.gold : c.mint} size={16} />
              <Copy style={s.staminaLabel}>{game.dashLocked ? 'Kondisyon doluyor' : 'Kondisyon'}</Copy>
              <View style={s.staminaCells} accessibilityRole="progressbar" accessibilityLabel="Kondisyon"
                accessibilityValue={{ min: 0, max: 3, now: Math.floor(game.stamina) }}
                testID="cizgi-kondisyon">
                {Array.from({ length: dashCapacity }, (_, i) => <View key={i} style={s.staminaCell}>
                  <View style={[s.staminaFill, { width: `${Math.min(1, Math.max(0, game.stamina - i)) * 100}%`,
                    backgroundColor: game.dashLocked ? c.gold : c.mint }]} />
                </View>)}
              </View>
            </View>
            <View style={s.controls}>
              <View style={s.directions}>
                {([-1, 1] as const).map((dir) => <Action key={dir} focusColor={c.mint}
                  accessibilityLabel={dir === -1 ? 'Sola git' : 'Sağa git'} disabled={!playing} style={s.arrow}
                  onPressIn={() => { touch.current = dir; tap.current = dir; }}
                  onPressOut={() => { if (touch.current === dir) touch.current = 0; }}
                  onPress={() => { if (!touch.current) tap.current = dir; }}>
                  <Feather name={dir < 0 ? 'chevron-left' : 'chevron-right'} size={26} color={c.text} />
                </Action>)}
              </View>
              <View style={s.attacks}>
                {(game.sword > 0 || strike?.kind === 'slash' ? swordButtons : hitButtons).map((button) => <Action key={button.move} focusColor={c.mint} accessibilityLabel={button.label}
                  disabled={!playing || (button.move === 'dash' && !canDash(game)) || (button.move === 'slash' && !game.sword)}
                  style={[s.attack, (button.move === 'kick' || button.move === 'slash') && s.kick]}
                  onPress={() => {
                    buffered.current = { action: button.move, until: performance.now() + 150 };
                    pushCode(`${button.move}()`, `Dalga ${game.wave}`);
                  }}>
                  <Feather name={button.icon} size={17} color={button.move === 'dash' || button.move === 'punch' ? c.mint : c.gold} />
                  <Copy style={s.controlText}>{button.move === 'slash' ? 'Savur' : button.label}</Copy>
                  {stageWidth >= 570 && Platform.OS === 'web' && <Copy style={s.key}>{button.keys.join(' / ')}</Copy>}
                </Action>)}
              </View>
            </View>
          </>}
        </>}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

function FightReview({ answers, defeated, won, retry }: {
  answers: readonly FightAnswer[]; defeated: number; won: boolean; retry: () => void;
}) {
  return <GameReview detail={`${won ? 'Arenayı tamamladın!' : 'Tur bitti.'} ${defeated} botu devirdin.`}
    retry={retry} retryLabel={won ? 'Yeniden oyna' : 'Bölümü tekrar oyna'} answers={answers.map((item) => {
      const question = fightQuestion(item.chapter, item.wave);
      return {
        ...item, label: `${chapters[item.chapter].name}, dalga ${item.wave}`,
        caption: `${question.text} Sen “${item.choice}” seçtin. ${question.feedback}`,
        code: `print(${question.value} ${question.answer} ${question.threshold})`,
        attempt: `print(${question.value} ${item.choice} ${question.threshold})`,
      };
    })} />;
}

function Actor({ source, rows, firstFrame, variation = 0, x, y, size, facing, clip, time, reduced, warning }: {
  source: number; rows: number; firstFrame?: number; variation?: number; x: number; y: number; size: number; facing: -1 | 1;
  clip: keyof typeof fighterClips; time: number; reduced: boolean; warning?: boolean;
}) {
  const { c, s } = useThemed();
  const [first, count] = fighterClips[clip];
  const repeat = clip === 'idle' || clip === 'run';
  const fps = clip === 'punch' || clip === 'punchAlt' || clip === 'hook' ? 20 : clip === 'kick' || clip === 'kickAlt' ? 13 : clip === 'slash' ? 12 : 17;
  const frame = Math.max(0, Math.floor(time * fps));
  const offset = clip === 'slash' ? variation * count : firstFrame ?? first;
  const index = offset + (repeat ? reduced && clip === 'idle' ? 0 : frame % count : Math.min(count - 1, frame));
  const frameHeight = size * 192 / 224;
  return <View style={[s.actor, { left: x - size / 2, top: y - size * (270 / 368), width: size, height: frameHeight, transform: [{ scaleX: facing }] }]}>
    <Image source={source} contentFit="fill" style={{
      position: 'absolute', width: size * 8, height: frameHeight * rows,
      top: -Math.floor(index / 8) * frameHeight, left: -(index % 8) * size,
    }} />
    {warning && <View style={s.warning}><Feather name="zap" size={15} color={c.gold} /></View>}
  </View>;
}

function FightButton({ label, note, onPress, primary, disabled, code, icon }: {
  label: string; note?: string; onPress: () => void; primary?: boolean; disabled?: boolean;
  code?: boolean; icon?: 'heart' | 'zap' | 'shield';
}) {
  const { c, s } = useThemed();
  const ink = primary ? c.onAccent : c.text;
  return <Action onPress={onPress} disabled={disabled} accessibilityLabel={label} focusColor={c.gold}
    style={[s.button, primary && s.primary, code && s.codeButton, note && s.reward]}>
    <View style={s.buttonLine}>
      {icon && <Feather name={icon} size={16} color={ink} />}
      <Copy style={[code ? s.choiceCode : s.buttonText, { color: ink }]}>{label}</Copy>
    </View>
    {note && <Copy style={[s.body, { color: primary ? c.onAccent : c.dim }]}>{note}</Copy>}
  </Action>;
}

const makeStyles = (c: CPalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: c.night },
  scroll: { flexGrow: 1, paddingTop: 16, paddingBottom: 24, alignItems: 'center' },
  shell: { gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  iconButton: { minHeight: 46, minWidth: 46, justifyContent: 'center', alignItems: 'center' },
  heading: { color: c.text, fontFamily: fonts.black, fontSize: 30, lineHeight: 36, letterSpacing: -0.6 },
  stage: { borderRadius: 15, overflow: 'hidden', position: 'relative', backgroundColor: c.sky, borderColor: c.line, borderWidth: 1 },
  moon: { position: 'absolute', top: '17%', right: '17%', width: 56, height: 56, borderRadius: 28, backgroundColor: '#F5DA9E' },
  skyline: { position: 'absolute', top: '32%', bottom: '17%', left: 0, right: 0, opacity: .55 },
  rooftops: { position: 'absolute', top: '51%', bottom: '14%', left: 0, right: 0, opacity: .52 },
  grove: { position: 'absolute', left: '3%', width: '54%', height: '51%', opacity: .68 },
  tree: { position: 'absolute', right: '4%', width: '35%', height: '64%', opacity: .82 },
  tower: { position: 'absolute', left: '3%', width: '50%', height: '58%', opacity: .67 },
  walls: { position: 'absolute', right: '2%', width: '38%', height: '43%', opacity: .79 },
  rocks: { position: 'absolute', left: '47%', width: '18%', height: '13%', opacity: .76 },
  ground: { backgroundColor: '#172937', position: 'absolute', bottom: 0, left: 0, right: 0, borderTopWidth: 3, borderColor: '#8FD7B8' },
  track: { marginTop: 17, height: 1, backgroundColor: '#4C6774' },
  trackMarkRow: { flexDirection: 'row', justifyContent: 'space-around', paddingTop: 13 },
  trackMark: { backgroundColor: '#799D9C', width: 13, height: 2, transform: [{ skewX: '-27deg' }] },
  actor: { position: 'absolute', overflow: 'hidden' },
  warning: { position: 'absolute', left: '52%', top: '32%', backgroundColor: c.night, padding: 3, borderRadius: 7 },
  hud: { position: 'absolute', top: 10, left: 10, right: 10, justifyContent: 'space-between', alignItems: 'center', flexDirection: 'row' },
  health: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 8, borderRadius: 8, backgroundColor: c.night },
  healthCell: { width: 14, height: 7, borderRadius: 2, backgroundColor: c.line },
  fullHealth: { backgroundColor: c.red },
  waveGroup: { flexDirection: 'row', gap: 4 },
  wave: { color: c.text, backgroundColor: c.night, borderRadius: 8, paddingVertical: 5, paddingHorizontal: 10, fontFamily: fonts.black, fontSize: 14 },
  aura: { position: 'absolute', top: 48, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5, padding: 6, backgroundColor: c.night, borderRadius: 6 },
  gold: { color: c.gold, fontFamily: fonts.black, fontSize: 13 },
  cover: { ...StyleSheet.absoluteFill, justifyContent: 'center', alignItems: 'center', padding: 14 },
  summary: { alignItems: 'center', gap: 9, borderRadius: 14, padding: 16, backgroundColor: c.night },
  intermission: { position: 'absolute', top: 45, bottom: 6, left: 7, right: 7, maxWidth: 500, alignSelf: 'center',
    borderRadius: 12, justifyContent: 'center', backgroundColor: c.night, gap: 6, paddingHorizontal: 14, paddingVertical: 8 },
  dialogTitle: { color: c.text, fontFamily: fonts.black, fontSize: 23, lineHeight: 26 },
  body: { color: c.dim, fontFamily: fonts.bold, fontSize: 14, lineHeight: 18 },
  code: { color: c.gold, fontFamily: 'monospace', fontSize: 15, lineHeight: 20, backgroundColor: c.panel, padding: 8, borderRadius: 6 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  button: { backgroundColor: c.panel, paddingHorizontal: 12, paddingVertical: 8, minHeight: 44, borderRadius: 8, borderColor: c.line, borderWidth: 1, justifyContent: 'center', alignSelf: 'flex-start' },
  primary: { backgroundColor: c.accent, borderColor: c.accent },
  buttonLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  buttonText: { fontFamily: fonts.black, fontSize: 16 },
  codeButton: { flexGrow: 1, alignItems: 'center' },
  choiceCode: { fontFamily: 'monospace', fontSize: 20 },
  reward: { minHeight: 63, flexGrow: 1, gap: 1 },
  hint: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 4 },
  mint: { color: c.mint, fontFamily: fonts.bold },
  staminaRow: { minHeight: 19, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 3 },
  staminaLabel: { color: c.dim, fontFamily: fonts.bold, fontSize: 12 },
  staminaCells: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  staminaCell: { width: 23, height: 6, backgroundColor: c.line, borderRadius: 2, overflow: 'hidden' },
  staminaFill: { height: '100%' },
  swordStatus: { position: 'absolute', left: 10, top: 46, flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 29,
    paddingHorizontal: 10, borderRadius: 8, backgroundColor: c.night, borderWidth: 1, borderColor: c.gold },
  controls: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, alignItems: 'center' },
  directions: { flexDirection: 'row', gap: 5 },
  arrow: { width: 45, height: 57, borderRadius: 10, backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  attacks: { flexDirection: 'row', flex: 1, justifyContent: 'flex-end', gap: 5 },
  attack: { flex: 1, maxWidth: 130, minWidth: 49, minHeight: 57, paddingHorizontal: 1, borderRadius: 10, backgroundColor: c.panel, borderColor: c.line, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  kick: { borderColor: '#997742' },
  controlText: { fontSize: 12, color: c.text, fontFamily: fonts.black },
  key: { color: c.dim, fontSize: 11, fontFamily: 'monospace' },
});
