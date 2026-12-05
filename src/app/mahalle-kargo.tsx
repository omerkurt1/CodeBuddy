import { GameReviewLink, reviewExcerpt, useGameReview } from '../components/GameReview';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CargoStage, cargoDeliveryTime } from '../components/CargoStage';
import { Action, Copy } from '../components/ui';
import { cargoShift, cargoStarter, cargoStops, routeNames, runCargoPython } from '../data/cargo';
import { fonts } from '../theme';

const color = {
  background: '#EAF7F7', ink: '#12323B', muted: '#375E64', line: '#B5D4D7', link: '#155A54',
  navy: '#103541', editor: '#0B2630', editorLine: '#719AA3', white: '#FFFFFF', paper: '#F8FFFF',
  code: '#E1FCF5', small: '#AFD8D6', yellow: '#FFDB71', error: '#8A2823', errorBg: '#FFF0E9',
  success: '#165948', successBg: '#DFF5E6',
};

export default function CargoScreen() {
  const { width } = useWindowDimensions();
  const wide = width >= 950;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [shiftIndex, setShiftIndex] = useState(0);
  const [code, setCode] = useState(cargoStarter);
  const [run, setRun] = useState<ReturnType<typeof runCargoPython>>();
  const [step, setStep] = useState(0);
  const [hint, setHint] = useState(false);
  const [reduced, setReduced] = useState(false);
  const shift = cargoShift(shiftIndex);
  const active = run?.deliveries[step];
  const hasNext = !!run?.deliveries[step + 1];
  const done = run?.deliveries.slice(0, step).filter(({ blocked }) => !blocked).map(({ stop }) => stop) ?? [];
  const result = active ? undefined : run;
  const analysis = useGameReview(!active);
  const traveling = active && shift.parcels[step];
  const resultOnMap = !wide && !!result?.deliveries.length;

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(() => setStep((current) => current + 1), reduced ? 170 : cargoDeliveryTime(active, hasNext));
    return () => clearTimeout(timer);
  }, [active, hasNext, reduced]);

  function submit() {
    const evaluated = runCargoPython(code, shift);
    analysis.record({ label: 'Teslimat kodu', correct: !evaluated.error, caption: evaluated.error,
      attempt: reviewExcerpt(code, evaluated.line),
      code: evaluated.error?.includes('köprüden de geçebilir') ? 'int(agirlik) > kopru_siniri' : undefined });
    setStep(0);
    setRun(evaluated);
    if (!wide && evaluated.deliveries.length) {
      Keyboard.dismiss();
      scroll.current?.scrollTo({ y: 0, animated: !reduced });
    }
  }

  function nextShift() {
    analysis.reset();
    setStep(0);
    setRun(undefined);
    setShiftIndex(shiftIndex + 1);
  }

  const feedback = result && (
    <>
      {result.error && (
        <Copy accessibilityRole="alert" style={styles.error}>
          {result.line ? `${result.line}. satır. ` : ''}{result.error}
        </Copy>
      )}
      {result.message && <Copy accessibilityLiveRegion="polite" style={styles.success}>{result.message}</Copy>}
      <GameReviewLink answers={analysis.answers} />
      <Action accessibilityLabel="Yeni teslimat turu" focusColor={color.small} style={[styles.secondary, styles.next]} onPress={nextShift}>
        <Copy style={styles.secondaryLabel}>Yeni teslimat turu</Copy>
        <Feather name="arrow-right" size={18} color={color.small} />
      </Action>
    </>
  );

  return (
    <SafeAreaView style={styles.page}>
      <StatusBar style="dark" />
      <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View style={styles.container}>
          <Action accessibilityLabel="Oyunlar" style={styles.back} onPress={() => router.replace('/oyunlar')}>
            <Feather name="arrow-left" size={18} color={color.link} />
            <Copy style={styles.backText}>Oyunlar</Copy>
          </Action>
          <Copy accessibilityRole="header" style={[styles.title, wide && styles.wideTitle]}>Mahalle Kargo</Copy>
          <Copy style={styles.subtitle}>Kolileri yola çıkar. Köprünün taşıyabildiği kolileri kısa yoldan gönder.</Copy>
          <View style={[styles.desk, wide && styles.wideDesk]}>
            <View style={[styles.mapPanel, wide && styles.wideMap]}>
              <View style={styles.mapHeader}>
                <Copy accessibilityRole="header" style={styles.mapTitle}>Teslimat haritası</Copy>
                <Copy style={styles.counter}>{done.length} / {shift.parcels.length} teslim</Copy>
              </View>
              <CargoStage key={active ? step : 'still'} active={active} deliveries={run?.deliveries ?? []}
                done={done} reduced={reduced} finished={!!result} />
              <View style={styles.mapFoot}>
                <Feather name={active?.blocked ? 'alert-circle' : 'map-pin'} size={17} color={color.link} />
                <Copy style={styles.mapText} accessibilityLiveRegion="polite">
                  {traveling ? `${traveling.name} / ${routeNames[active.route]}` : `Kısa köprü en fazla ${shift.limit} kg taşır.`}
                </Copy>
              </View>
              <View style={styles.manifest}>
                {shift.parcels.map((parcel) => (
                  <View key={parcel.id} style={styles.row}>
                    <View style={[styles.rowNo, done.includes(parcel.id) && styles.rowDone]}>
                      {done.includes(parcel.id)
                        ? <Feather name="check" size={14} color={color.white} accessibilityLabel="Teslim edildi" />
                        : <Copy style={styles.rowNoText}>{cargoStops.findIndex(({ id }) => id === parcel.id) + 1}</Copy>}
                    </View>
                    <Copy style={styles.house}>{parcel.name}</Copy>
                    <Copy style={styles.weight}>{parcel.weight} kg</Copy>
                  </View>
                ))}
              </View>
              {resultOnMap && <View style={styles.mapResult}>{feedback}</View>}
            </View>

            <View style={[styles.console, wide && styles.wideConsole]}>
              <View style={styles.consoleHeader}>
                <View>
                  <Copy accessibilityRole="header" style={styles.consoleTitle}>Gönderi kodu</Copy>
                  <Copy style={styles.consoleSub}>Python</Copy>
                </View>
                <Feather name="code" size={21} color={color.small} />
              </View>
              {Platform.OS === 'web' && (
                <style>{`#cargo-python-editor:focus-visible { outline: 3px solid ${color.small}; outline-offset: 2px; }`}</style>
              )}
              <TextInput nativeID="cargo-python-editor" accessibilityLabel="Python kodu" value={code} onChangeText={setCode}
                editable={!active} multiline autoCapitalize="none" autoCorrect={false} spellCheck={false}
                maxLength={1600} selectionColor={color.link} style={styles.input} />
              <View style={styles.controls}>
                <Action accessibilityLabel="Kodu çalıştır" focusColor={color.small} style={styles.run} onPress={submit} disabled={!!active}>
                  <Feather name="play" size={18} color={color.ink} />
                  <Copy style={styles.runLabel}>{active ? 'Kurye yolda' : 'Kodu çalıştır'}</Copy>
                </Action>
                <Action accessibilityLabel={hint ? 'İpucunu gizle' : 'İpucu'} focusColor={color.small} accessibilityState={{ expanded: hint }}
                  style={styles.secondary} onPress={() => setHint(!hint)}>
                  <Copy style={styles.secondaryLabel}>{hint ? 'İpucunu gizle' : 'İpucu'}</Copy>
                </Action>
              </View>
              {hint && <Copy style={styles.hint}>Koli tam sınır kadar ağırsa köprüden geçebilir. <Copy style={styles.codeInline}>&gt;</Copy> yalnızca sınırı aşan ağırlıkları seçer.</Copy>}
              {!resultOnMap && feedback}
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.background },
  scroll: { paddingHorizontal: 16, paddingBottom: 38 },
  container: { width: '100%', maxWidth: 1340, alignSelf: 'center' },
  back: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center', gap: 6, paddingHorizontal: 6, marginBottom: 5 },
  backText: { color: color.link, fontFamily: fonts.extraBold, fontSize: 15 },
  title: { color: color.ink, fontFamily: fonts.black, fontSize: 40, lineHeight: 46, letterSpacing: -1.2 },
  wideTitle: { fontSize: 54, lineHeight: 61, letterSpacing: -1.6 },
  subtitle: { color: color.muted, fontSize: 16, lineHeight: 21, marginTop: 5, marginBottom: 19, maxWidth: 550 },
  desk: { gap: 15 },
  wideDesk: { flexDirection: 'row', alignItems: 'flex-start' },
  mapPanel: { minWidth: 0, backgroundColor: color.paper, borderColor: color.line, borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  wideMap: { flex: 1.58 },
  mapHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5, paddingHorizontal: 13, paddingVertical: 10 },
  mapTitle: { color: color.ink, fontFamily: fonts.black, fontSize: 17, lineHeight: 23, flexShrink: 1 },
  counter: { color: color.link, fontFamily: fonts.extraBold, fontVariant: ['tabular-nums'], fontSize: 13 },
  mapFoot: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 13, paddingVertical: 8, borderBottomWidth: 1, borderColor: color.line },
  mapText: { flex: 1, color: color.link, fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  mapResult: { backgroundColor: color.navy, padding: 12, gap: 9 },
  manifest: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4, paddingHorizontal: 8, paddingVertical: 7 },
  row: { minWidth: 145, flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 5 },
  rowNo: { width: 23, height: 23, borderRadius: 11.5, justifyContent: 'center', alignItems: 'center', backgroundColor: color.background, borderWidth: 1, borderColor: color.line },
  rowDone: { backgroundColor: color.success, borderColor: color.success },
  rowNoText: { color: color.ink, fontSize: 12, lineHeight: 17, fontFamily: fonts.black },
  house: { flex: 1, color: color.ink, fontFamily: fonts.extraBold, fontSize: 12 },
  weight: { color: color.muted, fontFamily: fonts.bold, fontVariant: ['tabular-nums'], fontSize: 12 },
  console: { minWidth: 0, backgroundColor: color.navy, borderRadius: 16, padding: 14, gap: 12 },
  wideConsole: { flex: 1, padding: 18 },
  consoleHeader: { justifyContent: 'space-between', alignItems: 'center', flexDirection: 'row' },
  consoleTitle: { fontFamily: fonts.black, fontSize: 23, color: color.white, lineHeight: 30 },
  consoleSub: { fontFamily: fonts.bold, color: color.small, fontSize: 13, lineHeight: 18 },
  input: { minHeight: 176, backgroundColor: color.editor, borderColor: color.editorLine, borderWidth: 1, borderRadius: 9,
    color: color.code, fontSize: 13, lineHeight: 23, padding: 10, textAlignVertical: 'top',
    fontFamily: Platform.select({ ios: 'Menlo', default: 'monospace' }) },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  run: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, backgroundColor: color.yellow, borderRadius: 9, paddingHorizontal: 9 },
  runLabel: { color: color.ink, fontSize: 15, lineHeight: 19, fontFamily: fonts.black },
  secondary: { borderWidth: 1, borderColor: color.editorLine, borderRadius: 9, alignItems: 'center', paddingHorizontal: 11 },
  secondaryLabel: { color: color.white, fontFamily: fonts.extraBold, fontSize: 14, lineHeight: 19 },
  next: { flexDirection: 'row', gap: 7 },
  hint: { color: color.small, fontSize: 14, lineHeight: 20 },
  codeInline: { color: color.white, fontFamily: 'monospace', fontSize: 14 },
  error: { color: color.error, backgroundColor: color.errorBg, fontSize: 14, lineHeight: 20, padding: 10, borderRadius: 8, fontFamily: fonts.bold },
  success: { color: color.success, backgroundColor: color.successBg, fontSize: 14, lineHeight: 20, padding: 10, borderRadius: 8, fontFamily: fonts.bold },
});
