import { GameReviewLink, reviewExcerpt, useGameReview } from '../../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FarmStage } from '../../components/FarmStage';
import { KitchenScene } from '../../components/KitchenScene';
import { RememberLesson, useLessonFlow, useReducedLessonMotion } from '../../components/LessonIntro';
import { Action, Copy } from '../../components/ui';
import { ingredientDrops } from '../../data/kitchenArt';
import { evaluateExercise, exercises, isExercise, lessons, type ExerciseId } from '../../data/lessons';
import { fonts } from '../../theme';

const colors = { page: '#112B29', ink: '#152F27', text: '#F2FFF5', muted: '#BED8CD', mint: '#D4F091',
  panel: '#1D3D35', border: '#43675D', editor: '#142820', error: '#FFD1B9', success: '#D8EF9E' };
const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });

export default function ExerciseRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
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
  const farm = lesson.world === 'farm';
  const pizza = lesson.world === 'pizza';
  const number = result?.status === 'ran' && typeof result.value === 'number' ? result.value : 0;
  const items = result?.status === 'ran' && Array.isArray(result.value) ? result.value : [];
  const success = !playing && won;
  const analysis = useGameReview(!playing && !flow.intro);
  const pizzaStage = items.includes('sucuk') && items.includes('peynir') ? 3 : items.includes('peynir') ? 2 : items.length ? 1 : 0;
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
      : result.needsFunction ? 'Dilim sayısını hesaplayan fonksiyonu çağır.'
        : 'Kod çalıştı ama bu denemenin sonucu farklı. Beklenen değere bak.';
  else if (result) {
    const kind = { syntax: 'Yazım hatası', runtime: 'Çalışma hatası', unsupported: 'Desteklenmeyen kod', limit: 'Deneme sınırı' }[result.status];
    feedback = `${kind} · ${result.line}. satır. ${result.message}`;
  }

  if (flow.intro) return flow.intro;
  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.shell}>
          <View style={styles.top}>
            <Action accessibilityLabel="Oyunlar" onPress={() => router.canGoBack() ? router.back() : router.replace('/oyunlar')} style={styles.inline}>
              <Feather name="arrow-left" size={18} color={colors.mint} /><Copy style={styles.nav}>Oyunlar</Copy>
            </Action>
            <RememberLesson onPress={flow.remember} disabled={playing} />
          </View>
          <Copy accessibilityRole="header" style={styles.title}>{lesson.title}</Copy>
          <View style={[styles.layout, wide && styles.wide]}>
            <View style={[styles.visual, wide && styles.visualWide]}>
              <View style={styles.scene}>
                {farm ? <FarmStage active={playing && number > 0 ? 'tavuklara_yem_ver' : undefined}
                  done={!playing && number > 0 ? ['tavuklara_yem_ver'] : []} reduced={reduced} feedCount={number} />
                  : <KitchenScene level={pizza ? 'pizza' : 'sushi'} stage={pizza ? pizzaStage : number > 0 ? 6 : 0}
                    portions={pizza ? undefined : Math.max(0, number)}
                    command={playing ? pizza ? pizzaStage === 3 ? 'sucuk_ekle' : 'peynir_ekle' : 'dilimle' : undefined}
                    reduced={reduced} served={false} />}
              </View>
              {result?.status === 'ran' && result.count > 0 && (
                <View style={styles.output} testID="lesson-output">
                  {pizza ? items.map((item, index) => {
                    const sprite = item === 'peynir' ? ingredientDrops.peynir_ekle : item === 'sucuk' ? ingredientDrops.sucuk_ekle : undefined;
                    return <View key={index} style={styles.token}>
                      {sprite && <Image source={sprite} style={styles.tokenImage} contentFit="contain" accessible={false} />}
                      <Copy style={styles.nav}>{String(item)}</Copy>
                    </View>;
                  }) : (
                    <>
                      <Copy style={styles.nav}>{number > 0 || typeof result.value === 'number'
                        ? `${number} ${farm ? 'yem' : 'dilim'}` : showValue(result.value)}</Copy>
                    </>
                  )}
                  {pizza && items.length === 0 && <Copy style={styles.nav}>{showValue(result.value)}</Copy>}
                </View>
              )}
              <View style={styles.cases}>
                {exercise.cases.map((sample, index) => (
                  <Action key={sample.label} onPress={() => setSelected(index)} disabled={playing}
                    accessibilityState={{ selected: index === selected }}
                    style={[styles.case, index === selected && styles.selected]}>
                    <Copy style={styles.nav}>{sample.label}</Copy>
                    {'ekstra' in sample.values && <Copy style={styles.detail}>{'ekstra = ' + JSON.stringify(sample.values.ekstra)}</Copy>}
                    <Copy style={styles.detail}>Hedef: {showValue(sample.expected)}</Copy>
                    {!!results && <Copy style={[styles.detail, { color: results[index].passed ? colors.success : colors.error }]}>
                      {results[index].passed ? 'Doğru' : 'Tekrar bak'}</Copy>}
                  </Action>
                ))}
              </View>
            </View>
            <View style={[styles.editor, wide && styles.editorWide]}>
              <View style={styles.editHead}>
                <View style={styles.inline}><Feather name="terminal" size={17} color={colors.mint} /><Copy style={styles.nav}>{exercise.file}</Copy></View>
                <Copy style={styles.detail}>{exercise.task}</Copy>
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
                  <Feather name="play" size={17} color={colors.ink} /><Copy style={styles.runText}>Kodu çalıştır</Copy>
                </Action>
                <Action accessibilityLabel="Başlangıç koduna dön" disabled={playing} onPress={() => { edit(exercise.starter); setHint(0); }}
                  style={styles.reset}><Feather name="rotate-ccw" size={20} color={colors.mint} /></Action>
              </View>
              <Copy accessibilityRole={result && !playing && !result.passed ? 'alert' : undefined} accessibilityLiveRegion="polite"
                style={[styles.feedback, success && styles.success]}>{feedback}</Copy>
              <Action disabled={hint === 2} onPress={() => setHint(hint + 1)} style={styles.hint}>
                <Feather name="help-circle" size={17} color={colors.mint} />
                <Copy style={styles.nav}>{hint === 0 ? 'İpucu' : 'Bir ipucu daha'}</Copy>
              </Action>
              {exercise.hints.slice(0, hint).map((tip) => <Copy key={tip} style={styles.tip}>{tip}</Copy>)}
              {!!results && !playing && <GameReviewLink answers={analysis.answers} />}
              {saveFailed && <Action onPress={() => { void flow.complete().then(() => setSaveFailed(false)).catch(() => setSaveFailed(true)); }}
                style={styles.hint}><Copy style={styles.nav}>İlerlemeyi yeniden kaydet</Copy></Action>}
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

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.page }, scroll: { paddingHorizontal: 16, paddingBottom: 28 },
  shell: { width: '100%', maxWidth: 1200, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderColor: colors.border },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  nav: { color: colors.text, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 20 },
  title: { color: colors.text, fontFamily: fonts.black, fontSize: 36, lineHeight: 43, letterSpacing: -.8, marginTop: 17, marginBottom: 12 },
  layout: { gap: 14 }, wide: { flexDirection: 'row', alignItems: 'flex-start' },
  visual: { minWidth: 0, gap: 7 }, visualWide: { flex: 1.45 },
  scene: { overflow: 'hidden', borderRadius: 14 }, output: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, padding: 8, backgroundColor: colors.panel, borderRadius: 8 },
  token: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 8 },
  tokenImage: { width: 28, height: 28 },
  cases: { flexDirection: 'row', gap: 7 }, case: { flex: 1, alignItems: 'flex-start', padding: 8, borderWidth: 1, borderColor: colors.border, borderRadius: 8 },
  selected: { backgroundColor: colors.panel, borderColor: colors.mint },
  editor: { minWidth: 0, backgroundColor: colors.panel, borderRadius: 14, overflow: 'hidden' }, editorWide: { flex: 1 },
  editHead: { padding: 12, gap: 6 }, detail: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  code: { flexDirection: 'row', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border, backgroundColor: colors.editor },
  codeFocus: { borderColor: colors.mint }, gutter: { width: 30, paddingTop: 10, borderRightWidth: 1, borderColor: colors.border },
  line: { color: colors.muted, fontFamily: mono, fontSize: 12, textAlign: 'center', lineHeight: 24 },
  marked: { color: colors.ink, backgroundColor: colors.mint },
  input: { flex: 1, minWidth: 0, color: colors.text, fontFamily: mono, fontSize: 14, lineHeight: 24, padding: 8, paddingVertical: 10,
    ...Platform.select({ web: { outlineWidth: 0 } }) },
  controls: { flexDirection: 'row', gap: 7, padding: 9 },
  run: { flex: 1, backgroundColor: colors.mint, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  runText: { fontFamily: fonts.black, color: colors.ink }, reset: { width: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 8 },
  feedback: { color: colors.text, fontSize: 14, lineHeight: 20, paddingHorizontal: 12, paddingVertical: 8 },
  success: { color: colors.ink, backgroundColor: colors.success },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 7, paddingHorizontal: 12 },
  tip: { color: colors.muted, fontSize: 14, lineHeight: 19, paddingHorizontal: 12, paddingBottom: 8 },
});
