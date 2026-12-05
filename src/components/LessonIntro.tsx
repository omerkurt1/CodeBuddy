import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useFonts } from 'expo-font';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, Modal, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../SessionProvider';
import type { LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import { fonts } from '../theme';
import { Action, Copy } from './ui';

const colors = {
  wall: '#546D65', floor: '#8D7457', baseboard: '#5F4C3E', board: '#20312D',
  text: '#F6F4DB', muted: '#C5E6D8', mint: '#D4F091', chalk: '#EBD29D',
  ink: '#25332E', outline: '#AFAF8C', error: '#FFD0BF',
};
const classroom = {
  board: require('../../assets/lesson-classroom/blackboard.webp'),
  desk: require('../../assets/lesson-classroom/teachers-desk.webp'),
  trashcan: require('../../assets/lesson-classroom/trashcan.webp'),
};
const chalkFont = { CaveatBold: require('../../assets/lesson-classroom/Caveat-Bold.ttf') };
const buddy = {
  greet: require('../../assets/lesson-mascots/buddy-greet.webp'),
  nod: require('../../assets/lesson-mascots/buddy-nod.webp'),
};
type Lesson = { topic: string; intro: string; examples: readonly string[]; captions: readonly string[]; attempts?: readonly string[] };
export function useGameForeground() {
  const [foreground, setForeground] = useState(() => AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const update = () => setForeground(AppState.currentState !== 'background' && AppState.currentState !== 'inactive'
      && (Platform.OS !== 'web' || document.visibilityState === 'visible'));
    const subscription = AppState.addEventListener('change', update);
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', update);
    update();
    return () => {
      subscription.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return foreground;
}

export function useArcadeLesson(lesson: Lesson, nextLabel = 'Oyuna geç') {
  const [entered, setEntered] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const close = () => setReviewing(false);
  return {
    intro: !entered ? <LessonIntroScreen lesson={lesson}
      nextLabel={nextLabel} backLabel="Oyunlar" enter={() => setEntered(true)} back={() => router.replace('/oyunlar')} /> : null,
    review: reviewing ? <Modal visible animationType="none" onRequestClose={close}>
      <LessonIntroScreen reviewing lesson={lesson}
        nextLabel="Oyuna dön" backLabel="Sohbeti kapat" enter={close} back={close} />
    </Modal> : null,
    paused: reviewing,
    remember: () => setReviewing(true),
  };
}

export function useReducedLessonMotion() {
  const [reduced, setReduced] = useState<boolean>();
  useEffect(() => {
    let live = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (live) setReduced(value); }).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { live = false; subscription.remove(); };
  }, []);
  return reduced !== false;
}

export function useLessonFlow(id?: LessonId) {
  const { session, recordLesson } = useSession();
  const [entered, setEntered] = useState(false);
  const [remembering, setRemembering] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [pending, setPending] = useState(false);
  const seen = id !== undefined && session.seen_lesson_ids.includes(id);
  const completed = id !== undefined && session.completed_lesson_ids.includes(id);
  const complete = useCallback(async () => {
    if (id) await recordLesson(id, 'completed');
  }, [id, recordLesson]);

  async function enter() {
    if (id === undefined || pending) return;
    if (remembering) { setRemembering(false); return; }
    if (seen) { setEntered(true); return; }
    setPending(true);
    try {
      await recordLesson(id, 'seen');
      setEntered(true);
    } catch {
      setSaveFailed(true);
    } finally {
      setPending(false);
    }
  }

  const intro = id && (!entered || remembering) ? (
    <LessonIntro id={id} seen={seen} reviewing={remembering} pending={pending} saveFailed={saveFailed}
      enter={() => { void enter(); }} />
  ) : null;
  return { intro, completed, complete, remember: () => setRemembering(true) };
}

export function useGameLesson(id: LessonId, legacyId: string) {
  const { lesson } = useLocalSearchParams<{ lesson?: string }>();
  const isLesson = lesson === id;
  const flow = useLessonFlow(isLesson ? id : undefined);
  const { session, completeDemo } = useSession();
  return {
    isLesson,
    intro: flow.intro,
    completed: isLesson ? flow.completed : session.completed_game_ids.includes(legacyId),
    completeDemo: isLesson ? flow.complete : completeDemo,
    remember: flow.remember,
  };
}

export function RememberLesson({ onPress, ink = colors.mint, disabled }: { onPress: () => void; ink?: string; disabled?: boolean }) {
  return (
    <Action accessibilityLabel="Konuyu hatırla" onPress={onPress} disabled={disabled} style={styles.link}>
      <Feather name="book-open" size={16} color={ink} />
      <Copy style={[styles.linkText, { color: ink }]}>Konuyu hatırla</Copy>
    </Action>
  );
}

export function LessonHints({ hints }: { hints: readonly [string, string] }) {
  const [count, setCount] = useState(0);
  return (
    <View>
      <Action onPress={() => setCount(count === 2 ? 0 : count + 1)}
        accessibilityState={{ expanded: count > 0 }} style={styles.link}>
        <Feather name="help-circle" size={16} color={colors.mint} />
        <Copy style={styles.linkText}>{['İpucu', 'Bir ipucu daha', 'İpuçlarını gizle'][count]}</Copy>
      </Action>
      {hints.slice(0, count).map((hint) => <Copy key={hint} style={styles.hint}>{hint}</Copy>)}
    </View>
  );
}

function LessonIntro({ id, seen, reviewing, pending, saveFailed, enter }: {
  id: LessonId; seen: boolean; reviewing: boolean; pending: boolean; saveFailed: boolean; enter: () => void;
}) {
  const lesson = lessons[id];
  const nextLabel = reviewing ? 'Oyuna dön' : seen ? 'Doğrudan oyna' : 'Oyuna geç';
  const backLabel = reviewing ? 'Koda dön' : 'Oyunlar';
  return <LessonIntroScreen lesson={lesson} reviewing={reviewing}
    nextLabel={nextLabel} backLabel={backLabel} enter={enter} pending={pending} saveFailed={saveFailed}
    back={reviewing ? enter : () => router.canGoBack() ? router.back() : router.replace('/oyunlar')} />;
}

export function LessonIntroScreen({ lesson, nextLabel, backLabel, enter, back, pending, saveFailed, reviewing = false }: {
  lesson: Lesson; reviewing?: boolean;
  nextLabel: string; backLabel: string; enter: () => void; back: () => void; pending?: boolean; saveFailed?: boolean;
}) {
  const reduced = useReducedLessonMotion();
  const [step, setStep] = useState(reviewing ? 0 : -1);
  const [writing, setWriting] = useState({ step: -1, lines: 0 });
  const [chalkLoaded] = useFonts(chalkFont);
  const [frame, setFrame] = useState(0);
  const { width } = useWindowDimensions();
  const [entrance] = useState(() => new Animated.Value(1));
  const [lineMotion] = useState(() => new Animated.Value(1));
  const [codeMotion] = useState(() => new Animated.Value(1));

  const small = width < 600;
  const mascotSize = small ? Math.min(202, width * .56) : Math.min(284, width * .31);
  const greeting = step < 0;
  const hasNext = step < lesson.examples.length;
  const actor = greeting ? buddy.greet : buddy.nod;
  const example = step > 0 ? lesson.examples[step - 1] : undefined;
  const attempt = step > 0 ? lesson.attempts?.[step - 1] : undefined;
  const lineCount = Math.max(example?.split('\n').length ?? 0, attempt?.split('\n').length ?? 0);

  useEffect(() => {
    if (reduced) return;
    entrance.setValue(0);
    const lift = Animated.timing(entrance, {
      toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    lift.start();
    return () => lift.stop();
  }, [entrance, reduced]);

  useEffect(() => {
    if (reduced) return;
    lineMotion.setValue(0);
    codeMotion.setValue(0);
    const text = Animated.timing(lineMotion, {
      toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    });
    text.start();
    const start = greeting ? 280 : 90;
    const frames = Array.from({ length: 12 }, (_, i) => setTimeout(() => setFrame(i), start + i * 66));
    const reveal = Array.from({ length: lineCount }, (_, i) => setTimeout(() => {
      setWriting({ step, lines: i + 1 });
      if (i === 0) {
        Animated.timing(codeMotion, { toValue: 1, duration: 210, useNativeDriver: Platform.OS !== 'web' }).start();
      }
    }, 270 + i * 115));
    return () => {
      frames.forEach(clearTimeout);
      reveal.forEach(clearTimeout);
      text.stop();
      codeMotion.stopAnimation();
    };
  }, [step, reduced, lineMotion, codeMotion, greeting, lineCount]);

  const spriteFrame = reduced ? 0 : frame;
  const text = greeting ? 'İstersen oyundan önce tahtada birlikte küçük bir örnek çözelim.'
    : step === 0 ? lesson.intro : lesson.captions[step - 1];
  const visibleLines = reduced ? lineCount : writing.step === step ? writing.lines : 0;
  const chalk = chalkLoaded ? styles.handwriting : undefined;
  const enterLabel = greeting ? 'Oyuna geç' : nextLabel;
  const slide = reduced ? undefined : { transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [105, 0] }) }] };

  return <SafeAreaView style={styles.page}>
    <StatusBar style="light" />
    <ScrollView contentContainerStyle={styles.scroll}>
      <Action accessibilityLabel={backLabel} onPress={back} focusColor={colors.mint} style={styles.close}>
        <Feather name={reviewing ? 'x' : 'arrow-left'} size={22} color={colors.text} />
      </Action>
      <View style={styles.stage}>
        <View pointerEvents="none" style={styles.roomFloor} />
        <View style={styles.scene}>
          <View style={[styles.board, small && styles.boardSmall]} testID="lesson-blackboard">
            <Image source={classroom.board} accessible={false} contentFit="fill" style={styles.boardArt} />
            <View style={[styles.boardContent, small && styles.boardContentSmall]}>
              <Animated.View accessibilityLiveRegion="polite" style={!reduced && { opacity: lineMotion }}>
                {step <= 0 && <Copy accessibilityRole="header" style={[styles.title, small && styles.titleSmall, chalk]}>
                  {greeting ? 'Selam, ben Buddy!' : lesson.topic}
                </Copy>}
                <Copy style={[styles.intro, small && styles.introSmall]}>{text}</Copy>
              </Animated.View>
              {(example || attempt) && <View style={styles.codeSpace}>
                {visibleLines > 0 && <Animated.View style={[styles.codeLines, small && styles.codeLinesSmall, !reduced && { opacity: codeMotion }]}>
                  {attempt && <View style={styles.chalkCode}>
                    <Copy style={[styles.codeLabel, styles.attempt]}>Senin cevabın</Copy>
                    <Copy style={[styles.mono, styles.attempt]}>{attempt.split('\n').slice(0, visibleLines).join('\n')}</Copy>
                  </View>}
                  {example && <View style={styles.chalkCode}>
                    {attempt && <Copy style={styles.codeLabel}>Doğru cevap</Copy>}
                    <Copy style={styles.mono}>{example.split('\n').slice(0, visibleLines).join('\n')}</Copy>
                  </View>}
                </Animated.View>}
              </View>}
              {saveFailed && <Copy accessibilityRole="alert" style={styles.error}>İlerlemen kaydedilemedi. Bir daha dene.</Copy>}
              <View style={styles.choices}>
                {hasNext && <Action style={[styles.choice, styles.choiceLead]} focusColor={colors.text}
                  onPress={() => { setFrame(0); setStep((value) => Math.min(value + 1, lesson.examples.length)); }}>
                  <Copy style={[styles.choiceText, styles.leadText]}>{greeting ? 'Buddy’yle hazırlan' : 'Devam et'}</Copy>
                </Action>}
                <Action onPress={enter} disabled={pending} focusColor={colors.text} style={[styles.choice, hasNext ? styles.choiceElse : styles.choiceLead]}>
                  <Copy style={[styles.choiceText, !hasNext && styles.leadText]}>{enterLabel}</Copy>
                </Action>
              </View>
            </View>
          </View>
          <View pointerEvents="none" style={[styles.furniture, small && styles.furnitureSmall]}>
            <Image source={classroom.desk} accessible={false} contentFit="contain" contentPosition="bottom left"
              style={[styles.desk, small && styles.deskSmall]} />
            <Image source={classroom.trashcan} accessible={false} contentFit="contain" contentPosition="bottom right"
              style={[styles.trashcan, small && styles.trashcanSmall]} />
          </View>
          <Animated.View pointerEvents="none" testID="lesson-buddy" accessible accessibilityRole="image"
            accessibilityLabel="Kapibara Buddy" style={[styles.actor, small && styles.actorSmall, { width: mascotSize, height: mascotSize }, slide]}>
            <Image source={actor} accessible={false} contentFit="fill" style={{
              position: 'absolute', width: mascotSize * 4, height: mascotSize * 3,
              left: -(spriteFrame % 4) * mascotSize, top: -Math.floor(spriteFrame / 4) * mascotSize,
            }} />
          </Animated.View>
        </View>
      </View>
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.wall },
  scroll: { flexGrow: 1 },
  close: { width: 52, minHeight: 52, marginLeft: 6, alignItems: 'center', alignSelf: 'flex-start', justifyContent: 'center' },
  stage: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: 22, paddingHorizontal: 12 },
  roomFloor: { position: 'absolute', height: '26%', left: 0, right: 0, bottom: 0,
    backgroundColor: colors.floor, borderTopWidth: 9, borderTopColor: colors.baseboard },
  scene: { width: '100%', maxWidth: 1060, position: 'relative' },
  board: { position: 'relative', width: '84%', minHeight: 324, justifyContent: 'center', backgroundColor: colors.board,
    borderRadius: 10, boxShadow: '0px 8px 17px #192C2999', overflow: 'hidden' },
  boardSmall: { width: '100%', minHeight: 265 },
  boardArt: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 },
  boardContent: { gap: 13, paddingTop: 32, paddingBottom: 35, paddingHorizontal: 46 },
  boardContentSmall: { paddingTop: 26, paddingBottom: 34, paddingHorizontal: 24, gap: 10 },
  furniture: { height: 150, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  furnitureSmall: { height: 125 },
  desk: { width: 267, height: 150, marginLeft: 3 },
  deskSmall: { width: 149, height: 105 },
  trashcan: { width: 67, height: 88, marginRight: 5 },
  trashcanSmall: { width: 46, height: 63, marginRight: 0 },
  actor: { position: 'absolute', right: -8, bottom: 3, overflow: 'hidden' },
  actorSmall: { right: 19, bottom: -9 },
  title: { color: colors.text, fontFamily: fonts.black, fontSize: 51, lineHeight: 57, letterSpacing: -.5, marginBottom: 10 },
  titleSmall: { fontSize: 37, lineHeight: 41, marginBottom: 7 },
  handwriting: { fontFamily: 'CaveatBold' },
  intro: { color: colors.text, fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, maxWidth: 670 },
  introSmall: { fontSize: 16, lineHeight: 23 },
  codeSpace: { minHeight: 36 },
  codeLines: { flexDirection: 'row', gap: 18 },
  codeLinesSmall: { flexDirection: 'column', gap: 9 },
  chalkCode: { flex: 1, minWidth: 0, paddingVertical: 7, paddingHorizontal: 9, borderLeftWidth: 1, borderLeftColor: colors.outline },
  codeLabel: { color: colors.text, fontFamily: fonts.extraBold, fontSize: 12, marginBottom: 4 },
  mono: { color: colors.chalk, fontSize: 16, lineHeight: 22,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }) },
  attempt: { color: colors.error },
  choices: { gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  choice: { paddingHorizontal: 12, minHeight: 46, justifyContent: 'center', borderRadius: 6 },
  choiceLead: { backgroundColor: colors.chalk },
  choiceElse: { borderWidth: 1, borderColor: colors.outline, backgroundColor: colors.board },
  choiceText: { color: colors.text, fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
  leadText: { color: colors.ink },
  error: { color: colors.error, fontFamily: fonts.bold, fontSize: 14 },
  link: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, minHeight: 48 },
  linkText: { color: colors.mint, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 19 },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 7 },
});
