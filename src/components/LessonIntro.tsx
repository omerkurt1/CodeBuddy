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
import { useAppTheme, useThemePalette } from '../ThemeProvider';
import { GameTopBar } from './GameFrame';
import { Action, Copy } from './ui';
import { MenuButton } from './MenuButton';
import { BuddySprite } from './BuddySprite';

const colors = {
  sky: '#8ED9E4', board: '#20312D',
  text: '#FFFFFF', muted: '#C5E6D8', mint: '#D4F091', chalk: '#EBD29D',
  outline: '#AFAF8C', error: '#FFD0BF',
};
const classroom = {
  beach: require('../../assets/lesson-mascots/buddy-pixel-beach.webp'),
  lounger: require('../../assets/lesson-classroom/sahil-sezlong.webp'),
};
const webGlassStyle = Platform.OS === 'web'
  ? ({
      backdropFilter: 'blur(3.5px) saturate(1.18)',
      WebkitBackdropFilter: 'blur(3.5px) saturate(1.18)',
      boxShadow: '0px 10px 22px rgba(48, 30, 12, 0.34), inset 0 0 0 1.5px rgba(255, 255, 255, 0.30)',
    } as Record<string, string>)
  : undefined;
const chalkFont = { CaveatBold: require('../../assets/lesson-classroom/Caveat-Bold.ttf') };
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

export function RememberLesson({ onPress, ink: inkOverride, disabled }: { onPress: () => void; ink?: string; disabled?: boolean }) {
  const p = useThemePalette();
  const ink = inkOverride ?? p.accentInk;
  return (
    <Action accessibilityLabel="Konuyu hatırla" onPress={onPress} disabled={disabled} focusColor={p.focus} style={styles.link}>
      <Feather name="book-open" size={16} color={ink} />
      <Copy style={[styles.linkText, { color: ink }]}>Konuyu hatırla</Copy>
    </Action>
  );
}

export function LessonHints({ hints }: { hints: readonly [string, string] }) {
  const [count, setCount] = useState(0);
  const p = useThemePalette();
  return (
    <View>
      <Action onPress={() => setCount(count === 2 ? 0 : count + 1)} focusColor={p.focus}
        accessibilityState={{ expanded: count > 0 }} style={styles.link}>
        <Feather name="help-circle" size={16} color={p.accentInk} />
        <Copy style={[styles.linkText, { color: p.accentInk }]}>{['İpucu', 'Bir ipucu daha', 'İpuçlarını gizle'][count]}</Copy>
      </Action>
      {hints.slice(0, count).map((hint) => <Copy key={hint} style={[styles.hint, { color: p.muted }]}>{hint}</Copy>)}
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
  const { palette: theme } = useAppTheme();
  const [step, setStep] = useState(reviewing ? 0 : -1);
  const [writing, setWriting] = useState({ step: -1, lines: 0 });
  const [chalkLoaded] = useFonts(chalkFont);
  const { width } = useWindowDimensions();
  const [entrance] = useState(() => new Animated.Value(1));
  const [lineMotion] = useState(() => new Animated.Value(1));
  const [codeMotion] = useState(() => new Animated.Value(1));

  const small = width < 600;
  const mascotSize = small ? Math.min(180, width * .48) : Math.min(284, width * .31);
  const greeting = step < 0;
  const hasNext = step < lesson.examples.length;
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
    const reveal = Array.from({ length: lineCount }, (_, i) => setTimeout(() => {
      setWriting({ step, lines: i + 1 });
      if (i === 0) {
        Animated.timing(codeMotion, { toValue: 1, duration: 210, useNativeDriver: Platform.OS !== 'web' }).start();
      }
    }, 270 + i * 115));
    return () => {
      reveal.forEach(clearTimeout);
      text.stop();
      codeMotion.stopAnimation();
    };
  }, [step, reduced, lineMotion, codeMotion, lineCount]);

  const text = greeting ? 'İstersen oyundan önce tahtada birlikte küçük bir örnek çözelim.'
    : step === 0 ? lesson.intro : lesson.captions[step - 1];
  const visibleLines = reduced ? lineCount : writing.step === step ? writing.lines : 0;
  const chalk = chalkLoaded ? styles.handwriting : undefined;
  const enterLabel = greeting ? 'Oyuna geç' : nextLabel;
  const narrowActions = width < 375;
  const enterButton = <MenuButton label={enterLabel} icon={reviewing ? 'arrow-left' : 'play'}
    primary={greeting || !hasNext} onPress={enter} disabled={pending} style={narrowActions && styles.fullChoice} />;
  const slide = reduced ? undefined : { transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [105, 0] }) }] };

  return <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.page}>
    <StatusBar style={theme.statusBar} />
    <GameTopBar backLabel={backLabel} onBack={back} />
    <View style={styles.sceneArea}>
    <Image source={classroom.beach} accessible={false} contentFit="cover" style={StyleSheet.absoluteFill}
      testID="lesson-beach" priority="high" />
    <ScrollView contentContainerStyle={styles.scroll}>
      <View style={styles.stage}>
        <View style={styles.scene}>
          <View style={[styles.board, small && styles.boardSmall, webGlassStyle]} testID="lesson-blackboard">
            <View pointerEvents="none" aria-hidden style={styles.glassRim} />
            <View pointerEvents="none" aria-hidden style={[styles.glassStreak, styles.glassStreakPrimary]} />
            <View pointerEvents="none" aria-hidden style={[styles.glassStreak, styles.glassStreakSecondary]} />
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
                {greeting && enterButton}
                {hasNext && <MenuButton label={greeting ? 'Buddy’yle hazırlan' : 'Devam et'}
                  icon={greeting ? 'book-open' : 'arrow-right'} primary={!greeting} style={narrowActions && styles.fullChoice}
                  onPress={() => setStep((value) => Math.min(value + 1, lesson.examples.length))} />}
                {!greeting && enterButton}
              </View>
            </View>
          </View>
          <View pointerEvents="none" style={[styles.ground, small && styles.groundSmall]}>
            <View aria-hidden style={[styles.stand, small && styles.standSmall]} testID="lesson-board-stand">
              <View style={[styles.standShadow, styles.standLeftShadow]} />
              <View style={[styles.standShadow, styles.standRightShadow]} />
              <View style={[styles.standLeg, styles.standLeft]} />
              <View style={[styles.standLeg, styles.standRight]} />
              <View style={styles.standRail} />
            </View>
            <View aria-hidden style={[styles.lounger, small && styles.loungerSmall]}>
              <View style={styles.loungerShadow} />
              <View style={[styles.loungerContact, styles.loungerRearOuter]} testID="lounger-contact-rear" />
              <View style={[styles.loungerContact, styles.loungerRearInner]} testID="lounger-contact-rear-inner" />
              <View style={[styles.loungerContact, styles.loungerNearFoot]} testID="lounger-contact-near" />
              <View style={[styles.loungerContact, styles.loungerFarFoot]} testID="lounger-contact-far" />
              <Image source={classroom.lounger} accessible={false} contentFit="fill"
                style={styles.loungerArt} testID="lesson-lounger" />
            </View>
          </View>
          <Animated.View pointerEvents="none" testID="lesson-buddy" style={[styles.actor, small && styles.actorSmall, slide]}>
            <View style={styles.actorShadow} aria-hidden />
            <BuddySprite size={mascotSize} label="Kapibara Buddy" cue={step} wearHat
              motion={reduced ? undefined : greeting ? 'greet' : 'nod'} />
          </Animated.View>
        </View>
      </View>
    </ScrollView>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.sky },
  scroll: { flexGrow: 1 },
  sceneArea: { flex: 1 },
  stage: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 28, paddingHorizontal: 12 },
  scene: { width: '100%', maxWidth: 1060, position: 'relative' },
  board: { position: 'relative', width: '84%', minHeight: 324, justifyContent: 'center',
    backgroundColor: 'rgba(12, 46, 56, 0.44)', borderRadius: 14, borderWidth: 10, borderColor: '#7B4E2E',
    borderTopColor: '#9E6A42', borderBottomColor: '#54331C', overflow: 'hidden', zIndex: 2 },
  boardSmall: { width: '100%', minHeight: 265, borderWidth: 8 },
  glassRim: { ...StyleSheet.absoluteFill, borderWidth: 1.5, borderColor: 'rgba(255, 255, 255, 0.28)',
    borderTopColor: 'rgba(255, 255, 255, 0.52)', borderRadius: 4 },
  glassStreak: { position: 'absolute', top: '-35%', bottom: '-35%', transform: [{ rotate: '-18deg' }] },
  glassStreakPrimary: { left: '14%', width: '18%', backgroundColor: 'rgba(255, 255, 255, 0.10)' },
  glassStreakSecondary: { left: '38%', width: '8%', backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  boardContent: { gap: 13, paddingTop: 32, paddingBottom: 35, paddingHorizontal: 46 },
  boardContentSmall: { paddingTop: 26, paddingBottom: 34, paddingHorizontal: 24, gap: 10 },
  ground: { height: 174 },
  groundSmall: { height: 176 },
  stand: { position: 'absolute', left: '27%', width: '30%', top: -6, height: 102, zIndex: 0 },
  standSmall: { left: '16%', width: '68%', top: -6, height: 66 },
  standLeg: { position: 'absolute', width: 18, top: 0, bottom: 0, backgroundColor: '#855332',
    borderLeftWidth: 4, borderLeftColor: '#AE794B', borderRightWidth: 3, borderRightColor: '#59371E',
    borderBottomWidth: 4, borderBottomColor: '#56351F', borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  standLeft: { left: 2, transform: [{ rotate: '4deg' }] },
  standRight: { right: 2, transform: [{ rotate: '-4deg' }] },
  standRail: { position: 'absolute', top: '48%', left: 14, right: 14, height: 8, backgroundColor: '#855332',
    borderTopWidth: 2, borderTopColor: '#AE794B', borderBottomWidth: 2, borderBottomColor: '#59371E' },
  standShadow: { position: 'absolute', width: 38, height: 8, bottom: -3,
    borderRadius: 10, backgroundColor: '#8B542466' },
  standLeftShadow: { left: -9 },
  standRightShadow: { right: -9 },
  lounger: { position: 'absolute', width: '24%', maxWidth: 248, minWidth: 158, aspectRatio: 520 / 272, left: 4, bottom: 4, zIndex: 1 },
  loungerSmall: { width: '46%', maxWidth: 184, minWidth: 140, left: 6, bottom: 6 },
  loungerArt: { ...StyleSheet.absoluteFill, transform: [{ scaleX: -1 }] },
  loungerShadow: { position: 'absolute', left: '6%', right: '3%', top: '79%', height: '19%',
    backgroundColor: '#91562038', borderRadius: 24, transform: [{ rotate: '4.5deg' }] },
  loungerContact: { position: 'absolute', height: '5.5%', borderRadius: 9, backgroundColor: '#6E3D168C' },
  // Contact points follow the flipped sprite's four visible feet at any scale.
  loungerRearOuter: { left: '4%', width: '11%', top: '82.5%' },
  loungerRearInner: { left: '21%', width: '11%', top: '79%' },
  loungerNearFoot: { left: '69%', width: '13%', top: '96.5%' },
  loungerFarFoot: { left: '89%', width: '10%', top: '88.5%' },
  actor: { position: 'absolute', right: 62, bottom: 3, zIndex: 3 },
  actorSmall: { right: '4%', bottom: -4 },
  actorShadow: { position: 'absolute', left: '26%', right: '15%', bottom: 4, height: 8,
    backgroundColor: '#90592855', borderRadius: 12 },
  title: { color: colors.text, fontFamily: fonts.black, fontSize: 51, lineHeight: 57, letterSpacing: -.5, marginBottom: 10,
    textShadowColor: 'rgba(7, 26, 33, 0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  titleSmall: { fontSize: 37, lineHeight: 41, marginBottom: 7 },
  handwriting: { fontFamily: 'CaveatBold' },
  intro: { color: colors.text, fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, maxWidth: 670,
    textShadowColor: 'rgba(7, 26, 33, 0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  introSmall: { fontSize: 16, lineHeight: 23 },
  codeSpace: { minHeight: 36 },
  codeLines: { flexDirection: 'row', gap: 18 },
  codeLinesSmall: { flexDirection: 'column', gap: 9 },
  chalkCode: { flex: 1, minWidth: 0, paddingVertical: 8, paddingHorizontal: 11, borderLeftWidth: 3, borderLeftColor: colors.mint,
    backgroundColor: 'rgba(7, 28, 36, 0.44)', borderRadius: 8 },
  codeLabel: { color: colors.text, fontFamily: fonts.extraBold, fontSize: 12, marginBottom: 4,
    textShadowColor: 'rgba(7, 26, 33, 0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  mono: { color: colors.chalk, fontSize: 16, lineHeight: 22,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }),
    textShadowColor: 'rgba(7, 26, 33, 0.72)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  attempt: { color: colors.error },
  choices: { gap: 8, flexDirection: 'row', flexWrap: 'wrap' },
  fullChoice: { width: '100%' },
  error: { color: colors.error, fontFamily: fonts.bold, fontSize: 14 },
  link: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, minHeight: 48 },
  linkText: { fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 19 },
  hint: { fontSize: 14, lineHeight: 20, marginBottom: 7 },
});
