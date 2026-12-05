import { GameReviewLink, reviewExcerpt, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LessonIntroScreen, RememberLesson } from '../components/LessonIntro';
import { GreenhouseStage } from '../components/GreenhouseStage';
import { Action, Copy } from '../components/ui';
import { greenhouseLesson, greenhousePlants, greenhouseRounds, greenhouseStart, greenhouseStarter, moistureGoal, moistureMax, runGreenhousePython } from '../data/greenhouse';
import { fonts } from '../theme';


const color = {
  page: '#E9F6EF', paper: '#FBFFFC', ink: '#142F28', muted: '#3A5A4D', line: '#A9CCBC',
  fern: '#205E49', pale: '#DDF2E8', codeShell: '#1B3733', codeField: '#102723',
  codeLine: '#80A59B', codeText: '#F3FFF3', focus: '#C3EDCC', sun: '#FFE195', white: '#FFFFFF',
  error: '#822A24', errorBg: '#FFE4DB', amber: '#785116', water: '#187C9C',
};

export default function GreenhouseScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 990;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [lesson, setLesson] = useState<'intro' | 'game' | 'review'>('intro');
  const [roundIndex, setRoundIndex] = useState(0);
  const [source, setSource] = useState(greenhouseStarter);
  const [run, setRun] = useState<ReturnType<typeof runGreenhousePython>>();
  const [cursor, setCursor] = useState(0);
  const [best, setBest] = useState<Record<number, number>>({});
  const [hint, setHint] = useState(false);
  const [reduced, setReduced] = useState(false);

  const round = greenhouseRounds[roundIndex];
  const running = !!run && cursor < run.frames.length;
  const frame = run?.frames[cursor];
  const snapshot = frame ?? run?.frames.at(-1) ?? greenhouseStart(round);
  const outcome = running ? undefined : run;
  const analysis = useGameReview(!running && lesson === 'game');
  const weather = round.weather[snapshot.day - 1];
  const bestWater = best[roundIndex];

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!run || !frame) return;
    const timer = setTimeout(() => {
      if (cursor + 1 === run.frames.length && run.success) {
        const remaining = run.water;
        setBest((previous) => ({ ...previous, [roundIndex]: Math.max(previous[roundIndex] ?? 0, remaining) }));
      }
      setCursor((index) => index + 1);
    }, reduced ? 110 : frame.action === 'water' ? 530 : 920);
    return () => clearTimeout(timer);
  }, [cursor, frame, reduced, roundIndex, run]);

  function play() {
    const evaluation = runGreenhousePython(source, round);
    analysis.record({ label: 'Sulama planı', correct: evaluation.success,
      caption: evaluation.success ? undefined : evaluation.error,
      attempt: reviewExcerpt(source, evaluation.success ? undefined : evaluation.line) });
    setCursor(0);
    setRun(evaluation);
    if (!wide && evaluation.frames.length) {
      Keyboard.dismiss();
      scroll.current?.scrollTo({ y: 0, animated: !reduced });
    }
  }

  function chooseRound(index: number) {
    analysis.reset();
    setRoundIndex(index);
    setRun(undefined);
    setCursor(0);
  }

  if (lesson !== 'game') {
    const reviewing = lesson === 'review';
    const enter = () => setLesson('game');
    return <LessonIntroScreen lesson={greenhouseLesson}
      reviewing={reviewing} nextLabel={reviewing ? 'Oyuna dön' : 'Oyuna geç'} backLabel={reviewing ? 'Koda dön' : 'Oyunlar'}
      enter={enter} back={reviewing ? enter : () => router.replace('/oyunlar')} />;
  }

  const activePlant = running && frame?.action === 'water' && frame.target !== undefined
    ? greenhousePlants[frame.target].name : undefined;
  const sceneMessage = activePlant
    ? `${activePlant} sulanıyor.`
    : running
      ? `${snapshot.day}. gün bitti. Nemi yeterli bitkiler büyüdü.`
      : 'Her saksının nem seviyesi en az 2 olmalı.';
  const resultOnScene = !wide && !!outcome?.frames.length;
  const feedback = outcome && (
    <View style={styles.feedback}>
      {outcome.success ? (
        <View style={styles.success} accessibilityLiveRegion="polite">
          <Feather name="check-circle" size={19} color={color.fern} />
          <Copy style={styles.successText}>Üç günü de tamamladın. Depoda {outcome.water} doz su kaldı!</Copy>
        </View>
      ) : (
        <Copy accessibilityRole="alert" style={styles.error}>
          {outcome.line ? `${outcome.line}. satır. ` : ''}{outcome.error}
        </Copy>
      )}
      <GameReviewLink answers={analysis.answers} />
      <Action onPress={() => chooseRound((roundIndex + 1) % greenhouseRounds.length)}
        focusColor={color.focus} style={[styles.outline, styles.next]} accessibilityLabel="Sonraki sera turu">
        <Copy style={styles.outlineText}>Sonraki tur</Copy>
        <Feather name="arrow-right" color={color.focus} size={17} />
      </Action>
    </View>
  );

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.wrap}>
          <View style={styles.toolbar}>
            <Action accessibilityLabel="Oyunlar" style={styles.back} onPress={() => router.replace('/oyunlar')}>
              <Feather name="arrow-left" size={18} color={color.fern} />
              <Copy style={styles.backText}>Oyunlar</Copy>
            </Action>
            <RememberLesson onPress={() => setLesson('review')} ink={color.fern} disabled={running} />
          </View>
          <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide]}>Sera Nöbeti</Copy>
          <Copy style={styles.lead}>Üç gün boyunca seraya göz kulak ol. Sulama işini Python’a bırak.</Copy>
          <View accessibilityLabel="Sera turları" style={styles.rounds}>
            {greenhouseRounds.map((entry, index) => (
              <Action key={entry.name} accessibilityLabel={entry.name} accessibilityState={{ selected: roundIndex === index }} aria-pressed={roundIndex === index}
                onPress={() => chooseRound(index)} disabled={running} style={[styles.round, roundIndex === index && styles.roundActive]}>
                <Copy style={[styles.roundLabel, roundIndex === index && styles.roundLabelActive]}>{entry.name}</Copy>
              </Action>
            ))}
          </View>
          <View style={[styles.desk, wide && styles.deskWide]}>
            <View style={[styles.scene, wide && styles.sceneWide]}>
              <View style={styles.sceneHead}>
                <View style={styles.day}>
                  <Feather name={weather === 'Serin' ? 'cloud' : 'sun'} size={19} color={color.amber} />
                  <Copy style={styles.dayLabel}>{snapshot.day}. gün</Copy>
                  <Copy style={styles.weather}>{weather}</Copy>
                </View>
                <View style={styles.tank} accessibilityLabel={`Depoda ${snapshot.water} doz su var`}>
                  <Feather name="droplet" size={17} color={color.water} />
                  <Copy style={styles.water}>{snapshot.water} / {round.water} doz</Copy>
                </View>
              </View>
              <GreenhouseStage snapshot={snapshot} frame={running ? frame : undefined} step={cursor} weather={weather} reduced={reduced} />
              <Copy style={styles.sceneNote} accessibilityLiveRegion="polite">{sceneMessage}</Copy>
              <View style={styles.moisture}>
                {snapshot.plants.map((plant, i) => (
                  <View key={greenhousePlants[i].id} style={styles.moistureCell}>
                    <Copy style={styles.plantName}>{greenhousePlants[i].name}</Copy>
                    {plant.present ? (
                      <Copy style={[styles.moistureText, plant.moisture < moistureGoal && styles.dry]} testID={`sera-nem-${i}`}>
                        Nem {plant.moisture}/{moistureMax}
                      </Copy>
                    ) : <Copy style={styles.moistureText}>3. gün gelir</Copy>}
                  </View>
                ))}
              </View>
              {resultOnScene && <View style={styles.sceneFeedback}>{feedback}</View>}
            </View>

            <View style={[styles.console, wide && styles.consoleWide]}>
              <View style={styles.consoleHead}>
                <Copy accessibilityRole="header" style={styles.consoleTitle}>Sulama programı</Copy>
                <Feather name="code" size={22} color={color.focus} />
              </View>
              <Copy style={styles.brief}>{round.brief}</Copy>
              {Platform.OS === 'web' && (
                <style>{`#sera-python-editor:focus-visible { outline: 3px solid ${color.focus}; outline-offset: 2px; }`}</style>
              )}
              <TextInput nativeID="sera-python-editor" accessibilityLabel="Python kodu" style={styles.input}
                value={source} onChangeText={setSource} editable={!running}
                multiline autoCapitalize="none" autoCorrect={false} spellCheck={false} maxLength={1600} />
              <View style={styles.controls}>
                <Action accessibilityLabel="3 günü oynat" focusColor={color.focus} disabled={running} onPress={play} style={styles.play}>
                  <Feather name="play" size={18} color={color.ink} />
                  <Copy style={styles.playText}>{running ? 'Sera çalışıyor' : '3 günü oynat'}</Copy>
                </Action>
                <Action accessibilityLabel={hint ? 'İpucunu gizle' : 'İpucu'} accessibilityState={{ expanded: hint }}
                  focusColor={color.focus} style={styles.outline} onPress={() => setHint(!hint)}>
                  <Copy style={styles.outlineText}>{hint ? 'İpucunu gizle' : 'İpucu'}</Copy>
                </Action>
              </View>
              {hint && (
                <Copy style={styles.brief}>
                  <Copy style={styles.inlineCode}>nem(bitki)</Copy> toprağın nemini ölçer. Depoda su kalmasını ve nemin 2’nin altında olmasını birlikte denetlemek için{' '}
                  <Copy style={styles.inlineCode}>and</Copy> kullan.
                </Copy>
              )}
              {!resultOnScene && feedback}
              {bestWater !== undefined && !running &&
                <Copy style={styles.record}>En iyi denemende depoda {bestWater} doz kaldı.</Copy>}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.page },
  scroll: { paddingHorizontal: 16, paddingBottom: 38 },
  wrap: { width: '100%', maxWidth: 1300, alignSelf: 'center' },
  toolbar: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, paddingHorizontal: 5, marginBottom: 5 },
  backText: { color: color.fern, fontSize: 15, fontFamily: fonts.extraBold },
  title: { color: color.ink, fontFamily: fonts.black, fontSize: 39, lineHeight: 46, letterSpacing: -1.05 },
  titleWide: { fontSize: 56, lineHeight: 62, letterSpacing: -1.5 },
  lead: { color: color.muted, fontSize: 16, lineHeight: 22, marginTop: 4, marginBottom: 12 },
  rounds: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 13 },
  round: { backgroundColor: color.paper, borderColor: color.line, borderWidth: 1, paddingHorizontal: 10, borderRadius: 18, minHeight: 40 },
  roundActive: { backgroundColor: color.fern, borderColor: color.fern },
  roundLabel: { color: color.fern, fontFamily: fonts.extraBold, fontSize: 13, lineHeight: 17 },
  roundLabelActive: { color: color.white },
  desk: { gap: 15 },
  deskWide: { flexDirection: 'row', alignItems: 'flex-start' },
  scene: { minWidth: 0, borderRadius: 16, borderColor: color.line, borderWidth: 1, overflow: 'hidden', backgroundColor: color.paper },
  sceneWide: { flex: 1.65 },
  sceneHead: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, paddingHorizontal: 12, paddingVertical: 11 },
  day: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  dayLabel: { color: color.ink, fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
  weather: { color: color.muted, fontSize: 12, lineHeight: 18, fontFamily: fonts.bold },
  tank: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  water: { color: color.water, fontFamily: fonts.black, fontSize: 14, lineHeight: 22, fontVariant: ['tabular-nums'] },
  sceneNote: { color: color.fern, fontFamily: fonts.extraBold, fontSize: 13, lineHeight: 19, paddingHorizontal: 12, paddingVertical: 8 },
  moisture: { flexDirection: 'row', borderTopColor: color.line, borderTopWidth: 1, paddingHorizontal: 3 },
  moistureCell: { flex: 1, minWidth: 0, paddingHorizontal: 8, paddingVertical: 7 },
  plantName: { color: color.ink, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 18 },
  moistureText: { color: color.muted, fontFamily: fonts.bold, fontSize: 12, lineHeight: 17, fontVariant: ['tabular-nums'] },
  dry: { color: color.error },
  console: { minWidth: 0, backgroundColor: color.codeShell, borderRadius: 16, padding: 14, gap: 11 },
  consoleWide: { flex: 1, padding: 18 },
  consoleHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 7 },
  consoleTitle: { color: color.white, fontFamily: fonts.black, fontSize: 23, lineHeight: 29, flexShrink: 1 },
  brief: { color: color.focus, fontSize: 14, fontFamily: fonts.bold, lineHeight: 19 },
  input: { backgroundColor: color.codeField, color: color.codeText, borderColor: color.codeLine, borderWidth: 1, borderRadius: 9,
    minHeight: 165, padding: 9, fontSize: 13, lineHeight: 21, textAlignVertical: 'top',
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  play: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: color.sun, borderRadius: 9, paddingHorizontal: 8 },
  playText: { color: color.ink, fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
  outline: { alignItems: 'center', borderWidth: 1, borderColor: color.codeLine, borderRadius: 9, paddingHorizontal: 10 },
  outlineText: { color: color.white, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 19 },
  inlineCode: { color: color.white, fontFamily: 'monospace', fontSize: 13 },
  sceneFeedback: { backgroundColor: color.codeShell, padding: 12 },
  feedback: { gap: 9 },
  success: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 8, backgroundColor: color.pale, padding: 10 },
  successText: { color: color.fern, flex: 1, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 19 },
  error: { color: color.error, backgroundColor: color.errorBg, padding: 10, borderRadius: 8, fontFamily: fonts.bold, fontSize: 14, lineHeight: 19 },
  next: { flexDirection: 'row', gap: 7 },
  record: { color: color.focus, fontFamily: fonts.bold, fontSize: 13, lineHeight: 18 },
});
