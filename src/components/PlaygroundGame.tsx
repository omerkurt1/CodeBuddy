import { GameReviewLink, reviewExcerpt, useGameReview } from './GameReview';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  furniture, laneNames, railCourse, railLesson, railSolution, railStarter, roomLesson, roomOrders, roomSolution,
  roomStarter, runRail, runRoom, type RailFrame, type RoomFrame, type Run,
} from '../data/playground';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';
import { codeColors, GameTopBar } from './GameFrame';
import { LessonIntroScreen, RememberLesson, useReducedLessonMotion } from './LessonIntro';
import { RailStage, RoomStage } from './PlaygroundStage';
import { Action, Copy } from './ui';

type StageState<T> = { round: number; frames: readonly T[]; cursor: number; running: boolean; reduced: boolean; duration: number; victory: boolean };
type Game<T> = {
  title: string; rail?: boolean; lesson: typeof roomLesson | typeof railLesson;
  task: string; hint: string; starter: string; solution: string; count: number;
  run: (source: string, round: number) => Run<T>;
  stage: (state: StageState<T>) => ReactNode;
  report: (state: StageState<T>) => string;
};

const room: Game<RoomFrame> = {
  title: 'Oda Atölyesi', lesson: roomLesson,
  task: 'kutu eşyaları karışık tutar. siparis doğru sırayı verir. Döngünün okuduğu listeyi değiştir.',
  hint: 'kutu karışık liste. for satırında siparis listesini kullan. Yerleştirme komutu olduğu gibi kalabilir.',
  starter: roomStarter, solution: roomSolution, count: roomOrders.length,
  run: (source, round) => runRoom(source, roomOrders[round]),
  stage: ({ frames, cursor, running, reduced }) => <RoomStage frames={frames.slice(0, cursor + Number(running))} reduced={reduced} />,
  report: ({ round }) => roomOrders[round].map((item, index) => `${index + 1}. ${furniture[item]}`).join('  ·  '),
};

const rail: Game<RailFrame> = {
  title: 'Ray Koşusu', rail: true, lesson: railLesson,
  task: 'Her engel için bir hareket seç. Bariyerde zıpla, vagon gelince boş şeride gir.',
  hint: 'zipla() yalnızca engel == "bariyer" doğruysa çalışmalı. else içine serit_sec(bos_serit()) yaz.',
  starter: railStarter, solution: railSolution, count: 4,
  run: (source, round) => runRail(source, railCourse(round)),
  stage: ({ frames, cursor, running, round, reduced, duration, victory }) => <RailStage
    frame={running || frames[cursor - 1]?.correct === false ? frames[running ? cursor : cursor - 1] : undefined}
    previous={frames[cursor - 1]} upcoming={cursor === 0 ? railCourse(round)[0] : undefined}
    reduced={reduced || !running} duration={duration} victory={victory} />,
  report: ({ round, cursor, running }) => {
    const course = railCourse(round);
    const upcoming = course[cursor];
    const summary = `${cursor} / ${course.length} engel denendi.`;
    if (!upcoming || (cursor > 0 && !running)) return summary;
    return `${summary} Sırada ${upcoming.kind === 'vagon' ? `vagon var. Boş şerit ${laneNames[upcoming.open].toLocaleLowerCase('tr')}.` : 'bariyer var.'}`;
  },
};

export function PlaygroundGame({ isRail = false }: { isRail?: boolean }) {
  return isRail ? <GameScreen game={rail} /> : <GameScreen game={room} />;
}

function GameScreen<T>({ game }: { game: Game<T> }) {
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const reduced = useReducedLessonMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [screen, setScreen] = useState<'intro' | 'game' | 'review'>('intro');
  const [round, setRound] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [source, setSource] = useState(game.starter);
  const [run, setRun] = useState<Run<T>>();
  const [cursor, setCursor] = useState(0);
  const [help, setHelp] = useState(0);
  const [solved, setSolved] = useState<number[]>([]);
  const frames = run?.frames ?? [];
  const running = !!run && cursor < frames.length;
  const analysis = useGameReview(screen === 'game' && !running);
  const duration = reduced ? 100 : game.rail ? 740 : 510;
  const { mode, palette } = useAppTheme();
  // Çerçeve temadan gelir; kod konsolu iki temada da koyu kalır.
  const theme = { page: palette.page, ink: palette.ink, desk: codeColors.panel, button: palette.accent, buttonDepth: palette.accentDepth,
    onButton: palette.onAccent };

  useEffect(() => {
    if (!running || !run) return;
    const timer = setTimeout(() => {
      setCursor(cursor + 1);
      if (cursor + 1 === run.frames.length && run.success) {
        setSolved((previous) => previous.includes(round) ? previous : [...previous, round]);
      }
    }, duration);
    return () => clearTimeout(timer);
  }, [cursor, duration, round, run, running]);

  function play() {
    setCursor(0);
    setAttempt((previous) => previous + 1);
    const result = game.run(source, round);
    analysis.record({ label: game.lesson.topic, correct: result.success, caption: result.message, attempt: reviewExcerpt(source) });
    setRun(result);
    Keyboard.dismiss();
    if (!wide) scroll.current?.scrollTo({ y: 0, animated: !reduced });
  }

  function nextRound() {
    analysis.reset();
    setRound((round + 1) % game.count);
    setRun(undefined);
    setCursor(0);
    setHelp(0);
  }

  if (screen !== 'game') {
    const reviewing = screen === 'review';
    const enter = () => setScreen('game');
    return <LessonIntroScreen lesson={game.lesson}
      reviewing={reviewing} nextLabel={reviewing ? 'Oyuna dön' : 'Oyuna geç'} backLabel={reviewing ? 'Koda dön' : 'Oyunlar'}
      enter={enter} back={reviewing ? enter : () => router.replace('/oyunlar')} />;
  }

  const stageState = { frames, cursor, round, running, reduced, duration, victory: run?.success === true && !running };
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={[styles.page, { backgroundColor: theme.page }]}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar right={<RememberLesson disabled={running} onPress={() => setScreen('review')} />} />
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.wrap}>
          <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide, { color: theme.ink }]}>{game.title}</Copy>
          <View style={[styles.desk, wide && styles.deskWide]}>
            <View style={[styles.stageColumn, wide && styles.stageWide]}>
              <View key={attempt}>{game.stage(stageState)}</View>
              <View style={styles.stageInfo}>
                <Copy style={[styles.report, { color: theme.ink }]}>{game.rail ? 'Parkur' : 'Sipariş sırası'} {round + 1}/{game.count}</Copy>
                <Copy style={[styles.description, { color: theme.ink }]}>{game.report(stageState)}</Copy>
              </View>
              {run && !running && <Copy accessibilityLiveRegion="polite" accessibilityRole={run.success ? undefined : 'alert'}
                style={[styles.result, run.success ? styles.success : styles.error]}>{run.message}</Copy>}
              {run && !running && <GameReviewLink answers={analysis.answers} />}
              {solved.includes(round) && <View style={styles.roundActions}>
                <Action onPress={nextRound} disabled={running} style={[styles.secondary, { borderColor: theme.ink }]}>
                  <Copy style={[styles.linkText, { color: theme.ink }]}>{game.rail ? 'Sonraki parkur' : 'Sonraki sipariş'}</Copy>
                  <Feather name="arrow-right" color={theme.ink} size={17} />
                </Action>
                <Copy style={[styles.description, { color: theme.ink }]}>Tamamlanan {solved.length}/{game.count}</Copy>
              </View>}
            </View>
            <View style={[styles.console, wide && styles.consoleWide, { backgroundColor: theme.desk }]}>
              <Copy accessibilityRole="header" style={styles.consoleTitle}>Python kodu</Copy>
              <Copy style={styles.task}>{game.task}</Copy>
              <TextInput accessibilityLabel="Python kodu" multiline editable={!running} maxLength={1600}
                value={source} onChangeText={setSource} autoCapitalize="none" autoCorrect={false} spellCheck={false}
                style={styles.editor} selectionColor="#C1DCFF" />
              <View style={styles.controls}>
                <Action onPress={play} disabled={running} focusColor="#FFFFFF" style={[styles.play, { backgroundColor: theme.button, borderBottomColor: theme.buttonDepth }]}>
                  <Feather name="play" color={theme.onButton} size={18} />
                  <Copy style={[styles.linkText, { color: theme.onButton }]}>{running ? 'Çalışıyor' : 'Çalıştır'}</Copy>
                </Action>
                <Action onPress={() => setHelp((previous) => previous ? 0 : 1)} accessibilityState={{ expanded: help > 0 }}
                  style={styles.help} focusColor="#FFFFFF">
                  <Copy style={styles.helpText}>{help ? 'İpucunu gizle' : 'İpucu'}</Copy>
                </Action>
              </View>
              {help > 0 && <View style={styles.hint}>
                <Copy style={styles.task}>{game.hint}</Copy>
                {help === 1 ? <Action onPress={() => setHelp(2)} style={styles.help} focusColor="#FFFFFF">
                  <Copy style={styles.helpText}>Çözümü göster</Copy>
                </Action> : <>
                  <Copy selectable style={[styles.editor, styles.solution]}>{game.solution}</Copy>
                  <Action disabled={running} onPress={() => setSource(game.solution)} style={styles.help} focusColor="#FFFFFF">
                    <Copy style={styles.helpText}>Çözümü editöre al</Copy>
                  </Action>
                </>}
              </View>}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const mono = Platform.select({ ios: 'Menlo', default: 'monospace' });
const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 36 },
  wrap: { width: '100%', maxWidth: 1240, alignSelf: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  link: { alignSelf: 'flex-start', alignItems: 'center', flexDirection: 'row', gap: 8 },
  title: { fontFamily: fonts.black, fontSize: 38, lineHeight: 46, marginBottom: 12, letterSpacing: -.8 },
  titleWide: { fontSize: 54, lineHeight: 62 },
  desk: { gap: 16 },
  deskWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 22 },
  stageColumn: { minWidth: 0 },
  stageWide: { flex: 1.5 },
  stageInfo: { marginTop: 10, gap: 3 },
  report: { fontFamily: fonts.black, fontSize: 15 },
  description: { fontSize: 15, lineHeight: 21 },
  roundActions: { marginTop: 9, flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  secondary: { paddingHorizontal: 10, flexDirection: 'row', gap: 7, alignItems: 'center', borderWidth: 1, borderRadius: 12 },
  linkText: { fontFamily: fonts.extraBold, fontSize: 15 },
  result: { padding: 10, marginTop: 10, borderRadius: 12, fontFamily: fonts.extraBold, lineHeight: 21 },
  success: { color: '#14523D', backgroundColor: '#DCF6E7' },
  error: { color: '#792A2B', backgroundColor: '#FFE7E3' },
  console: { padding: 15, borderRadius: 18, minWidth: 0, gap: 9 },
  consoleWide: { flex: 1 },
  consoleTitle: { fontFamily: fonts.black, color: codeColors.ink, fontSize: 23, lineHeight: 29 },
  task: { color: codeColors.muted, fontSize: 15, lineHeight: 21 },
  editor: { fontFamily: mono, fontSize: 14, lineHeight: 21, minHeight: 132, padding: 11, color: codeColors.ink,
    backgroundColor: codeColors.bg, borderRadius: 10, borderWidth: 1, borderColor: codeColors.line, textAlignVertical: 'top' },
  solution: { minHeight: 0 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  play: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 48, paddingHorizontal: 16, borderRadius: 14, borderBottomWidth: 4 },
  help: { paddingHorizontal: 8, alignSelf: 'flex-start' },
  helpText: { color: codeColors.ink, fontFamily: fonts.extraBold, fontSize: 15, textDecorationLine: 'underline' },
  hint: { paddingTop: 8, borderTopWidth: 1, borderTopColor: codeColors.line, gap: 4 },
});
