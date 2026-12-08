import { GameReviewLink, useGameReview } from './GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  advanceRunner, answerEvent, answers, approach, eventDuration, jumpDuration, railWarningDuration, retrySection,
  runnerLesson, sections, startRunner, steer,
} from '../data/railRunner';
import { fonts } from '../theme';
import { useArcadeLesson, useGameForeground, useReducedLessonMotion } from './LessonIntro';
import { Action, Copy } from './ui';
import { MenuButton } from './MenuButton';

const art = {
  background: require('../../assets/playground/rails.webp'),
  actor: require('../../assets/playground/runner.webp'),
  barrier: require('../../assets/playground/barrier.webp'),
  train: require('../../assets/playground/train.webp'),
  star: require('../../assets/playground/star.webp'),
};
const sprint = [
  require('../../assets/playground/run-0.webp'), require('../../assets/playground/run-1.webp'),
  require('../../assets/playground/run-2.webp'), require('../../assets/playground/run-3.webp'),
  require('../../assets/playground/run-4.webp'), require('../../assets/playground/run-5.webp'),
  require('../../assets/playground/run-6.webp'), require('../../assets/playground/run-7.webp'),
];
const jump = [
  require('../../assets/playground/jump-0.webp'), require('../../assets/playground/jump-1.webp'),
  require('../../assets/playground/jump-2.webp'), require('../../assets/playground/jump-3.webp'),
];
const sleepers = Array.from({ length: 9 }, (_, i) => i);
const control = [
  { move: 'left', label: 'Sola geç', icon: 'chevron-left' },
  { move: 'jump', label: 'Zıpla', icon: 'arrow-up' },
  { move: 'right', label: 'Sağa geç', icon: 'chevron-right' },
] as const;
const palette = { navy: '#101E36', paper: '#FFF5DD', amber: '#FFD177', ice: '#DAECFB', shadow: '#070E1AC9' };
const operatorLabel = { '>': 'Büyüktür', '>=': 'Büyük veya eşittir', '==': 'Eşittir' } as const;

export default function RailRunner() {
  const learning = useArcadeLesson(runnerLesson, 'Koşuya başla');
  const foreground = useGameForeground();
  if (learning.intro) return learning.intro;
  return <Race active={foreground && !learning.paused} review={learning.review} remember={learning.remember} />;
}

function Race({ active, review, remember }: { active: boolean; review: React.ReactNode; remember: () => void }) {
  const [state, setState] = useState(startRunner);
  const [field, setField] = useState({ width: 0, height: 0 });
  const reduced = useReducedLessonMotion();
  const [paused, setPaused] = useState(false);
  const playing = active && !paused;
  const ticking = playing && state.phase !== 'crash' && state.phase !== 'finish';
  const isEvent = state.phase === 'event' || state.phase === 'feedback';
  const analysis = useGameReview(playing && state.phase === 'event');
  const touch = useRef<{ x: number; y: number } | null>(null);

  function touchStart({ nativeEvent }: GestureResponderEvent) {
    const point = nativeEvent.changedTouches[0] ?? nativeEvent;
    touch.current = { x: point.pageX, y: point.pageY };
  }

  function touchEnd({ nativeEvent }: GestureResponderEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const point = nativeEvent.changedTouches[0] ?? nativeEvent;
    const dx = point.pageX - start.x;
    const dy = point.pageY - start.y;
    if (dy < -26 && Math.abs(dy) > Math.abs(dx)) setState((current) => steer(current, 'jump'));
    else if (Math.abs(dx) > 23) setState((current) => steer(current, dx < 0 ? 'left' : 'right'));
  }

  useEffect(() => {
    if (!ticking) return;
    let handle: number;
    let last: number | undefined;
    function tick(now: number) {
      last ??= now;
      if (now - last >= 30) {
        const dt = Math.min(now - last, 70);
        last = now;
        setState((current) => advanceRunner(current, dt));
      }
      handle = requestAnimationFrame(tick);
    }
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [ticking]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !playing) return;
    function input(event: KeyboardEvent) {
      const move = event.key === 'ArrowLeft' ? 'left' : event.key === 'ArrowRight' ? 'right'
        : event.key === 'ArrowUp' || (event.code === 'Space' && event.target === document.body) ? 'jump' : undefined;
      if (!move || event.repeat || (state.phase !== 'run' && state.phase !== 'warning')) return;
      event.preventDefault();
      setState((current) => steer(current, move));
    }
    window.addEventListener('keydown', input);
    return () => window.removeEventListener('keydown', input);
  }, [state.phase, playing]);

  const { width, height } = field;
  const current = Math.max(0, Math.floor(state.world / 75));
  const drawable = Math.min(width, height * 1.05);
  const artSize = Math.min(width * .33, height * .3, 280);
  const characterWidth = Math.min(width * .43, Math.max(134, height * .39), 310);
  const air = (state.time - state.jumpAt) / jumpDuration;
  const steering = state.phase === 'run' || state.phase === 'warning';
  const airborne = steering && air < 1;
  const lift = airborne ? Math.sin(air * Math.PI) * Math.min(height * .16, 121) : 0;
  const sprite = state.phase === 'finish' ? art.actor : airborne ? jump[Math.min(3, Math.floor(air * 4))] : sprint[reduced ? 0 : current % sprint.length];
  const items = state.phase === 'run' || state.phase === 'crash' ? sections[state.section] : [];
  const seconds = Math.ceil(Math.max(0, eventDuration - state.elapsed) / 1000);
  const clock = state.phase === 'event' ? Math.max(0, 1 - state.elapsed / eventDuration) : 1;
  const position = (lane: number, depth: number) => width / 2 + lane * width * (.07 + .225 * depth);
  const characterGround = isEvent ? .64 : .83;
  const characterX = position(state.lane, isEvent ? .64 : 1);
  const reset = () => { analysis.reset(); setState(startRunner()); };

  return (
    <View style={styles.page}>
      <StatusBar hidden />
      {review}
      {paused && <Modal visible transparent onRequestClose={() => setPaused(false)}>
        <View style={styles.pauseShade}>
          <View style={styles.pausePanel}>
            <Copy accessibilityRole="header" style={styles.eventTitle}>Oyun duraklatıldı</Copy>
            <MenuButton label="Koşuya dön" icon="play" primary onPress={() => setPaused(false)} />
            <MenuButton label="Oyunlar" icon="arrow-left" onPress={() => router.replace('/oyunlar')} />
          </View>
        </View>
      </Modal>}
      <View testID="rail-course" style={styles.field}
        onLayout={({ nativeEvent: { layout } }) => setField({ width: layout.width, height: layout.height })}>
        <Image source={art.background} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
        {state.phase === 'warning' && <View pointerEvents="none" style={styles.warning}>
          <Copy accessibilityLiveRegion="polite" testID="rail-question-warning" style={styles.timer}>
            Makas sorusu {Math.ceil((railWarningDuration - state.elapsed) / 1000)}
          </Copy>
        </View>}
        <View style={[styles.skyShade, isEvent && styles.eventShade]} pointerEvents="none" />
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {!reduced && sleepers.map((line) => {
            const depth = ((line / sleepers.length + state.world / 620) % 1);
            const size = drawable * (.015 + depth * .25);
            return <View key={line} style={[styles.sleeper, { top: height * (.38 + .59 * depth ** 2), width: size,
              left: (width - size) / 2, height: 1 + depth * 4, opacity: depth * .65 }]} />;
          })}
          {items.map((item) => {
            const remaining = item.at - state.time;
            // Keep the hit visible in the final frame.
            if (remaining > approach || remaining < 0 || remaining === 0 && state.phase !== 'crash') return null;
            const depth = Math.max(0, 1 - remaining / approach);
            const x = position(item.lane, depth);
            const ground = height * (.39 + .43 * depth ** 1.44);
            const size = artSize * (item.kind === 'star' ? .8 : item.kind === 'train' ? 1.5 : 1.25) * (.23 + .88 * depth ** 1.2);
            const baseline = item.kind === 'train' ? .84 : item.kind === 'barrier' ? .78 : .93;
            return <Image key={item.at} source={art[item.kind]} accessible={false} contentFit="contain" style={{
              position: 'absolute', left: x - size / 2, top: ground - size * baseline, width: size, height: size,
            }} />;
          })}
          {isEvent && <View style={[styles.signal, { top: height * .31, transform: [{ scale: reduced ? 1 : 1 + .055 * Math.sin(state.world / 65) }] }]}>
            <Feather name={state.passed ? 'check' : 'zap'} size={30} color={palette.amber} />
          </View>}
          <View style={[styles.actorShadow, { left: characterX - characterWidth * .107, top: height * (characterGround - .017),
            width: characterWidth * .214, height: characterWidth * .028, opacity: airborne ? .3 : .55 }]} />
          <Image source={sprite} style={{ position: 'absolute', width: characterWidth, height: characterWidth,
            left: characterX - characterWidth / 2, top: height * characterGround - characterWidth * .74 - lift }}
            contentFit="contain" allowDownscaling={false} accessible={false} />
        </View>
        {Platform.OS === 'web' && <style>{'#rail-gesture-surface { touch-action: none; }'}</style>}
        {steering && <View nativeID="rail-gesture-surface" style={StyleSheet.absoluteFill}
          onTouchStart={touchStart} onTouchEnd={touchEnd} onTouchCancel={() => { touch.current = null; }} />}
        <SafeAreaView pointerEvents="box-none" style={styles.hud} edges={['top', 'bottom']}>
          <View style={styles.top}>
            <View style={styles.menuButtons}>
              <MenuButton label="Oyunlar" icon="arrow-left" onPress={() => router.replace('/oyunlar')} iconOnly />
              <MenuButton label="Konuyu hatırla" icon="book-open" onPress={remember} iconOnly />
              {steering && <MenuButton label="Duraklat" icon="pause" onPress={() => setPaused(true)} iconOnly />}
            </View>
            <Copy testID="rail-section" style={styles.section}>{state.section === 3 ? 'Son düzlük' : `Parkur ${state.section + 1} / 3`}</Copy>
            <View style={styles.score} accessibilityLabel={`${state.score} yıldız`}>
              <Feather name="star" color={palette.amber} size={18} /><Copy style={styles.scoreText}>{state.score}</Copy>
            </View>
          </View>
          {steering && <View style={styles.controls} pointerEvents="box-none">
            {state.section === 0 && state.time < 1450 && <Copy style={styles.controlsNote}>
              {Platform.OS === 'web' ? '← → şerit değiştirir, ↑ zıplatır' : 'Şerit değiştir veya yukarı kaydır'}
            </Copy>}
            <View style={styles.controlRow} pointerEvents="box-none">
              {control.map(({ move, icon, label }) => <Action key={move} accessibilityLabel={label} style={styles.control}
                onPress={() => setState((value) => steer(value, move))}>
                <Feather name={icon} size={24} color={palette.ice} />
              </Action>)}
            </View>
          </View>}
          {isEvent && <View style={styles.event} accessibilityViewIsModal>
            <View style={styles.eventHeader}>
              <Copy accessibilityRole="header" style={styles.eventTitle}>Makası aç!</Copy>
              {state.phase === 'event' && <Copy style={styles.timer} accessibilityLabel={`${seconds} saniye kaldı`}>{seconds} sn</Copy>}
            </View>
            {state.phase === 'event' && <>
              <View style={styles.timerTrack}><View style={[styles.timerFill, { width: `${clock * 100}%` }]} /></View>
              <Copy style={styles.eventText}>Hız en az 5 olunca makas açılsın.</Copy>
            </>}
            <Copy style={styles.python}>{'if hiz '}<Copy style={styles.blank}>{state.answer ?? '___'}</Copy>{' 5:\n    makasi_ac()'}</Copy>
            {state.phase === 'event' ? (
              <View style={styles.options}>
                {answers.map((answer) => <Action key={answer} accessibilityLabel={operatorLabel[answer]}
                  onPress={() => {
                    const next = answerEvent(state, answer);
                    if (next === state) return;
                    analysis.record({ label: 'Makas ne zaman açılır?', correct: !!next.passed,
                      caption: 'Hız en az 5 olmalı. Tam 5 de sayılır, bu yüzden >= kullanılır.',
                      attempt: `if hiz ${answer} 5:\n    makasi_ac()`, code: 'if hiz >= 5:\n    makasi_ac()' });
                    setState(next);
                  }} style={styles.option}>
                  <Copy style={styles.optionText}>{answer}</Copy>
                </Action>)}
              </View>
            ) : <Copy accessibilityLiveRegion="polite" style={styles.eventText}>
              {state.passed ? 'Makas açıldı. 3 yıldız kazandın!' : state.answer === '>' ? '5 de sayılır. Güvenli yoldan devam.'
                : state.answer === '==' ? '5’ten büyük hızlar da sayılır. Güvenli yoldan devam.' : 'Süre doldu. Güvenli yoldan devam!'}
            </Copy>}
          </View>}
          {(state.phase === 'crash' || state.phase === 'finish') && <View style={styles.event}>
            <Copy accessibilityRole="header" style={styles.eventTitle}>{state.phase === 'finish' ? 'Finiş!' : 'Engelle karşılaştın'}</Copy>
            <Copy style={styles.eventText}>{state.phase === 'finish' ? `${state.score} yıldız topladın.` : 'Aynı parkuru yeniden dene.'}</Copy>
            <MenuButton label={state.phase === 'finish' ? 'Yeniden koş' : 'Parkuru tekrar dene'} icon="rotate-ccw"
              onPress={state.phase === 'finish' ? reset : () => setState(retrySection)} primary />
            <GameReviewLink answers={analysis.answers} primary={false} />
          </View>}
        </SafeAreaView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', backgroundColor: palette.navy },
  field: { flex: 1, width: '100%', maxWidth: 1120, overflow: 'hidden', backgroundColor: '#6E9EC2' },
  skyShade: { ...StyleSheet.absoluteFill, backgroundColor: '#17365A25' },
  warning: { position: 'absolute', zIndex: 2, top: 58, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 5, backgroundColor: palette.navy, borderRadius: 8 },
  eventShade: { backgroundColor: '#10243E45' },
  hud: { ...StyleSheet.absoluteFill, justifyContent: 'space-between' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5, padding: 9 },
  menuButtons: { flexDirection: 'row', gap: 4 },
  section: { color: palette.ice, backgroundColor: palette.shadow, paddingVertical: 8, paddingHorizontal: 7, borderRadius: 13,
    overflow: 'hidden', fontSize: 14, fontFamily: fonts.black },
  pauseShade: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 18, backgroundColor: '#101C18B8' },
  pausePanel: { width: '100%', maxWidth: 312, gap: 10, padding: 18, borderRadius: 15,
    backgroundColor: '#20312D', borderWidth: 1, borderColor: '#76938A' },
  score: { flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 55, padding: 10, borderRadius: 14, backgroundColor: palette.shadow },
  scoreText: { color: palette.ice, fontFamily: fonts.black, fontSize: 16 },
  sleeper: { position: 'absolute', backgroundColor: '#F6CE93', borderRadius: 3 },
  actorShadow: { position: 'absolute', borderRadius: 50, backgroundColor: '#14263C' },
  signal: { position: 'absolute', alignSelf: 'center', width: 72, height: 72, borderRadius: 36, borderWidth: 4,
    borderColor: palette.amber, backgroundColor: palette.navy, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#FFB34F', shadowOpacity: .55, shadowRadius: 15, shadowOffset: { width: 0, height: 5 } },
  controls: { alignItems: 'center', gap: 9, paddingHorizontal: 14, paddingBottom: 14 },
  controlsNote: { color: palette.ice, backgroundColor: palette.shadow, paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 10, overflow: 'hidden', fontSize: 14, textAlign: 'center' },
  controlRow: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', maxWidth: 430 },
  control: { width: 62, height: 53, alignItems: 'center', borderRadius: 14, backgroundColor: palette.shadow },
  event: { width: '92%', maxWidth: 410, alignSelf: 'center', marginBottom: 20, backgroundColor: palette.navy,
    borderRadius: 16, padding: 15, gap: 9, borderWidth: 1, borderColor: palette.amber },
  eventHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  eventTitle: { fontFamily: fonts.black, color: palette.paper, fontSize: 26, lineHeight: 31 },
  eventText: { color: palette.ice, fontSize: 15, lineHeight: 21 },
  timer: { color: palette.amber, fontFamily: fonts.black, fontSize: 16, fontVariant: ['tabular-nums'] },
  timerTrack: { height: 4, borderRadius: 3, backgroundColor: '#56677D', overflow: 'hidden' },
  timerFill: { height: '100%', backgroundColor: palette.amber },
  python: { color: palette.ice, backgroundColor: '#081426', padding: 10, borderRadius: 8,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 17, lineHeight: 24 },
  blank: { color: palette.amber },
  options: { flexDirection: 'row', gap: 7 },
  option: { flex: 1, alignItems: 'center', backgroundColor: palette.amber, borderRadius: 9 },
  optionText: { color: palette.navy, fontSize: 18, fontFamily: fonts.black },
});
