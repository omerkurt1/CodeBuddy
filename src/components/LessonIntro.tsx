import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '../SessionProvider';
import { lessonIds, type LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import { fonts } from '../theme';
import { Action, Copy } from './ui';

const colors = { page: '#112B29', text: '#F0FFF4', muted: '#C2DAD0', ink: '#162D27', code: '#1E3D37', line: '#42665D', mint: '#D4F091' };
const scenes = {
  fox: { background: require('../../assets/excavation/surface.webp'), actor: require('../../assets/excavation/fox-ready.webp') },
  farm: { background: require('../../assets/farm/yard.webp'), actor: require('../../assets/farm/hen.webp') },
  launch: { background: require('../../assets/launch/hangar-0.webp'), actor: require('../../assets/launch/finn.webp') },
  dance: { background: require('../../assets/dance/stage.webp'), actor: require('../../assets/dance/xbot-idle.webp') },
  pizza: { background: require('../../assets/kitchen/pizza-counter.webp'), actor: require('../../assets/kitchen/panda-idle-0.webp') },
  sushi: { background: require('../../assets/kitchen/sushi-counter.webp'), actor: require('../../assets/kitchen/panda-idle-0.webp') },
};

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
  const scene = scenes[lesson.world];
  return <LessonIntroScreen lesson={lesson} scene={scene} hen={lesson.world === "farm"}
    worldText={`${lessonIds.indexOf(id) + 1} / ${lessonIds.length}  •  ${lesson.title}`}
    nextLabel={nextLabel} backLabel={backLabel} enter={enter} pending={pending} saveFailed={saveFailed}
    back={reviewing ? enter : () => router.canGoBack() ? router.back() : router.replace('/oyunlar')} />;
}

export function LessonIntroScreen({ lesson, scene, hen = false, worldText, nextLabel, backLabel, enter, back, pending, saveFailed }: {
  lesson: { topic: string; intro: string; examples: readonly string[]; captions: readonly string[] };
  scene: { background: number; actor: number }; hen?: boolean; worldText: string;
  nextLabel: string; backLabel: string; enter: () => void; back: () => void; pending?: boolean; saveFailed?: boolean;
}) {
  const reduced = useReducedLessonMotion();
  const { width } = useWindowDimensions();
  const [entrance] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reduced) return;
    entrance.setValue(0);
    const movement = Animated.timing(entrance, { toValue: 1, duration: 470, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' });
    movement.start();
    return () => movement.stop();
  }, [entrance, reduced]);
  const motion = { transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [65, 0] }) }] };
  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.shell}>
          <Action accessibilityLabel={backLabel} onPress={back} focusColor={colors.mint} style={styles.link}>
            <Feather name="arrow-left" size={18} color={colors.mint} />
            <Copy style={styles.linkText}>{backLabel}</Copy>
          </Action>
          <View style={[styles.layout, width >= 900 && styles.wide]}>
            <View style={width >= 900 && styles.column}>
              <View style={styles.stage}>
                <Image source={scene.background} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />
                <Animated.View style={[styles.actor, hen && styles.hen, !reduced && motion]}>
                  <Image source={scene.actor} contentFit={hen ? 'fill' : 'contain'}
                    style={hen ? styles.henSheet : StyleSheet.absoluteFill} accessible={false} />
                </Animated.View>
              </View>
              <Copy style={styles.world}>{worldText}</Copy>
            </View>
            <View style={[styles.story, width >= 900 && styles.column]}>
              <Copy accessibilityRole="header" style={styles.title}>{lesson.topic}</Copy>
              <Copy style={styles.intro}>{lesson.intro}</Copy>
              <View style={styles.examples}>
                {lesson.examples.map((example, i) => (
                  <View key={example} style={styles.example}>
                    <Copy style={styles.mono}>{example}</Copy>
                    <Copy style={styles.caption}>{lesson.captions[i]}</Copy>
                  </View>
                ))}
              </View>
              {saveFailed && <Copy accessibilityRole="alert" style={styles.intro}>Anlatım kaydı yazılamadı. Bir kez daha dene.</Copy>}
              <Action accessibilityLabel={nextLabel} onPress={enter} disabled={pending} focusColor={colors.mint} style={styles.primary}>
                <Copy style={styles.primaryText}>{nextLabel}</Copy>
                <Feather name="arrow-right" size={20} color={colors.ink} />
              </Action>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 28 },
  shell: { alignSelf: 'center', width: '100%', maxWidth: 1080 },
  layout: { gap: 18, marginTop: 6 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 30, marginTop: 35 },
  column: { flex: 1, minWidth: 0 },
  stage: { aspectRatio: 1.9, overflow: 'hidden', borderRadius: 14, width: '100%', backgroundColor: colors.code },
  actor: { position: 'absolute', left: '26%', bottom: '4%', width: '48%', height: '83%' },
  hen: { left: '40%', width: '20%', height: '66%', bottom: '8%', overflow: 'hidden' },
  henSheet: { position: 'absolute', width: '400%', height: '300%', top: 0, left: 0 },
  world: { color: colors.muted, fontSize: 14, fontFamily: fonts.bold, marginTop: 6 },
  story: { minWidth: 0, gap: 11 },
  title: { color: colors.text, fontFamily: fonts.black, fontSize: 34, lineHeight: 39, letterSpacing: -.85 },
  intro: { color: colors.muted, fontSize: 16, lineHeight: 23 },
  examples: { gap: 5, borderRadius: 12, overflow: 'hidden' },
  example: { paddingHorizontal: 13, paddingVertical: 8, backgroundColor: colors.code },
  mono: { fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }), color: colors.text, fontSize: 13, lineHeight: 19 },
  caption: { color: colors.mint, fontFamily: fonts.bold, fontSize: 12, lineHeight: 17 },
  primary: { backgroundColor: colors.mint, borderRadius: 10, paddingHorizontal: 14, gap: 10, flexDirection: 'row', alignItems: 'center' },
  primaryText: { color: colors.ink, fontFamily: fonts.black },
  link: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 7, minHeight: 48 },
  linkText: { color: colors.mint, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 19 },
  hint: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 7 },
});
