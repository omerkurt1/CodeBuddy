import { GameReviewLink, reviewExcerpt, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { codeColors, GameTopBar } from '../components/GameFrame';
import { FarmStage } from '../components/FarmStage';
import { Action, Copy } from '../components/ui';
import { farmRoutine, farmStarter, farmStepMs, farmTasks, runFarmPython } from '../data/farm';
import { FARM_GAME_ID } from '../data/storage';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useAppTheme, useThemePalette, type AppPalette } from '../ThemeProvider';

/** Sahne dışındaki çerçeve renkleri temadan gelir; oyunun kendi renkleri sabit kalır. */
function colorPalette(t: AppPalette) {
  return {
    page: t.page,
    ink: t.ink,
    white: t.ink,
    paper: t.surface,
    rule: t.line,
    depth: t.depth,
    muted: t.muted,
    soft: t.muted,
    green: t.accent,
    accentDepth: t.accentDepth,
    onAccent: t.onAccent,
    selected: t.selected,
    bright: t.accentInk,
    error: t.danger,
    errorPaper: t.dangerSoft,
    code: codeColors.bg,
    codeInk: codeColors.ink,
    codeLine: codeColors.muted,
    codeRule: codeColors.line,
    codeMark: codeColors.keyword,
  };
}
type ColorPalette = ReturnType<typeof colorPalette>;

function useThemed() {
  const palette = useThemePalette();
  return useMemo(() => {
    const color = colorPalette(palette);
    return { color, styles: makeStyles(color) };
  }, [palette]);
}
const messages = {
  parentheses: 'Komutu çalıştırmak için sonuna () ekle.',
  syntax: 'Python bu satırı okuyamadı. Parantezleri ve satır sonunu kontrol et.',
  indentation: 'Satırın başındaki boşlukları kontrol et.',
  unsupported: 'Bu görevde bakım komutlarını ve istersen range döngüsünü kullan.',
  arguments: 'Bu komutun parantezini boş bırak.',
  name: 'Komutun yazılışını başlangıç koduyla karşılaştır.',
  limit: 'Bu görevde dört bakım işi var. Tekrar sayısını küçült.',
};
const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });

export default function FarmScreen() {
  const { color, styles } = useThemed();
  const { mode } = useAppTheme();
  const { width } = useWindowDimensions();
  const wide = width >= 920;
  const { completeDemo, session } = useSession();
  const completed = session.completed_game_ids.includes(FARM_GAME_ID);
  const [source, setSource] = useState(farmStarter);
  const [run, setRun] = useState<ReturnType<typeof runFarmPython>>();
  const [played, setPlayed] = useState(0);
  const [reduced, setReduced] = useState(false);
  const [hint, setHint] = useState(false);
  const [focused, setFocused] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const active = run?.steps[played];
  const done = run?.steps.slice(0, played).map((part) => part.command) ?? [];
  const won = run?.status === 'served' && !active;
  const analysis = useGameReview(!active);
  const failed = !active && (run?.status === 'error' || run?.status === 'recipe');
  const line = active?.line ?? (failed ? run.line : undefined);
  const lines = source.split('\n');

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!active || !run) return;
    const timer = setTimeout(() => {
      setPlayed(played + 1);
      if (played + 1 === run.steps.length && run.status === 'served' && !completed) {
        void completeDemo(FARM_GAME_ID).catch(() => setSaveError(true));
      }
    }, reduced ? 360 : farmStepMs);
    return () => clearTimeout(timer);
  }, [active, completed, completeDemo, played, reduced, run]);

  function edit(next: string) {
    setSource(next);
    setRun(undefined);
    setPlayed(0);
    setSaveError(false);
  }

  function start() {
    const result = runFarmPython(source);
    const correct = result.status === 'served';
    const caption = result.status === 'error' ? messages[result.error] : result.status === 'recipe'
      ? result.expected ? `Sırada ${result.expected}() var.` : 'Bakım listesi tamam. Fazla komutu çıkar.'
      : 'Bakım sırasındaki eksik adımı tamamla.';
    analysis.record({ label: 'Sabah bakımı', correct, caption, attempt: reviewExcerpt(source, 'line' in result ? result.line : undefined),
      code: result.status === 'recipe' && result.expected ? result.expected + '()' : undefined });
    setPlayed(0);
    setRun(result);
    setSaveError(false);
    if (result.steps.length && !wide) {
      Keyboard.dismiss();
      scroll.current?.scrollTo({ y: 0, animated: !reduced });
    }
  }

  let feedback = 'Bakım listesi hazır. İlk iş tavuklarla başlıyor.';
  if (active) feedback = farmTasks[active.command].action;
  else if (won) feedback = 'Sabah bakımı tamamlandı!';
  else if (run?.status === 'error') feedback = `${run.line}. satır. ${messages[run.error]}`;
  else if (run?.status === 'recipe') feedback = run.expected
    ? `${run.line}. satır. Sırada ${run.expected}() var.` : `${run.line}. satır. Bakım listesi tamam. Fazla komutu çıkar.`;
  else if (run?.status === 'unfinished') feedback = 'Bakım yarım kaldı. Listede sıradaki hayvanı kontrol et.';

  const status = (
    <>
    <Copy accessibilityRole={failed ? 'alert' : undefined} accessibilityLiveRegion="polite"
      style={[styles.feedback, failed && styles.feedbackError, won && styles.feedbackWon]}>{feedback}</Copy>
    {!!run && !active && <GameReviewLink answers={analysis.answers} />}
    </>
  );

  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.page}>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <GameTopBar />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.shell}>
          <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>Hayvan Çiftliği</Copy>
          <View style={[styles.workspace, wide && styles.wide]}>
            <View style={[styles.show, wide && styles.showWide]}>
              <View style={styles.scene}>
                <FarmStage active={active?.command} done={done} reduced={reduced} />
                {(!failed || wide) && status}
              </View>
              <View style={styles.checkHead}>
                <Copy style={styles.checkTitle}>Sabah bakımı</Copy>
                <Copy style={styles.count}>{done.length} / {farmRoutine.length}</Copy>
              </View>
              <View style={styles.checklist}>
                {farmRoutine.map((command) => (
                  <View key={command} style={[styles.task, active?.command === command && styles.activeTask]}
                    accessibilityLabel={farmTasks[command].label + (done.includes(command) ? ', tamamlandı' : active?.command === command ? ', sırada' : ', bekliyor')}>
                    <Feather name={done.includes(command) ? 'check-circle' : active?.command === command ? 'play-circle' : 'circle'}
                      size={15} color={color.green} />
                    <Copy style={styles.taskText}>{farmTasks[command].label}</Copy>
                  </View>
                ))}
              </View>
            </View>
            <View style={[styles.editor, wide && styles.editorWide]}>
              <View style={styles.editorHead}>
                <View style={styles.inline}>
                  <Feather name="terminal" size={18} color={color.bright} />
                  <Copy accessibilityRole="header" style={styles.filename}>ciftlik.py</Copy>
                  <Copy style={styles.language}>Python</Copy>
                </View>
                <Copy style={styles.help}>Koyunu ağıla alan satırı düzelt. Sonra dört bakım işini sırayla çalıştır.</Copy>
              </View>
              <View style={[styles.code, focused && styles.codeFocused]}>
                <View aria-hidden style={styles.gutter}>
                  {lines.map((_, index) => (
                    <Copy key={index} style={[styles.line, index + 1 === line && (failed ? styles.badLine : styles.activeLine)]}>{index + 1}</Copy>
                  ))}
                </View>
                <TextInput accessibilityLabel="Python kodu" autoCapitalize="none" autoCorrect={false} spellCheck={false}
                  multiline scrollEnabled={false} editable={!active} value={source} onChangeText={edit}
                  onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} textAlignVertical="top"
                  keyboardAppearance="dark" maxLength={1600} selectionColor={color.green}
                  style={[styles.input, { minHeight: Math.max(5, lines.length) * 25 + 20 }]} />
              </View>
              <View style={styles.controls}>
                <Action accessibilityLabel="Kodu çalıştır" onPress={start} disabled={!!active} style={styles.run}>
                  <Feather name="play" size={19} color={color.onAccent} />
                  <Copy style={styles.runText}>{active ? 'Bakım sürüyor' : 'Bakımı başlat'}</Copy>
                </Action>
                <Action accessibilityLabel="Başlangıç koduna dön" onPress={() => edit(farmStarter)} disabled={!!active} style={styles.reset}>
                  <Feather name="rotate-ccw" size={19} color={color.bright} />
                </Action>
              </View>
              {!wide && failed && status}
              <View style={styles.hint}>
                <Action onPress={() => setHint(!hint)} accessibilityState={{ expanded: hint }} style={styles.inline}>
                  <Feather name="help-circle" size={16} color={color.bright} />
                  <Copy style={styles.language}>{hint ? 'İpucunu gizle' : 'İpucu'}</Copy>
                </Action>
                {hint && <Copy style={styles.hintCopy}>Koyun satırının sonuna bak. Diğer komutlar nasıl bitiyor?</Copy>}
              </View>
              {saveError && <Action onPress={() => { void completeDemo(FARM_GAME_ID)
                .then(() => setSaveError(false)).catch(() => setSaveError(true)); }} style={styles.hint}>
                <Copy style={styles.hintCopy}>İlerleme kaydedilemedi. Tekrar kaydet.</Copy>
              </Action>}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (color: ColorPalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  scroll: { paddingHorizontal: 16, paddingBottom: 34 },
  shell: { width: '100%', maxWidth: 1200, alignSelf: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  nav: { color: color.white, fontSize: 15, fontFamily: fonts.extraBold },
  title: { color: color.white, fontFamily: fonts.black, fontSize: 34, lineHeight: 42, letterSpacing: -.85, marginTop: 18, marginBottom: 14 },
  titleWide: { fontSize: 54, lineHeight: 63, marginTop: 22, marginBottom: 18 },
  workspace: { gap: 16 },
  wide: { flexDirection: 'row', alignItems: 'flex-start' },
  show: { minWidth: 0 },
  showWide: { flex: 1.52 },
  scene: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#235342', borderWidth: 1, borderColor: color.rule,
    borderBottomWidth: 5, borderBottomColor: color.depth },
  feedback: { color: color.onAccent, backgroundColor: color.green, paddingHorizontal: 13, paddingVertical: 9, fontSize: 14, lineHeight: 20, fontFamily: fonts.bold },
  feedbackError: { color: color.error, backgroundColor: color.errorPaper },
  feedbackWon: { color: color.bright, backgroundColor: color.selected },
  checkHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 11, marginBottom: 5 },
  checkTitle: { color: color.white, fontFamily: fonts.extraBold, fontSize: 17 },
  count: { color: color.soft, fontFamily: fonts.bold, fontVariant: ['tabular-nums'], fontSize: 15 },
  checklist: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  task: { flexGrow: 1, flexBasis: 63, minHeight: 38, paddingHorizontal: 6, paddingVertical: 5, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 12, borderWidth: 1, borderColor: color.rule,
    backgroundColor: color.paper },
  activeTask: { backgroundColor: color.selected, borderColor: color.green },
  taskText: { color: color.white, fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, flexShrink: 1 },
  editor: { minWidth: 0, backgroundColor: color.paper, overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: color.rule,
    borderBottomWidth: 5, borderBottomColor: color.depth },
  editorWide: { flex: 1 },
  editorHead: { paddingHorizontal: 14, paddingVertical: 10, gap: 5 },
  filename: { fontFamily: mono, color: color.ink, fontSize: 15 },
  language: { fontFamily: fonts.extraBold, color: color.bright, fontSize: 13 },
  help: { color: color.muted, fontSize: 15, lineHeight: 22 },
  code: { flexDirection: 'row', borderWidth: 2, borderColor: color.code, backgroundColor: color.code },
  codeFocused: { borderColor: color.codeMark },
  gutter: { width: 33, paddingTop: 10, borderRightWidth: 1, borderColor: color.codeRule },
  line: { color: color.codeLine, fontFamily: mono, fontSize: 13, lineHeight: 25, textAlign: 'center' },
  badLine: { color: color.error, backgroundColor: color.errorPaper },
  activeLine: { color: color.code, backgroundColor: color.codeMark },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 8, paddingVertical: 10, color: color.codeInk, fontFamily: mono, fontSize: 16, lineHeight: 25,
    ...Platform.select({ web: { outlineWidth: 0 } }) },
  controls: { flexDirection: 'row', padding: 10, gap: 8 },
  run: { flex: 1, minHeight: 48, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: color.green, borderBottomWidth: 4, borderBottomColor: color.accentDepth },
  runText: { color: color.onAccent, fontFamily: fonts.black, fontSize: 16 },
  reset: { width: 48, borderWidth: 1, borderColor: color.rule, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  hint: { borderTopWidth: 1, borderColor: color.rule, paddingHorizontal: 14 },
  hintCopy: { color: color.muted, fontSize: 14, lineHeight: 21, paddingBottom: 10 },
});
