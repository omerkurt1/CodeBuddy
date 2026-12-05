import type { RecordAnswer } from './GameReview';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ArcadeQuestion, Point } from '../data/arcade';
import { fonts } from '../theme';
import { Action, Copy } from './ui';

export const arcadeArt = {
  dartboard: require('../../assets/arcade/dartboard.webp'),
  hoop: require('../../assets/arcade/hoop.webp'),
  basketball: require('../../assets/arcade/basketball.webp'),
  gold: require('../../assets/arcade/gold.webp'),
  rock: require('../../assets/arcade/rock.webp'),
  chest: require('../../assets/arcade/chest.webp'),
};

export function ArcadeScreen({ title, instruction, accent, sound, scrollEnabled = true, children }: {
  title: string; instruction: string; accent: string; sound?: { on: boolean; toggle: () => void };
  scrollEnabled?: boolean; children: ReactNode;
}) {
  return <SafeAreaView style={s.page}>
    <StatusBar style="light" />
    <ScrollView scrollEnabled={scrollEnabled} contentContainerStyle={s.scroll}>
      <View style={s.shell}>
        <View style={s.top}>
          <Action accessibilityLabel="Oyunlar" onPress={() => router.canGoBack() ? router.back() : router.replace('/oyunlar')} style={s.back}>
            <Feather name="arrow-left" size={19} color="#e4efef" /><Copy style={s.text}>Oyunlar</Copy>
          </Action>
          {sound && <Action onPress={sound.toggle} accessibilityLabel={sound.on ? 'Sesi kapat' : 'Sesi aç'} style={s.back}>
            <Feather name={sound.on ? 'volume-2' : 'volume-x'} size={21} color={accent} />
          </Action>}
        </View>
        <Copy accessibilityRole="header" style={s.title}>{title}</Copy>
        <Copy style={s.instruction}>{instruction}</Copy>
        {children}
      </View>
    </ScrollView>
  </SafeAreaView>;
}

export function ArcadeButton({ label, onPress, accent, disabled, secondary }: {
  label: string; onPress: () => void; accent: string; disabled?: boolean; secondary?: boolean;
}) {
  return <Action disabled={disabled} onPress={onPress} focusColor={accent}
    style={[s.button, secondary ? s.secondary : { backgroundColor: accent }, disabled && s.disabled]}>
    <Copy style={[s.buttonText, secondary && { color: '#eef7f5' }]}>{label}</Copy>
  </Action>;
}

export function CodeBreak({ question, accent, finish, record }: {
  question: ArcadeQuestion; accent: string; finish: (correct: boolean) => void; record: RecordAnswer;
}) {
  const [answer, setAnswer] = useState<string>();
  const correct = answer === question.correct;
  return <View style={s.question} accessibilityViewIsModal>
    <Copy accessibilityRole="header" style={s.questionTitle}>{question.title}</Copy>
    <Copy style={s.text}>Python’da boşluğa hangisi gelir?</Copy>
    <Copy style={s.code}>{question.code}</Copy>
    {answer === undefined ? <View style={s.row}>
      {question.options.map((option) => <ArcadeButton key={option} label={option} onPress={() => {
        record({ label: question.title, correct: option === question.correct, caption: question.explanation,
          code: question.code.replace('___', question.correct), attempt: question.code.replace('___', option) });
        setAnswer(option);
      }} accent={accent} secondary />)}
      <ArcadeButton label="Pas geç" onPress={() => finish(false)} accent={accent} secondary />
    </View> : <>
      <Copy accessibilityLiveRegion="polite" style={s.text}>
        {correct ? 'Doğru! ' : 'Doğru cevap ' + question.correct + '. '}{question.explanation}
      </Copy>
      <ArcadeButton label="Devam et" accent={accent} onPress={() => finish(correct)} />
    </>}
  </View>;
}

export function Sprite({ source, at, size }: { source: number; at: Point; size: number }) {
  return <Image source={source} accessible={false} contentFit="contain"
    style={{ position: 'absolute', width: size, height: size, left: (at.x * 100) + '%', top: (at.y * 100) + '%',
      transform: [{ translateX: -size / 2 }, { translateY: -size / 2 }] }} />;
}

export function scoreLine(label: string, score: number | string, accent: string) {
  return <View style={s.stat}>
    <Copy style={s.statLabel}>{label}</Copy>
    <Copy style={[s.score, { color: accent }]}>{score}</Copy>
  </View>;
}

export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#101b26' },
  scroll: { paddingHorizontal: 14, paddingBottom: 28 },
  shell: { width: '100%', maxWidth: 820, alignSelf: 'center', gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#f5fbfa', fontFamily: fonts.black, fontSize: 34, lineHeight: 39, letterSpacing: -.8 },
  instruction: { color: '#c8d9df', fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
  text: { color: '#e7efef', fontFamily: fonts.bold, fontSize: 15, lineHeight: 21 },
  back: { minHeight: 48, paddingHorizontal: 5, flexDirection: 'row', gap: 8, alignItems: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  stage: { width: '100%', overflow: 'hidden', borderRadius: 14, position: 'relative', borderWidth: 1, borderColor: '#ffffff22' },
  bar: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  stat: { flex: 1, minWidth: 0, borderTopWidth: 1, borderTopColor: '#42525b', paddingVertical: 7, gap: 2 },
  statLabel: { color: '#c4d6dd', fontSize: 13, fontFamily: fonts.bold },
  score: { fontSize: 23, fontFamily: fonts.black, fontVariant: ['tabular-nums'] },
  button: { minHeight: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15 },
  secondary: { backgroundColor: '#263b4b', borderWidth: 1, borderColor: '#516572' },
  buttonText: { color: '#13232b', fontFamily: fonts.black, fontSize: 15 },
  disabled: { opacity: .45 },
  question: { backgroundColor: '#1c303e', borderRadius: 14, gap: 10, padding: 14 },
  questionTitle: { color: '#ffffff', fontFamily: fonts.black, fontSize: 22 },
  code: { backgroundColor: '#101d28', color: '#ddfbd8', padding: 11, borderRadius: 7, fontSize: 14,
    lineHeight: 21, fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }) },
});
