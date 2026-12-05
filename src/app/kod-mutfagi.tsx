import { GameReviewLink, reviewExcerpt, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KitchenScene, kitchenMotion } from '../components/KitchenScene';
import { Action, Copy } from '../components/ui';
import { kitchenLevels, runKitchenPython, type KitchenCommand, type KitchenLevel } from '../data/kitchen';
import { PIZZA_GAME_ID, SUSHI_GAME_ID } from '../data/storage';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';

const stages = [
  { key: 'pizza', number: 1 },
  { key: 'sushi', number: 2 },
] as const;

const commandText: Record<KitchenCommand, string> = {
  sos_sur: 'Sos hamurun üzerine yayıldı.',
  peynir_ekle: 'Peynir eklendi.',
  sucuk_ekle: 'Sucuk dilimleri yerini aldı.',
  pisir: 'Pizza fırından çıktı.',
  kutula: 'Pizza kutuda.',
  pirinc_ser: 'Pirinç yosun yaprağına yayıldı.',
  somon_ekle: 'Bir parça somon eklendi.',
  rulo_yap: 'Sushi rulosu sarıldı.',
  dilimle: 'Rulo dilimlendi.',
};

const errorText = {
  parentheses: 'Komutun sonuna parantez ekle.',
  syntax: 'Python bu satırı okuyamadı. Parantezleri ve döngü satırının sonunu kontrol et.',
  indentation: 'Döngünün içindeki komutu dört boşluk içeriden başlat.',
  unsupported: 'Bu görevde verilen komutları ve örnekteki döngü biçimini kullan.',
  arguments: 'Bu komut parantez içine bir değer almaz.',
  name: 'Komutun yazılışını tarifle karşılaştır.',
  limit: 'Bu tarif çok uzadı. Komut veya tekrar sayısını azalt.',
};
type Run = ReturnType<typeof runKitchenPython>;
const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });

export default function KitchenScreen() {
  const { session, completeDemo } = useSession();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const compact = width < 370;
  const pizzaDone = session.completed_game_ids.includes(PIZZA_GAME_ID);
  const sushiDone = session.completed_game_ids.includes(SUSHI_GAME_ID);
  const [level, setLevel] = useState<KitchenLevel>(pizzaDone && !sushiDone ? 'sushi' : 'pizza');
  const [source, setSource] = useState<string>(kitchenLevels[level].starter);
  const [run, setRun] = useState<Run | null>(null);
  const [cursor, setCursor] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [hint, setHint] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const pendingSave = useRef(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const mission = kitchenLevels[level];
  const step = playing ? run?.steps[cursor] : undefined;
  const displayed = cursor + (step ? 1 : 0);
  const served = !playing && run?.status === 'served';
  const analysis = useGameReview(!playing);
  const failed = !playing && (run?.status === 'error' || run?.status === 'recipe');
  const activeLine = step?.line ?? (failed ? run.line : undefined);
  const lines = source.split('\n');

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (mounted) setReduced(value); });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => { mounted = false; subscription.remove(); };
  }, []);

  useEffect(() => {
    if (!playing || !run) return;
    const timer = setTimeout(() => {
      const next = cursor + 1;
      setCursor(next);
      if (next === run.steps.length) setPlaying(false);
    }, reduced ? 0 : kitchenMotion);
    return () => clearTimeout(timer);
  }, [cursor, playing, reduced, run]);

  const saveCompletion = useCallback(async () => {
    if (pendingSave.current || (level === 'pizza' ? pizzaDone : sushiDone)) return;
    pendingSave.current = true;
    setSaving(true);
    setSaveError(false);
    try {
      await completeDemo(level === 'pizza' ? PIZZA_GAME_ID : SUSHI_GAME_ID);
    } catch {
      setSaveError(true);
    } finally {
      pendingSave.current = false;
      setSaving(false);
    }
  }, [completeDemo, level, pizzaDone, sushiDone]);

  useEffect(() => {
    if (!served || (level === 'pizza' ? pizzaDone : sushiDone)) return;
    const timer = setTimeout(() => { void saveCompletion(); }, 0);
    return () => clearTimeout(timer);
  }, [level, pizzaDone, saveCompletion, served, sushiDone]);

  function reset(value: string) {
    setSource(value);
    setRun(null);
    setCursor(0);
    setPlaying(false);
    setSaveError(false);
  }

  function changeLevel(next: KitchenLevel) {
    if (next === level || playing || saving || (next === 'sushi' && !pizzaDone)) return;
    analysis.reset();
    setLevel(next);
    reset(kitchenLevels[next].starter);
    setHint(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  function startRun() {
    if (playing || saving) return;
    const result = runKitchenPython(level, source);
    const caption = result.status === 'error' ? errorText[result.error] : result.status === 'recipe'
      ? result.expected ? `Bu adımda ${result.expected}() çalışmalı.` : 'Sipariş hazırdı. Sondaki komutu kaldır.'
      : 'Tarifte eksik kalan adımı tamamla.';
    analysis.record({ label: level === 'pizza' ? 'Pizza siparişi' : 'Sushi siparişi',
      correct: result.status === 'served', caption, attempt: reviewExcerpt(source, 'line' in result ? result.line : undefined),
      code: result.status === 'recipe' && result.expected ? result.expected + '()' : undefined });
    setCursor(0);
    setSaveError(false);
    setRun(result);
    setPlaying(result.steps.length > 0);
    if (result.steps.length && !wide) {
      Keyboard.dismiss();
      scroll.current?.scrollTo({ y: 0, animated: !reduced });
    }
  }

  let feedback = 'Kodu düzeltip çalıştır. Tezgâhtaki değişiklikleri izle.';
  if (step) feedback = step.line + '. satır. ' + commandText[step.command];
  else if (run?.status === 'error') feedback = run.line + '. satır. ' + errorText[run.error];
  else if (run?.status === 'recipe') feedback = run.line + '. satır. ' +
    (run.expected ? 'Bu adımda ' + run.expected + '() çalışmalı.' : 'Sipariş hazırdı. Sondaki komutu kaldır.');
  else if (run?.status === 'unfinished') feedback = 'Kod bitti ama sipariş hâlâ hazır değil. Tarifte eksik kalan adımı bul.';
  else if (served) feedback = level === 'pizza' ? 'Pizza hazır!' : 'Sushi hazır. İki siparişi de tamamladın!';

  const status = (
    <>
    <View style={[styles.feedback, failed && styles.feedbackError, served && styles.feedbackSuccess]}>
      <Feather name={failed ? 'alert-circle' : served ? 'check-circle' : 'info'} size={19}
        color={failed ? colors.coral : served ? colors.mint : colors.soft} />
      <Copy accessibilityRole={failed ? 'alert' : undefined} accessibilityLiveRegion="polite" style={styles.feedbackText}>{feedback}</Copy>
    </View>
    {!!run && !playing && <GameReviewLink answers={analysis.answers} />}
    </>
  );

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.container}>
          <View style={styles.nav}>
            <Action onPress={() => router.canGoBack() ? router.back() : router.replace('/oyunlar')} accessibilityLabel="Oyunlar" style={styles.back}>
              <Feather name="arrow-left" size={18} color={colors.soft} />
              <Copy style={styles.navText}>Oyunlar</Copy>
            </Action>
            <Copy style={styles.brand}>CodeBuddy</Copy>
          </View>
          <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>Kod Mutfağı</Copy>
          <View style={styles.levels}>
            {stages.map(({ key, number }) => {
              const locked = key === 'sushi' && !pizzaDone;
              const done = key === 'pizza' ? pizzaDone : sushiDone;
              return (
                <Action key={key} disabled={locked || playing || saving} onPress={() => changeLevel(key)}
                  accessibilityLabel={number + '. bölüm ' + kitchenLevels[key].title}
                  accessibilityState={{ selected: level === key }}
                  style={[styles.level, compact && styles.levelCompact, level === key && styles.activeLevel]}>
                  <View style={[styles.levelIndex, level === key && styles.activeIndex]}>
                    <Copy style={[styles.levelNumber, level === key && styles.activeNumber]}>{number}</Copy>
                  </View>
                  <Copy style={styles.levelTitle}>{kitchenLevels[key].title}</Copy>
                  {(!compact || locked) && (
                    <Feather name={locked ? 'lock' : done ? 'check' : 'chevron-right'} size={compact ? 13 : 16} color={colors.soft} />
                  )}
                </Action>
              );
            })}
          </View>
          <View style={[styles.workspace, wide && styles.workspaceWide]}>
            <View style={[styles.boardColumn, wide && styles.boardWide]}>
              <View style={styles.board}>
                <View style={styles.order}>
                  <Feather name="clipboard" size={20} color={colors.gold} />
                  <Copy accessibilityRole="header" style={styles.orderText}>{mission.order}</Copy>
                </View>
                <KitchenScene level={level} stage={displayed} command={step?.command} reduced={reduced} served={served} />
                <View style={styles.counterFooter}>
                  <View style={styles.progress} accessibilityLabel={displayed + ' / ' + mission.recipe.length + ' adım tamamlandı'}>
                    {mission.recipe.map((_, index) => (
                      <View key={index} style={[styles.tick, index < displayed && styles.tickDone]} />
                    ))}
                  </View>
                  <Copy style={styles.counterLabel}>{displayed}/{mission.recipe.length} adım</Copy>
                </View>
              </View>
              {(wide || playing || served) && status}
              {level === 'pizza' && served && pizzaDone && (
                <Action style={styles.next} onPress={() => changeLevel('sushi')}>
                  <Copy style={styles.buttonLabel}>Sushi tezgâhına geç</Copy>
                  <Feather name="arrow-right" size={19} color={colors.ink} />
                </Action>
              )}
              {saveError && (
                <Action onPress={() => { void saveCompletion(); }} disabled={saving} style={styles.feedback}>
                  <Copy style={styles.feedbackText}>İlerleme kaydedilemedi. Tekrar dene.</Copy>
                </Action>
              )}
            </View>

            <View style={[styles.editor, wide && styles.editorWide]}>
              <View style={styles.editorTop}>
                <View style={styles.fileRow}>
                  <Feather name="terminal" size={18} color={colors.mint} />
                  <Copy accessibilityRole="header" style={styles.file}>{mission.file}</Copy>
                  <Copy style={styles.language}>Python</Copy>
                </View>
                <Copy style={styles.task}>{mission.task}</Copy>
              </View>
              <View style={[styles.source, focused && styles.sourceFocused]}>
                <View aria-hidden style={styles.gutter}>
                  {lines.map((_, i) => (
                    <Copy key={i} style={[styles.line, activeLine === i + 1 && (failed ? styles.lineError : styles.lineActive)]}>{i + 1}</Copy>
                  ))}
                </View>
                <TextInput key={level} accessibilityLabel="Python kodu" autoCapitalize="none" autoCorrect={false}
                  spellCheck={false} multiline scrollEnabled={false} value={source} editable={!playing && !saving}
                  onChangeText={reset} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                  textAlignVertical="top" keyboardAppearance="dark" maxLength={1_600}
                  selectionColor={colors.mint} style={[styles.input, { minHeight: Math.max(7, lines.length) * 24 + 22 }]} />
              </View>
              <View style={styles.actions}>
                <Action accessibilityLabel="Kodu çalıştır" onPress={startRun} disabled={playing || saving} style={styles.run}>
                  <Feather name="play" size={18} color={colors.ink} />
                  <Copy style={styles.buttonLabel}>{playing ? 'Hazırlanıyor' : 'Çalıştır'}</Copy>
                </Action>
                <Action accessibilityLabel="Başlangıç koduna dön" onPress={() => reset(mission.starter)} disabled={playing || saving} style={styles.reset}>
                  <Feather name="rotate-ccw" size={19} color={colors.mint} />
                </Action>
              </View>
              {!wide && !playing && !served && <View style={styles.mobileFeedback}>{status}</View>}
              <View style={styles.helpRow}>
                <Action onPress={() => setHint(!hint)} accessibilityLabel={hint ? 'İpucunu gizle' : 'İpucu'} accessibilityState={{ expanded: hint }} style={styles.hint}>
                  <Feather name="help-circle" size={17} color={colors.mint} />
                  <Copy style={styles.navText}>{hint ? 'İpucunu gizle' : 'İpucu'}</Copy>
                </Action>
                {hint && <Copy style={styles.hintText}>{mission.hint}</Copy>}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const colors = {
  page: '#151E28', panel: '#202C38', code: '#101922', edge: '#44586A', white: '#F4F7FC',
  soft: '#C3D2E0', gold: '#FFC36B', mint: '#A8ECDD', ink: '#261B13', active: '#2D4350',
  coral: '#FFBCAC', error: '#482E37', success: '#274641', line: '#6F879B',
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page },
  scroll: { paddingHorizontal: 16, paddingBottom: 32 },
  container: { width: '100%', maxWidth: 1210, alignSelf: 'center' },
  nav: { minHeight: 56, borderBottomWidth: 1, borderColor: colors.edge, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navText: { color: colors.soft, fontFamily: fonts.extraBold, fontSize: 14 },
  brand: { color: colors.white, fontFamily: fonts.black, fontSize: 19, letterSpacing: -.45 },
  title: { color: colors.white, fontFamily: fonts.black, fontSize: 39, lineHeight: 44, letterSpacing: -1.2, marginTop: 19, marginBottom: 14 },
  titleWide: { fontSize: 58, lineHeight: 62, letterSpacing: -1.75, marginTop: 24, marginBottom: 18 },
  levels: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 9, borderRadius: 9, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.edge },
  levelCompact: { paddingHorizontal: 6, gap: 5 },
  activeLevel: { backgroundColor: colors.active, borderColor: colors.mint },
  levelIndex: { width: 21, height: 21, borderRadius: 5, backgroundColor: colors.page, alignItems: 'center', justifyContent: 'center' },
  activeIndex: { backgroundColor: colors.mint },
  levelNumber: { color: colors.soft, fontFamily: fonts.black, fontSize: 12, lineHeight: 17 },
  activeNumber: { color: colors.ink },
  levelTitle: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 13, lineHeight: 19, flexShrink: 1 },
  workspace: { gap: 14 },
  workspaceWide: { flexDirection: 'row', alignItems: 'flex-start' },
  boardColumn: { minWidth: 0, gap: 8 },
  boardWide: { flex: 1.38 },
  board: { borderRadius: 14, borderWidth: 1, borderColor: colors.edge, overflow: 'hidden', backgroundColor: colors.panel },
  order: { paddingHorizontal: 14, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 9 },
  orderText: { color: colors.white, fontFamily: fonts.black, fontSize: 17, flex: 1, paddingVertical: 6 },
  counterFooter: { minHeight: 38, paddingHorizontal: 13, flexDirection: 'row', gap: 10, alignItems: 'center' },
  progress: { flex: 1, flexDirection: 'row', gap: 4 },
  tick: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.edge },
  tickDone: { backgroundColor: colors.gold },
  counterLabel: { color: colors.soft, fontFamily: fonts.bold, fontSize: 12 },
  feedback: { gap: 9, minHeight: 48, backgroundColor: colors.panel, borderRadius: 9, borderWidth: 1,
    borderColor: colors.edge, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8 },
  feedbackError: { backgroundColor: colors.error, borderColor: colors.coral },
  feedbackSuccess: { backgroundColor: colors.success, borderColor: colors.mint },
  feedbackText: { color: colors.white, fontFamily: fonts.bold, fontSize: 14, lineHeight: 21, flex: 1 },
  mobileFeedback: { paddingHorizontal: 9, paddingBottom: 9 },
  next: { borderRadius: 9, backgroundColor: colors.mint, flexDirection: 'row', gap: 8, alignItems: 'center' },
  editor: { minWidth: 0, borderRadius: 14, borderWidth: 1, borderColor: colors.edge, backgroundColor: colors.panel },
  editorWide: { flex: 1 },
  editorTop: { padding: 12, gap: 6 },
  fileRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  file: { flex: 1, color: colors.white, fontFamily: mono, lineHeight: 22, fontSize: 15 },
  language: { color: colors.gold, fontFamily: fonts.extraBold, fontSize: 13, lineHeight: 20 },
  task: { color: colors.soft, fontSize: 14, lineHeight: 21 },
  source: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.edge, backgroundColor: colors.code },
  sourceFocused: { borderColor: colors.mint },
  gutter: { minWidth: 33, borderRightWidth: 1, borderColor: colors.edge, paddingTop: 10 },
  line: { textAlign: 'center', fontFamily: mono, color: colors.soft, fontSize: 12, lineHeight: 24 },
  lineError: { color: colors.coral, backgroundColor: colors.error },
  lineActive: { backgroundColor: colors.active, color: colors.mint },
  input: { flex: 1, minWidth: 0, color: colors.white, fontFamily: mono, lineHeight: 24, fontSize: 14, paddingHorizontal: 10,
    paddingVertical: 10, ...Platform.select({ web: { outlineWidth: 0 } }) },
  actions: { padding: 9, flexDirection: 'row', gap: 8 },
  run: { flex: 1, borderRadius: 9, backgroundColor: colors.gold, flexDirection: 'row', alignItems: 'center', gap: 8 },
  buttonLabel: { fontFamily: fonts.black, color: colors.ink, fontSize: 16, lineHeight: 23 },
  reset: { minWidth: 49, alignItems: 'center', borderRadius: 9, borderWidth: 1, borderColor: colors.edge },
  helpRow: { borderTopWidth: 1, borderColor: colors.edge, paddingHorizontal: 12 },
  hint: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 7 },
  hintText: { color: colors.soft, fontSize: 14, lineHeight: 21, paddingBottom: 12 },
});
