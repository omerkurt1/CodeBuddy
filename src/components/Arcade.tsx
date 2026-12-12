import type { RecordAnswer } from './GameReview';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ArcadeQuestion, Point } from '../data/arcade';
import { fonts } from '../theme';
import { useAppTheme, useThemePalette } from '../ThemeProvider';
import { FrameIconButton, frameColors, GameTopBar, type FrameColors } from './GameFrame';
import { Action, Copy } from './ui';

export const arcadeArt = {
  dartboard: require('../../assets/arcade/dartboard.webp'),
  hoop: require('../../assets/arcade/hoop.webp'),
  basketball: require('../../assets/arcade/basketball.webp'),
  gold: require('../../assets/arcade/gold.webp'),
  rock: require('../../assets/arcade/rock.webp'),
  chest: require('../../assets/arcade/chest.webp'),
};

/** Oyun sayfalarındaki ortak yazı ve düzen stilleri; tema değişince yeniden kurulur. */
export function useArcadeStyles() {
  const palette = useThemePalette();
  return useMemo(() => makeStyles(frameColors(palette)), [palette]);
}

/**
 * Atari oyunlarının ortak çerçevesi. `accent` artık yalnızca oyunun kendi sahnesinde kullanılır;
 * çerçevedeki düğmeler ve yazılar temadan gelir.
 */
export function ArcadeScreen({ title, instruction, sound, scrollEnabled = true, children }: {
  title: string; instruction: string; accent?: string; sound?: { on: boolean; toggle: () => void };
  scrollEnabled?: boolean; children: ReactNode;
}) {
  const { mode } = useAppTheme();
  const s = useArcadeStyles();
  return <SafeAreaView edges={['bottom', 'left', 'right']} style={s.page}>
    <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
    <GameTopBar right={sound && <FrameIconButton icon={sound.on ? 'volume-2' : 'volume-x'}
      label={sound.on ? 'Sesi kapat' : 'Sesi aç'} onPress={sound.toggle} />} />
    <ScrollView scrollEnabled={scrollEnabled} contentContainerStyle={s.scroll}>
      <View style={s.shell}>
        <View style={s.eyebrow}><Copy style={s.eyebrowText}>Atari oyunu</Copy></View>
        <Copy accessibilityRole="header" style={s.title}>{title}</Copy>
        <Copy style={s.instruction}>{instruction}</Copy>
        {children}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

/** Ana düğme yeşil, ikincil düğme beyaz kart; sarı düğme yalnızca anasayfa afişinde. */
export function ArcadeButton({ label, onPress, disabled, secondary }: {
  label: string; onPress: () => void; accent?: string; disabled?: boolean; secondary?: boolean;
}) {
  const s = useArcadeStyles();
  return <Action disabled={disabled} onPress={onPress}
    style={[s.button, secondary ? s.secondary : s.primary, disabled && s.disabled]}>
    <Copy style={[s.buttonText, secondary && s.secondaryText]}>{label}</Copy>
  </Action>;
}

export function CodeBreak({ question, finish, record }: {
  question: ArcadeQuestion; accent?: string; finish: (correct: boolean) => void; record: RecordAnswer;
}) {
  const s = useArcadeStyles();
  const [answer, setAnswer] = useState<string>();
  const correct = answer === question.correct;
  return <View style={s.question} accessibilityViewIsModal>
    <View style={s.questionChip}><Copy style={s.questionChipText}>Kod molası</Copy></View>
    <Copy accessibilityRole="header" style={s.questionTitle}>{question.title}</Copy>
    <Copy style={s.text}>Python’da boşluğa hangisi gelir?</Copy>
    <Copy style={s.code}>{question.code}</Copy>
    {answer === undefined ? <View style={s.row}>
      {question.options.map((option) => <ArcadeButton key={option} label={option} onPress={() => {
        record({ label: question.title, correct: option === question.correct, caption: question.explanation,
          code: question.code.replace('___', question.correct), attempt: question.code.replace('___', option) });
        setAnswer(option);
      }} secondary />)}
      <ArcadeButton label="Pas geç" onPress={() => finish(false)} secondary />
    </View> : <>
      <Copy accessibilityLiveRegion="polite" style={[s.feedback, correct ? s.feedbackGood : s.feedbackBad]}>
        {correct ? 'Doğru! ' : 'Doğru cevap ' + question.correct + '. '}{question.explanation}
      </Copy>
      <ArcadeButton label="Devam et" onPress={() => finish(correct)} />
    </>}
  </View>;
}

export function Sprite({ source, at, size }: { source: number; at: Point; size: number }) {
  return <Image source={source} accessible={false} contentFit="contain"
    style={{ position: 'absolute', width: size, height: size, left: (at.x * 100) + '%', top: (at.y * 100) + '%',
      transform: [{ translateX: -size / 2 }, { translateY: -size / 2 }] }} />;
}

function ScoreLine({ label, score, color }: { label: string; score: number | string; color?: string }) {
  const s = useArcadeStyles();
  return <View style={s.stat}>
    <View style={s.statHead}>
      {color && <View style={[s.statDot, { backgroundColor: color }]} />}
      <Copy style={s.statLabel}>{label}</Copy>
    </View>
    <Copy style={s.score}>{score}</Copy>
  </View>;
}

/** Skor kutusu. `marker` verilirse (ör. oyuncu rengi) etiketin yanında küçük bir nokta olarak görünür. */
export function scoreLine(label: string, score: number | string, marker?: string) {
  return <ScoreLine label={label} score={score} color={marker} />;
}

const mono = Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' });

function makeStyles(c: FrameColors) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: c.page },
    scroll: { paddingHorizontal: 16, paddingTop: 20, paddingBottom: 32 },
    shell: { width: '100%', maxWidth: 820, alignSelf: 'center', gap: 12 },
    eyebrow: { alignSelf: 'flex-start', backgroundColor: c.detail, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4 },
    eyebrowText: { color: c.onDetail, fontFamily: fonts.black, fontSize: 12, letterSpacing: .4, textTransform: 'uppercase' },
    title: { color: c.ink, fontFamily: fonts.black, fontSize: 34, lineHeight: 39, letterSpacing: -.8 },
    instruction: { color: c.muted, fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
    text: { color: c.ink, fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
    stage: { width: '100%', overflow: 'hidden', borderRadius: 18, position: 'relative', borderWidth: 1, borderColor: c.line,
      borderBottomWidth: 5, borderBottomColor: c.depth },
    bar: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    stat: { flex: 1, minWidth: 0, backgroundColor: c.panel, borderRadius: 14, borderWidth: 1, borderColor: c.line,
      borderBottomWidth: 4, borderBottomColor: c.depth, paddingVertical: 8, paddingHorizontal: 12, gap: 2 },
    statHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    statDot: { width: 10, height: 10, borderRadius: 5 },
    statLabel: { color: c.muted, fontSize: 13, fontFamily: fonts.bold },
    score: { color: c.accentInk, fontSize: 23, fontFamily: fonts.black, fontVariant: ['tabular-nums'] },
    button: { minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18,
      borderBottomWidth: 4 },
    primary: { backgroundColor: c.accent, borderBottomColor: c.accentDepth },
    secondary: { backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, borderBottomColor: c.depth },
    buttonText: { color: c.onAccent, fontFamily: fonts.black, fontSize: 15 },
    secondaryText: { color: c.ink },
    disabled: { opacity: .45 },
    question: { backgroundColor: c.panel, borderRadius: 18, borderWidth: 1, borderColor: c.line, borderBottomWidth: 5,
      borderBottomColor: c.depth, gap: 10, padding: 16 },
    questionChip: { alignSelf: 'flex-start', backgroundColor: c.detail, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
    questionChipText: { color: c.onDetail, fontFamily: fonts.black, fontSize: 12 },
    questionTitle: { color: c.ink, fontFamily: fonts.black, fontSize: 22 },
    code: { backgroundColor: c.code.bg, color: c.code.ink, padding: 12, borderRadius: 10, fontSize: 14,
      lineHeight: 21, fontFamily: mono },
    feedback: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 21, borderRadius: 12, padding: 12 },
    feedbackGood: { backgroundColor: c.selected, color: c.accentInk },
    feedbackBad: { backgroundColor: c.badSoft, color: c.bad },
  });
}
