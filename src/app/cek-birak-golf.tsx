import { GameReviewLink, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RememberLesson, useArcadeLesson } from '../components/LessonIntro';
import { Action, Copy } from '../components/ui';
import { advanceGolf, courses, golfAim, golfAnswer, golfLesson, golfStart, isFullShot, questions, strike, type Point, type Shot } from '../data/golf';
import { fonts } from '../theme';

const fields = [
  require('../../assets/golf/green.webp'),
  require('../../assets/golf/bank.webp'),
  require('../../assets/golf/gate.webp'),
];
const ballArt = require('../../assets/golf/ball.webp');
const colors = { page: '#112F26', ink: '#E9F5EA', soft: '#B6D3BE', amber: '#FFD67E', panel: '#1C3C30', black: '#101F19' };
const timerLength = 12000;
type Challenge = { shot: Shot; question: number; deadline?: number };

export default function GolfScreen() {
  const learning = useArcadeLesson(golfLesson, 'Sahaya çık');
  if (learning.intro) return learning.intro;
  return <GolfCourse paused={learning.paused} review={learning.review} remember={learning.remember} />;
}

function GolfCourse({ paused, review, remember }: { paused: boolean; review: React.ReactNode; remember: () => void }) {
  const window = useWindowDimensions();
  const [level, setLevel] = useState(0);
  const [ball, setBall] = useState(() => golfStart(courses[0]));
  const [strokes, setStrokes] = useState(0);
  const [bests, setBests] = useState<Record<number, number>>({});
  const [questionCount, setQuestionCount] = useState(0);
  const [challenge, setChallenge] = useState<Challenge>();
  const [remaining, setRemaining] = useState(timerLength);
  const [pull, setPull] = useState<Point>();
  const [keyboardAim, setKeyboardAim] = useState<Shot>();
  const [lastPower, setLastPower] = useState<number>();
  const [result, setResult] = useState('');
  const dragStart = useRef<Point | null>(null);
  const resolvedQuestion = useRef(-1);
  const course = courses[level];
  const boardWidth = Math.max(220, Math.min(window.width - 24, (window.height - 166) * .8, 660));
  const boardHeight = boardWidth * 1.25;
  const unit = boardWidth / 8;
  const canHit = !paused && !ball.moving && !ball.holed && !challenge;
  const activeAim = challenge?.shot ?? (pull ? golfAim(pull) : keyboardAim);
  const percent = activeAim ? Math.floor(activeAim.power * 100) : lastPower ?? 0;

  useEffect(() => {
    if (!ball.moving || paused) return;
    let id: number;
    let previous: number | undefined;
    const tick = (now: number) => {
      if (previous !== undefined) {
        const dt = Math.min(now - previous, 50) / 1000;
        setBall((current) => advanceGolf(current, course, dt));
      }
      previous = now;
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [ball.moving, course, paused]);

  const analysis = useGameReview(!!challenge && !paused, challenge?.question);
  function launch(shot: Shot, modifier = 1, message = '') {
    setBall((current) => strike(current, shot, modifier));
    setStrokes((current) => current + 1);
    setLastPower(Math.round(shot.power * modifier * 100));
    setResult(message);
  }

  function attempt(shot: Shot) {
    if (!canHit || shot.power < .055) return;
    if (!isFullShot(shot)) { launch(shot); return; }
    setRemaining(timerLength);
    setResult('');
    setChallenge({ shot, question: questionCount, deadline: questionCount ? Date.now() + timerLength : undefined });
    setQuestionCount(questionCount + 1);
  }

  function resolve(answer?: number) {
    if (!challenge || challenge.question === resolvedQuestion.current) return;
    resolvedQuestion.current = challenge.question;
    const timedOut = !!challenge.deadline && Date.now() >= challenge.deadline;
    const correct = !timedOut && golfAnswer(challenge.question, answer);
    if (answer !== undefined && !timedOut) {
      const question = questions[challenge.question % questions.length];
      const right = question.choices.find((choice) => golfAnswer(challenge.question, choice));
      analysis.record({ label: question.prompt, correct, caption: `Bu soruda beklenen vuruş gücü ${question.target}. Yüzdeyi 100 üzerinden hesapla.`,
        attempt: question.before + answer + question.after, code: question.before + right + question.after });
    }
    setChallenge(undefined);
    launch(challenge.shot, correct ? 1.1 : .9, correct ? 'Doğru! Bu vuruş %110 güçle çıktı.'
      : (timedOut ? 'Süre doldu. Bu vuruş %90 güçle çıktı.' : 'Yanlış cevap. Bu vuruş %90 güçle çıktı.'));
  }

  const expire = useEffectEvent(() => resolve());
  useEffect(() => {
    if (!challenge?.deadline) return;
    const deadline = challenge.deadline;
    const tick = setInterval(() => {
      const time = Math.max(0, deadline - Date.now());
      setRemaining(time);
      if (!time) { clearInterval(tick); expire(); }
    }, 100);
    return () => clearInterval(tick);
  }, [challenge]);

  function startDrag(x: number, y: number) {
    if (!canHit) return;
    dragStart.current = { x, y };
    setKeyboardAim(undefined);
    setPull({ x: 0, y: 0 });
  }

  function moveDrag(x: number, y: number) {
    const start = dragStart.current;
    if (start) setPull({ x: (x - start.x) / unit, y: (y - start.y) / unit });
  }

  function endDrag(x?: number, y?: number) {
    const start = dragStart.current;
    dragStart.current = null;
    setPull(undefined);
    if (start && x !== undefined && y !== undefined) attempt(golfAim({ x: (x - start.x) / unit, y: (y - start.y) / unit }));
  }

  const pointer = useEffectEvent((type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number) => {
    if (type === 'down') startDrag(x, y);
    else if (type === 'move') moveDrag(x, y);
    else if (type === 'up') endDrag(x, y);
    else endDrag();
  });
  const keyboard = useEffectEvent((event: KeyboardEvent) => {
    const current = keyboardAim ?? { direction: { x: 0, y: -1 }, power: .7 };
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setKeyboardAim(undefined); attempt(current); }
    else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const change = event.key === 'ArrowUp' ? .1 : -.1;
      setKeyboardAim({ ...current, power: Math.min(1, Math.max(.1, Math.round((current.power + change) * 10) / 10)) });
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const angle = Math.atan2(current.direction.y, current.direction.x) + (event.key === 'ArrowLeft' ? -.15 : .15);
      setKeyboardAim({ ...current, direction: { x: Math.cos(angle), y: Math.sin(angle) } });
    }
  });

  useEffect(() => {
    if (Platform.OS !== 'web' || !canHit) return;
    const element = document.getElementById('golf-ball');
    if (!element) return;
    let active: number | undefined;
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      active = event.pointerId;
      element.setPointerCapture(active);
      pointer('down', event.clientX, event.clientY);
    };
    const move = (event: PointerEvent) => {
      if (active === event.pointerId) pointer('move', event.clientX, event.clientY);
    };
    const up = (event: PointerEvent) => {
      if (active !== event.pointerId) return;
      active = undefined;
      pointer('up', event.clientX, event.clientY);
    };
    const cancel = (event: PointerEvent) => {
      if (active !== event.pointerId) return;
      active = undefined;
      pointer('cancel', 0, 0);
    };
    const key = (event: KeyboardEvent) => keyboard(event);
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move);
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', cancel);
    element.addEventListener('lostpointercapture', cancel);
    element.addEventListener('keydown', key);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', cancel);
      element.removeEventListener('lostpointercapture', cancel);
      element.removeEventListener('keydown', key);
    };
  }, [canHit]);

  function nativeDrag(event: GestureResponderEvent, phase: 'start' | 'move' | 'end') {
    const { pageX, pageY } = event.nativeEvent;
    if (phase === 'start') startDrag(pageX, pageY);
    else if (phase === 'move') moveDrag(pageX, pageY);
    else endDrag(pageX, pageY);
  }

  function reset(index: number) {
    analysis.reset();
    if (ball.holed) setBests((previous) => ({ ...previous, [level]: Math.min(strokes, previous[level] ?? Infinity) }));
    setBall(golfStart(courses[index]));
    setLevel(index);
    setStrokes(0);
    setChallenge(undefined);
    setLastPower(undefined);
    setKeyboardAim(undefined);
    endDrag();
    setResult('');
  }

  const best = ball.holed ? Math.min(strokes, bests[level] ?? Infinity) : bests[level];
  const q = challenge && questions[challenge.question % questions.length];
  const bx = ball.x * unit;
  const by = ball.y * unit;
  const ballSize = Math.max(19, unit * .31);
  const line = activeAim ? 16 + activeAim.power * unit * 1.66 : 0;
  const direction = activeAim?.direction ?? { x: 0, y: 0 };
  const angle = `${Math.atan2(direction.y, direction.x)}rad` as const;

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      {review}
      <ScrollView scrollEnabled={!pull} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={[styles.desk, { width: boardWidth }]}>
          <RememberLesson onPress={remember} disabled={!!challenge || !!pull} />
          <View style={styles.toolbar}>
            <Action onPress={() => router.replace('/oyunlar')} accessibilityLabel="Oyunlar" style={styles.icon}>
              <Feather name="arrow-left" size={22} color={colors.ink} />
            </Action>
            <View style={styles.head}>
              <Copy accessibilityRole="header" style={styles.title}>Çek Bırak Golf</Copy>
              <Copy style={styles.subtitle}>{level + 1}/{courses.length} · {course.name}</Copy>
            </View>
            <Action onPress={() => reset(level)} accessibilityLabel="Sahayı baştan oyna" disabled={!!challenge} style={styles.icon}>
              <Feather name="rotate-ccw" size={20} color={colors.ink} />
            </Action>
          </View>
          <View testID="golf-board" style={[styles.board, { height: boardHeight }]}>
            <Image source={fields[level]} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              <View style={[styles.cup, { width: unit * .42, height: unit * .42, left: (course.hole[0] - .21) * unit, top: (course.hole[1] - .21) * unit }]} />
              {activeAim && activeAim.power > .035 && <>
                <View style={[styles.aimLine, { left: bx + direction.x * line / 2 - line / 2, top: by + direction.y * line / 2 - 1,
                  width: line, transform: [{ rotate: angle }] }]} />
                <View style={[styles.aimTip, { left: bx + direction.x * line - 9, top: by + direction.y * line - 9,
                  transform: [{ rotate: angle }] }]}>
                  <Feather name="chevron-right" size={18} color={colors.amber} />
                </View>
              </>}
              {!ball.holed && <View style={[styles.ballShadow, { left: bx - ballSize * .38, top: by + ballSize * .24, width: ballSize * .76 }]} />}
              {!ball.holed && <Image source={ballArt} accessible={false} style={{
                position: 'absolute', left: bx - ballSize / 2, top: by - ballSize / 2, width: ballSize, height: ballSize,
              }} />}
            </View>
            {Platform.OS === 'web' && <style>{'#golf-ball { cursor: grab; touch-action: none; } #golf-ball:active { cursor: grabbing; } #golf-ball:focus-visible { outline: 2px solid #FFD67E; }'}</style>}
            {canHit && <View nativeID="golf-ball" testID="golf-ball" tabIndex={0} accessible
              accessibilityLabel="Golf topu. Geriye çekip bırak. Klavyede yön tuşlarıyla ayarla ve Enter ile vur."
              onStartShouldSetResponder={Platform.OS !== 'web' ? () => true : undefined}
              onResponderGrant={(event) => nativeDrag(event, 'start')}
              onResponderMove={(event) => nativeDrag(event, 'move')}
              onResponderRelease={(event) => nativeDrag(event, 'end')}
              onResponderTerminate={() => endDrag()} style={[styles.ballTarget, { left: bx - 24, top: by - 24 }]} />}
            {q && challenge && <View style={styles.eventShade}>
              <View style={styles.event} accessibilityViewIsModal>
                <View style={styles.eventHead}>
                  <Copy accessibilityRole="header" style={styles.eventTitle}>Tam güç!</Copy>
                  {challenge.deadline && <Copy accessibilityLabel={`${Math.ceil(remaining / 1000)} saniye kaldı`} style={styles.timer}>
                    {Math.ceil(remaining / 1000)} sn
                  </Copy>}
                </View>
                <Copy style={styles.eventText}>{q.prompt}</Copy>
                <Copy style={styles.code}>{'guc = 100\n'}{q.before}<Copy style={styles.blank}>___</Copy>{q.after}</Copy>
                <View style={styles.choices}>
                  {q.choices.map((value) => <Action key={value} onPress={() => resolve(value)} style={styles.choice}>
                    <Copy style={styles.choiceText}>{value}</Copy>
                  </Action>)}
                </View>
              </View>
            </View>}
            {ball.holed && <View style={styles.eventShade}>
              <View style={styles.event}>
                <Copy accessibilityRole="header" style={styles.eventTitle}>Top delikte!</Copy>
                <Copy style={styles.eventText}>{strokes} vuruş · En iyi {best}</Copy>
                <GameReviewLink answers={analysis.answers} />
                <Action style={styles.choice} onPress={() => reset((level + 1) % courses.length)}>
                  <Copy style={styles.choiceText}>{level + 1 === courses.length ? 'İlk sahaya dön' : 'Sonraki saha'}</Copy>
                </Action>
                <Action onPress={() => reset(level)} style={styles.replay}>
                  <Copy style={styles.eventText}>Bu sahayı tekrar oyna</Copy>
                </Action>
              </View>
            </View>}
          </View>
          <View style={styles.stats}>
            <Copy style={styles.stat}>Vuruş {strokes}</Copy>
            <View style={styles.power}>
              <Copy style={styles.stat}>Güç %{percent}</Copy>
              <View style={styles.track}><View style={[styles.fill, { width: `${Math.min(percent, 100)}%` }]} /></View>
            </View>
            <Copy style={styles.stat}>En iyi {best ?? '—'}</Copy>
          </View>
          <Copy accessibilityLiveRegion="polite" style={styles.status}>
            {result || (strokes === 0 && !challenge ? 'Topu tut, geriye çek ve bırak.' : ' ')}
          </Copy>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { alignItems: 'center', paddingVertical: 7, paddingHorizontal: 10 },
  desk: { gap: 8 },
  toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  icon: { alignItems: 'center', width: 42, borderRadius: 10, backgroundColor: colors.panel },
  head: { alignItems: 'center', flexShrink: 1 },
  title: { color: colors.ink, fontFamily: fonts.black, fontSize: 25, letterSpacing: -.5, textAlign: 'center' },
  subtitle: { color: colors.soft, fontFamily: fonts.extraBold, fontSize: 13, textAlign: 'center' },
  board: { width: '100%', backgroundColor: '#235443', borderRadius: 16, overflow: 'hidden' },
  ballTarget: { position: 'absolute', width: 48, height: 48, borderRadius: 24 },
  cup: { position: 'absolute', borderRadius: 100, borderWidth: 2, borderColor: '#CEE9CC', backgroundColor: colors.black },
  ballShadow: { position: 'absolute', height: 4, borderRadius: 8, backgroundColor: '#192C20A0' },
  aimLine: { position: 'absolute', height: 3, borderRadius: 3, backgroundColor: colors.amber },
  aimTip: { position: 'absolute', width: 18, height: 18 },
  stats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  stat: { color: colors.ink, fontFamily: fonts.extraBold, fontVariant: ['tabular-nums'], fontSize: 14 },
  power: { width: '31%', alignItems: 'center', gap: 3 },
  track: { width: '100%', height: 5, borderRadius: 4, overflow: 'hidden', backgroundColor: '#436052' },
  fill: { height: '100%', backgroundColor: colors.amber },
  status: { color: colors.soft, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  eventShade: { ...StyleSheet.absoluteFill, backgroundColor: '#0C291D6B', alignItems: 'center', justifyContent: 'center', padding: 12 },
  event: { backgroundColor: colors.panel, maxWidth: 340, width: '100%', borderRadius: 15, borderWidth: 1, borderColor: colors.amber, padding: 12, gap: 7 },
  eventHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  eventTitle: { color: colors.amber, fontFamily: fonts.black, fontSize: 24 },
  eventText: { color: colors.ink, fontSize: 15, lineHeight: 20 },
  timer: { color: colors.amber, fontFamily: fonts.black, fontVariant: ['tabular-nums'] },
  code: { color: colors.ink, backgroundColor: colors.black, borderRadius: 8, padding: 8,
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }), fontSize: 14, lineHeight: 21 },
  blank: { color: colors.amber },
  choices: { flexDirection: 'row', gap: 6 },
  choice: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', minWidth: 46, borderRadius: 8, backgroundColor: colors.amber },
  choiceText: { color: colors.black, fontFamily: fonts.black, fontSize: 16, paddingHorizontal: 7 },
  replay: { alignItems: 'center', justifyContent: 'center' },
});
