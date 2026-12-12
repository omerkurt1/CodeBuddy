import { GameReviewLink, reviewExcerpt, useGameReview } from '../../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FarmStage } from '../../components/FarmStage';
import { codeColors, GameTopBar } from '../../components/GameFrame';
import { RememberLesson, useLessonFlow, useReducedLessonMotion } from '../../components/LessonIntro';
import { Action, Copy } from '../../components/ui';
import { evaluateExercise, exercises, isExercise, lessons, type ExerciseId } from '../../data/lessons';
import { fonts } from '../../theme';
import { useAppTheme, type AppPalette } from '../../ThemeProvider';

/** Sayfa çerçevesi temadan gelir; kod editörü iki temada da koyu kalır. */
function lessonColors(t: AppPalette) {
  return { page: t.page, ink: t.ink, muted: t.muted, panel: t.surface, line: t.line, depth: t.depth,
    selected: t.selected, accent: t.accent, accentDepth: t.accentDepth, accentInk: t.accentInk, onAccent: t.onAccent,
    error: t.danger, success: t.accentInk };
}
type LessonColors = ReturnType<typeof lessonColors>;
const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });

export default function ExerciseRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { palette } = useAppTheme();
  const styles = useMemo(() => makeStyles(lessonColors(palette)), [palette]);
  if (!id || !isExercise(id)) return (
    <SafeAreaView style={styles.page}><View style={styles.shell}>
      <Copy accessibilityRole="header" style={styles.title}>Ders bulunamadı</Copy>
      <Action onPress={() => router.replace('/oyunlar')}><Copy style={styles.nav}>Oyunlara dön</Copy></Action>
    </View></SafeAreaView>
  );
  return <ExerciseScreen key={id} id={id} />;
}

function ExerciseScreen({ id }: { id: ExerciseId }) {
  const lesson = lessons[id];
  const { mode, palette } = useAppTheme();
  const colors = useMemo(() => lessonColors(palette), [palette]);
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const exercise = exercises[id];
  const flow = useLessonFlow(id);
  const { complete, completed } = flow;
  const reduced = useReducedLessonMotion();
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const [source, setSource] = useState<string>(exercise.starter);
  const [results, setResults] = useState<ReturnType<typeof evaluateExercise>>();
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [hint, setHint] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [focused, setFocused] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const result = results?.[selected];
  const won = results?.every((entry) => entry.passed) ?? false;
  const number = result?.status === 'ran' && typeof result.value === 'number' ? result.value : 0;
  const success = !playing && won;
  const analysis = useGameReview(!playing && !flow.intro);
  const lines = source.split('\n');

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setPlaying(false);
      if (won && !completed) void complete().catch(() => setSaveFailed(true));
    }, reduced ? 0 : 850);
    return () => clearTimeout(timer);
  }, [complete, completed, playing, reduced, won]);

  function edit(value: string) {
    setSource(value);
    setResults(undefined);
    setSaveFailed(false);
  }

  function run() {
    const next = evaluateExercise(id, source);
    const firstFault = next.findIndex((test) => !test.passed);
    const failed = next[firstFault];
    const help = failed?.status === 'ran' ? exercise.hints[1] : failed?.message;
    analysis.record({ label: lesson.title, correct: firstFault === -1, caption: help,
      attempt: reviewExcerpt(source, failed?.line) });
    setResults(next);
    setSelected(Math.max(0, firstFault));
    setSaveFailed(false);
    if (next.some((test) => test.status === 'ran' && test.count > 0)) {
      setPlaying(true);
      if (!wide) { Keyboard.dismiss(); scroll.current?.scrollTo({ y: 0, animated: !reduced }); }
    }
  }

  let feedback = 'Kodu çalıştır ve iki denemenin sonucuna bak.';
  if (playing) feedback = 'Sahne kodunun sonucunu gösteriyor.';
  else if (success) feedback = 'İki deneme de doğru. Ders tamamlandı!';
  else if (result?.status === 'ran') feedback = result.passed ? 'Bu deneme doğru. Diğer denemeye de bak.'
    : result.count !== 1 ? 'Bu görevde sahne komutunu bir kez çalıştır.'
      : 'Kod çalıştı ama bu denemenin sonucu farklı. Beklenen değere bak.';
  else if (result) {
    const kind = { syntax: 'Yazım hatası', runtime: 'Çalışma hatası', unsupported: 'Desteklenmeyen kod', limit: 'Deneme sınırı' }[result.status];
    feedback = `${kind} · ${result.line}. satır. ${result.message}`;
  }

  if (flow.intro) return flow.intro;
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.page}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar right={<RememberLesson onPress={flow.remember} disabled={playing} />} />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.shell}>
          <Copy accessibilityRole="header" style={styles.title}>{lesson.title}</Copy>
          <View style={[styles.layout, wide && styles.wide]}>
            <View style={[styles.visual, wide && styles.visualWide]}>
              <View style={styles.scene}>
                <FarmStage active={playing && number > 0 ? 'tavuklara_yem_ver' : undefined}
                  done={!playing && number > 0 ? ['tavuklara_yem_ver'] : []} reduced={reduced} feedCount={number} />
              </View>
              {result?.status === 'ran' && result.count > 0 && (
                <View style={styles.output} testID="lesson-output">
                  <Copy style={styles.nav}>{number > 0 || typeof result.value === 'number'
                    ? `${number} yem` : showValue(result.value)}</Copy>
                </View>
              )}
              <View style={styles.cases}>
                {exercise.cases.map((sample, index) => (
                  <Action key={sample.label} onPress={() => setSelected(index)} disabled={playing}
                    accessibilityState={{ selected: index === selected }}
                    style={[styles.case, index === selected && styles.selected]}>
                    <Copy style={styles.nav}>{sample.label}</Copy>
                    <Copy style={styles.detail}>Hedef: {showValue(sample.expected)}</Copy>
                    {!!results && <Copy style={[styles.detail, { color: results[index].passed ? colors.success : colors.error }]}>
                      {results[index].passed ? 'Doğru' : 'Tekrar bak'}</Copy>}
                  </Action>
                ))}
              </View>
            </View>
            <View style={[styles.editor, wide && styles.editorWide]}>
              <View style={styles.editHead}>
                <View style={styles.inline}><Feather name="terminal" size={17} color={codeColors.keyword} /><Copy style={styles.navCode}>{exercise.file}</Copy></View>
                <Copy style={styles.detailCode}>{exercise.task}</Copy>
              </View>
              <View style={[styles.code, focused && styles.codeFocus]}>
                <View aria-hidden style={styles.gutter}>
                  {lines.map((_, index) => <Copy key={index} style={[styles.line, result?.line === index + 1 && styles.marked]}>{index + 1}</Copy>)}
                </View>
                <TextInput accessibilityLabel="Python kodu" value={source} onChangeText={edit} editable={!playing}
                  onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} multiline scrollEnabled={false} maxLength={1600}
                  autoCapitalize="none" autoCorrect={false} spellCheck={false} textAlignVertical="top"
                  style={[styles.input, { minHeight: Math.max(4, lines.length) * 24 + 20 }]} />
              </View>
              <View style={styles.controls}>
                <Action accessibilityLabel="Kodu çalıştır" onPress={run} disabled={playing} style={styles.run}>
                  <Feather name="play" size={17} color={colors.onAccent} /><Copy style={styles.runText}>Kodu çalıştır</Copy>
                </Action>
                <Action accessibilityLabel="Başlangıç koduna dön" disabled={playing} onPress={() => { edit(exercise.starter); setHint(0); }}
                  style={styles.reset}><Feather name="rotate-ccw" size={20} color={codeColors.ink} /></Action>
              </View>
              <Copy accessibilityRole={result && !playing && !result.passed ? 'alert' : undefined} accessibilityLiveRegion="polite"
                style={[styles.feedback, success && styles.success]}>{feedback}</Copy>
              <Action disabled={hint === 2} onPress={() => setHint(hint + 1)} style={styles.hint}>
                <Feather name="help-circle" size={17} color={codeColors.keyword} />
                <Copy style={styles.navCode}>{hint === 0 ? 'İpucu' : 'Bir ipucu daha'}</Copy>
              </Action>
              {exercise.hints.slice(0, hint).map((tip) => <Copy key={tip} style={styles.tip}>{tip}</Copy>)}
              {!!results && !playing && <GameReviewLink answers={analysis.answers} />}
              {saveFailed && <Action onPress={() => { void flow.complete().then(() => setSaveFailed(false)).catch(() => setSaveFailed(true)); }}
                style={styles.hint}><Copy style={styles.navCode}>İlerlemeyi yeniden kaydet</Copy></Action>}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function showValue(value: unknown) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'Boş liste';
  if (value === null) return 'Değer yok';
  return String(value);
}

const makeStyles = (colors: LessonColors) => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page }, scroll: { paddingHorizontal: 16, paddingBottom: 28 },
  shell: { width: '100%', maxWidth: 1200, alignSelf: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nav: { color: colors.ink, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 20 },
  navCode: { color: codeColors.ink, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 20 },
  title: { color: colors.ink, fontFamily: fonts.black, fontSize: 36, lineHeight: 43, letterSpacing: -.8, marginTop: 17, marginBottom: 12 },
  layout: { gap: 14 }, wide: { flexDirection: 'row', alignItems: 'flex-start' },
  visual: { minWidth: 0, gap: 7 }, visualWide: { flex: 1.45 },
  scene: { overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: colors.line, borderBottomWidth: 5, borderBottomColor: colors.depth },
  output: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 10, backgroundColor: colors.panel,
    borderRadius: 12, borderWidth: 1, borderColor: colors.line },
  cases: { flexDirection: 'row', gap: 8 }, case: { flex: 1, alignItems: 'flex-start', padding: 10, borderWidth: 1, borderColor: colors.line,
    borderBottomWidth: 4, borderBottomColor: colors.depth, borderRadius: 14, backgroundColor: colors.panel },
  selected: { backgroundColor: colors.selected, borderColor: colors.accent, borderBottomColor: colors.accentDepth },
  editor: { minWidth: 0, backgroundColor: codeColors.panel, borderRadius: 18, overflow: 'hidden' }, editorWide: { flex: 1 },
  editHead: { padding: 14, gap: 6 }, detail: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  detailCode: { color: codeColors.muted, fontSize: 14, lineHeight: 20 },
  code: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: codeColors.line, backgroundColor: codeColors.bg },
  codeFocus: { borderColor: codeColors.keyword }, gutter: { width: 30, paddingTop: 10, borderRightWidth: 1, borderColor: codeColors.line },
  line: { color: codeColors.muted, fontFamily: mono, fontSize: 12, textAlign: 'center', lineHeight: 24 },
  marked: { color: codeColors.bg, backgroundColor: codeColors.keyword },
  input: { flex: 1, minWidth: 0, color: codeColors.ink, fontFamily: mono, fontSize: 14, lineHeight: 24, padding: 8, paddingVertical: 10,
    ...Platform.select({ web: { outlineWidth: 0 } }) },
  controls: { flexDirection: 'row', gap: 8, padding: 10 },
  run: { flex: 1, minHeight: 48, backgroundColor: colors.accent, borderBottomWidth: 4, borderBottomColor: colors.accentDepth,
    borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  runText: { fontFamily: fonts.black, color: colors.onAccent },
  reset: { width: 48, borderWidth: 1, borderColor: codeColors.line, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  feedback: { color: codeColors.ink, fontSize: 14, lineHeight: 20, paddingHorizontal: 12, paddingVertical: 8 },
  success: { color: codeColors.bg, backgroundColor: codeColors.number },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 7, paddingHorizontal: 12 },
  tip: { color: codeColors.muted, fontSize: 14, lineHeight: 19, paddingHorizontal: 12, paddingBottom: 8 },
});
