import { GameReviewLink, reviewExcerpt, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { flightTime, LaunchStage, type LaunchPhase } from '../components/LaunchStage';
import { Action, Copy } from '../components/ui';
import { launchChecks, launchStarter, lessonLaunchChecks, runLaunchPython, type Energy } from '../data/launch';
import { LAUNCH_GAME_ID } from '../data/storage';
import { LessonHints, RememberLesson, useGameLesson } from '../components/LessonIntro';
import { fonts } from '../theme';

const guidance = {
  syntax: 'İşaretin yazılışını ve koşul satırının sonundaki iki noktayı kontrol et.',
  shape: 'Bir if ve bir else bloğu kullan. Her komutu kendi bloğunun içine yaz.',
  condition: 'Koşulda enerji değişkenini 0 ile 100 arasında bir tam sayıyla karşılaştır.',
  command: 'Bu blokta kalkis_izni_ver() veya pil_uyarisi_ver() komutunu çağır.',
  length: 'Kod çok uzun. Başlangıçtaki kısa koşulu kullan.',
};

const phaseText: Record<LaunchPhase, string> = {
  standby: 'Kalkış bekleniyor',
  warning: 'Pil uyarısı',
  power: 'Sistemler açılıyor',
  gate: 'Hangar açılıyor',
  takeoff: 'Gemi kalkıyor',
  orbit: 'Gemi yörüngede',
};

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });
type Run = ReturnType<typeof runLaunchPython>;
type Flight = { phase: LaunchPhase; door: number };
const startingFlight: Flight = { phase: 'standby', door: 0 };

export default function LaunchScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const [sceneWidth, setSceneWidth] = useState(0);
  const lesson = useGameLesson('kalkis-kosulu', LAUNCH_GAME_ID);
  const { completed, completeDemo } = lesson;
  const checks = lesson.isLesson ? lessonLaunchChecks : launchChecks;
  const [source, setSource] = useState(launchStarter);
  const [energy, setEnergy] = useState<Energy>(60);
  const [run, setRun] = useState<Run>();
  const [flight, setFlight] = useState<Flight>(startingFlight);
  const [playing, setPlaying] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [hint, setHint] = useState(false);
  const [focused, setFocused] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const selected = run && run.status !== 'error' ? run.cases.find((trial) => trial.energy === energy) : undefined;
  const incorrect = run?.status === 'check' ? run.cases.find((trial) => !trial.passed) : undefined;
  const highlighted = run?.status === 'error' ? run.line
    : !playing && run?.status === 'check' ? run.conditionLine : selected?.line;
  const lines = source.split('\n');
  const analysis = useGameReview(!playing && !lesson.intro);

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (active) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { active = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!playing || !selected) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const finish = (next: Flight) => {
      setFlight(next);
      setPlaying(false);
      if (run?.status === 'complete' && !completed) {
        void completeDemo(LAUNCH_GAME_ID).catch(() => setSaveFailed(true));
      }
    };
    if (selected.outcome === 'warning') {
      timers.push(setTimeout(() => finish({ phase: 'warning', door: 0 }), reduced ? 0 : 280));
    } else if (reduced) {
      timers.push(setTimeout(() => finish({ phase: 'orbit', door: 3 }), 0));
    } else {
      [0, 1, 2, 3].forEach((door) => {
        timers.push(setTimeout(() => setFlight({ phase: 'gate', door }), 550 + door * 145));
      });
      const lift = 1_150;
      timers.push(setTimeout(() => setFlight({ phase: 'takeoff', door: 3 }), lift));
      timers.push(setTimeout(() => finish({ phase: 'orbit', door: 3 }), lift + flightTime));
    }
    return () => timers.forEach(clearTimeout);
  }, [completed, completeDemo, playing, reduced, run, selected]);

  function clearRun() {
    setRun(undefined);
    setFlight(startingFlight);
    setSaveFailed(false);
  }

  function edit(next: string) {
    setSource(next);
    clearRun();
  }

  function start() {
    if (playing) return;
    const result = runLaunchPython(source, checks);
    const missed = result.status === 'check' ? result.cases.find((item) => !item.passed) : undefined;
    const caption = result.status === 'error' ? guidance[result.error] : missed
      ? `%${missed.energy} pil denemesinde sınır koşulunu gözden geçir. Sınırın kendisi de kalkış için yeterli.`
      : undefined;
    analysis.record({ label: 'Kalkış kontrolü', correct: result.status === 'complete', caption,
      attempt: reviewExcerpt(source, result.status === 'error' ? result.line : result.conditionLine) });
    setRun(result);
    setSaveFailed(false);
    if (result.status === 'error') {
      setFlight(startingFlight);
      return;
    }
    setFlight(result.cases.find((trial) => trial.energy === energy)?.outcome === 'launch'
      ? { phase: 'power', door: 0 }
      : startingFlight);
    setPlaying(true);
    if (!wide) {
      Keyboard.dismiss();
      scroll.current?.scrollTo({ y: 0, animated: !reduced });
    }
  }

  let message: string | undefined;
  if (run?.status === 'error') message = run.line + '. satır. ' + guidance[run.error];
  else if (!playing && incorrect) {
    message = '%' + incorrect.energy + ' pilde ' +
      (incorrect.outcome === 'launch' ? 'kalkış izni verilmemeli.' : 'kalkış izni verilmesi gerekiyor.');
  } else if (!playing && run?.status === 'complete') {
    message = selected?.outcome === 'launch'
      ? 'Kalkış başarılı! Dört pil denemesi de geçti.'
      : 'Pil uyarısı doğru. Dört pil denemesi de geçti.';
  }
  const bad = run?.status === 'error' || (!playing && !!incorrect);
  const inEditor = wide || run?.status === 'error';
  const feedback = message ? (
    <Copy accessibilityRole={bad ? 'alert' : undefined} accessibilityLiveRegion="polite"
      style={[styles.message, inEditor && styles.editorMessage, bad ? styles.messageBad : styles.messageGood]}>{message}</Copy>
  ) : null;

  if (lesson.intro) return lesson.intro;
  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.shell}>
          <View style={styles.top}>
            <Action accessibilityLabel="Oyunlar" onPress={() => router.canGoBack() ? router.back() : router.replace('/oyunlar')} style={styles.back}>
              <Feather name="arrow-left" size={18} color={palette.text} />
              <Copy style={styles.smallText}>Oyunlar</Copy>
            </Action>
            {lesson.isLesson ? <RememberLesson onPress={lesson.remember} disabled={playing} /> : <Copy style={styles.brand}>CodeBuddy</Copy>}
          </View>

          <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>Kalkış İzni</Copy>
          <View style={[styles.workspace, wide && styles.wide]}>
            <View style={[styles.station, wide && styles.stationWide]}>
              <View style={styles.scene} onLayout={(event) => setSceneWidth(event.nativeEvent.layout.width)}>
                <LaunchStage phase={flight.phase} door={flight.door} reduced={reduced} width={sceneWidth} />
                <View style={styles.status}>
                  <Feather name={flight.phase === 'warning' ? 'alert-circle' : 'radio'} size={19}
                    color={flight.phase === 'warning' ? palette.amber : palette.mint} />
                  <Copy accessibilityLiveRegion="polite" style={styles.stageText}>{phaseText[flight.phase]}</Copy>
                  <Copy style={styles.percent}>Pil %{energy}</Copy>
                </View>
              </View>
              <Copy accessibilityRole="header" style={styles.label}>Denenecek pil seviyesi</Copy>
              <View style={styles.checks}>
                {checks.map((level) => {
                  const trial = !playing && run?.status !== 'error' ? run?.cases.find((value) => value.energy === level) : undefined;
                  const selected = energy === level;
                  return (
                    <Action key={level} accessibilityLabel={'Yüzde ' + level + ' pil'}
                      accessibilityState={{ selected }} disabled={playing}
                      onPress={() => { if (!selected) { setEnergy(level); clearRun(); } }}
                      style={[styles.check, selected && styles.checkSelected]}>
                      <Copy style={styles.smallText}>%{level}</Copy>
                      {trial && <Feather name={trial.passed ? 'check' : 'x'} size={15}
                        color={trial.passed ? palette.mint : palette.amber}
                        accessibilityLabel={trial.passed ? 'Doğru sonuç' : 'Yanlış sonuç'} />}
                    </Action>
                  );
                })}
              </View>
              {!inEditor && feedback}
            </View>

            <View style={[styles.editor, wide && styles.editorWide]}>
              <View style={styles.editorHead}>
                <View style={styles.file}>
                  <Feather name="terminal" size={17} color={palette.mint} />
                  <Copy accessibilityRole="header" style={styles.fileName}>kontrol.py</Copy>
                  <Copy style={styles.language}>Python</Copy>
                </View>
                <Copy style={styles.help}>Pil %60 veya üzerindeyse kalkışa izin ver. Koşulu düzeltip dört pil seviyesini dene.</Copy>
              </View>
              <View style={[styles.code, focused && styles.codeFocused]}>
                <View aria-hidden style={styles.gutter}>
                  {lines.map((_, index) => <Copy key={index} style={[styles.line,
                    highlighted === index + 1 && (bad ? styles.lineBad : styles.lineGood)]}>{index + 1}</Copy>)}
                </View>
                <TextInput accessibilityLabel="Python kodu" autoCapitalize="none" autoCorrect={false} spellCheck={false}
                  multiline scrollEnabled={false} editable={!playing} value={source} onChangeText={edit}
                  onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} textAlignVertical="top"
                  keyboardAppearance="dark" maxLength={1_600} selectionColor={palette.mint}
                  style={[styles.input, !wide && styles.mobileInput, { minHeight: Math.max(6, lines.length) * 24 + 20 }]} />
              </View>
              <View style={styles.controls}>
                <Action accessibilityLabel="Kodu çalıştır" disabled={playing} onPress={start} style={styles.run}>
                  <Feather name="play" size={17} color={palette.ink} />
                  <Copy style={styles.runText}>{playing ? 'Deneniyor' : 'Kodu çalıştır'}</Copy>
                </Action>
                <Action accessibilityLabel="Başlangıç koduna dön" disabled={playing} onPress={() => edit(launchStarter)} style={styles.reset}>
                  <Feather name="rotate-ccw" size={18} color={palette.text} />
                </Action>
              </View>
              {inEditor && feedback}
              {!!run && !playing && <GameReviewLink answers={analysis.answers} />}
              {saveFailed && (
                <Action onPress={() => { void completeDemo(LAUNCH_GAME_ID).then(() => setSaveFailed(false))
                  .catch(() => setSaveFailed(true)); }} style={styles.retry}>
                  <Copy style={styles.smallText}>Kayıt yapılamadı. Tekrar dene.</Copy>
                </Action>
              )}
              <View style={styles.hintBox}>
                {lesson.isLesson ? <LessonHints hints={[
                  'Pil tam %60 iken hangi blok çalışıyor?',
                  '> işareti eşitliği dışarıda bırakır. >= işareti eşitliği de kapsar.',
                ]} /> : <><Action accessibilityState={{ expanded: hint }} onPress={() => setHint(!hint)} style={styles.hint}>
                  <Feather name="help-circle" size={17} color={palette.mint} />
                  <Copy style={styles.smallText}>{hint ? 'İpucunu gizle' : 'İpucu'}</Copy>
                </Action>
                {hint && <Copy style={[styles.help, styles.hintText]}>Pil tam %60 ise de gemi kalkmalı. Python’da “büyük veya eşit” işareti {'>='} şeklinde yazılır.</Copy>}</>}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const palette = {
  page: '#101D2A', panel: '#172A3A', border: '#435E71', inset: '#0E1C2A', text: '#F2F9FC',
  muted: '#BCD5E0', mint: '#8AE7D1', mintUnder: '#1C4645', amber: '#FFD09A', amberUnder: '#473527', ink: '#123033',
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: palette.page },
  scroll: { paddingHorizontal: 16, paddingBottom: 30 },
  shell: { width: '100%', maxWidth: 1190, alignSelf: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 56,
    borderBottomWidth: 1, borderColor: palette.border },
  back: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  brand: { color: palette.text, fontFamily: fonts.black, fontSize: 19, letterSpacing: -.35 },
  smallText: { color: palette.text, fontFamily: fonts.bold, fontSize: 14, lineHeight: 19 },
  title: { color: palette.text, fontFamily: fonts.black, fontSize: 38, lineHeight: 44,
    letterSpacing: -.9, marginTop: 16, marginBottom: 14 },
  titleWide: { fontSize: 60, lineHeight: 65, letterSpacing: -1.65, marginTop: 23, marginBottom: 19 },
  workspace: { gap: 14 },
  wide: { flexDirection: 'row', alignItems: 'flex-start' },
  station: { minWidth: 0, gap: 9 },
  stationWide: { flex: 1.45 },
  scene: { overflow: 'hidden', borderRadius: 14, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.panel },
  status: { minHeight: 48, alignItems: 'center', flexDirection: 'row', gap: 9, paddingHorizontal: 12 },
  stageText: { color: palette.text, fontFamily: fonts.extraBold, fontSize: 15, lineHeight: 22, flex: 1 },
  percent: { color: palette.mint, fontFamily: fonts.bold, fontSize: 14, fontVariant: ['tabular-nums'] },
  label: { color: palette.muted, fontFamily: fonts.bold, fontSize: 14, paddingTop: 4 },
  checks: { flexDirection: 'row', gap: 6 },
  check: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, minWidth: 0, borderWidth: 1, borderRadius: 8, borderColor: palette.border, backgroundColor: palette.panel },
  checkSelected: { backgroundColor: palette.mintUnder, borderColor: palette.mint },
  editor: { minWidth: 0, borderRadius: 14, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.panel, overflow: 'hidden' },
  editorWide: { flex: 1 },
  editorHead: { padding: 12, gap: 7 },
  file: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  fileName: { flex: 1, color: palette.text, fontFamily: mono, fontSize: 15 },
  language: { color: palette.mint, fontFamily: fonts.extraBold, fontSize: 13 },
  help: { color: palette.muted, fontSize: 15, lineHeight: 22 },
  code: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.border, backgroundColor: palette.inset },
  codeFocused: { borderColor: palette.mint },
  gutter: { width: 33, paddingTop: 10, borderRightWidth: 1, borderColor: palette.border },
  line: { color: palette.muted, textAlign: 'center', fontFamily: mono, fontSize: 12, lineHeight: 24 },
  lineBad: { color: palette.amber, backgroundColor: palette.amberUnder },
  lineGood: { color: palette.mint, backgroundColor: palette.mintUnder },
  input: { flex: 1, minWidth: 0, color: palette.text, fontFamily: mono, fontSize: 14, lineHeight: 24,
    paddingHorizontal: 9, paddingVertical: 10, ...Platform.select({ web: { outlineWidth: 0 } }) },
  mobileInput: { fontSize: 16 },
  controls: { flexDirection: 'row', gap: 8, padding: 9 },
  run: { flex: 1, flexDirection: 'row', gap: 8, alignItems: 'center', borderRadius: 8, backgroundColor: palette.mint },
  runText: { color: palette.ink, fontFamily: fonts.black, fontSize: 16 },
  reset: { width: 48, borderWidth: 1, borderColor: palette.border, borderRadius: 8 },
  message: { padding: 9, borderRadius: 8, fontFamily: fonts.bold, fontSize: 14, lineHeight: 21 },
  editorMessage: { marginHorizontal: 9, marginBottom: 9 },
  messageBad: { backgroundColor: palette.amberUnder, color: palette.amber },
  messageGood: { backgroundColor: palette.mintUnder, color: palette.mint },
  retry: { marginHorizontal: 9, alignSelf: 'flex-start' },
  hintBox: { paddingHorizontal: 12, borderTopWidth: 1, borderColor: palette.border },
  hint: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 7 },
  hintText: { paddingBottom: 10 },
});
