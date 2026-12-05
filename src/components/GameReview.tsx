import Feather from '@expo/vector-icons/Feather';
import { useLayoutEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts } from '../theme';
import { LessonIntroScreen, useGameForeground } from './LessonIntro';
import { Action, Copy } from './ui';

type AnswerInput = { label: string; correct: boolean; caption?: string; code?: string; attempt?: string };
export type GameAnswer = AnswerInput & { elapsedMs: number };
export type RecordAnswer = (answer: AnswerInput) => void;

export function useGameReview(enabled: boolean, task?: string | number) {
  const foreground = useGameForeground();
  const active = foreground && enabled;
  const [answers, setAnswers] = useState<GameAnswer[]>([]);
  const clock = useRef({ elapsed: 0, from: null as number | null, task });

  useLayoutEffect(() => {
    if (!active) return;
    const timer = clock.current;
    if (timer.task !== task) { timer.task = task; timer.elapsed = 0; }
    timer.from = performance.now();
    return () => {
      if (timer.from !== null) timer.elapsed += performance.now() - timer.from;
      timer.from = null;
    };
  }, [active, task]);

  function resetClock() {
    clock.current.elapsed = 0;
    if (clock.current.from !== null) clock.current.from = performance.now();
  }

  function record(answer: AnswerInput) {
    const { elapsed, from } = clock.current;
    const elapsedMs = elapsed + (from === null ? 0 : performance.now() - from);
    resetClock();
    setAnswers((previous) => [...previous, { ...answer, elapsedMs }]);
  }

  function reset() { resetClock(); setAnswers([]); }

  return { answers, record, reset };
}

export function reviewExcerpt(source: string, line = 1) {
  const lines = source.split('\n');
  const start = Math.max(0, line - 2);
  return lines.slice(start, start + 4).join('\n').slice(0, 280);
}

function duration(ms: number) {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1).replace('.', ',')} sn`;
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)} dk ${seconds % 60} sn`;
}

type Summary = { answers: readonly GameAnswer[]; detail?: string; recap?: string; retry?: () => void; retryLabel?: string };
const c = { night: '#101B29', panel: '#1B2B3A', text: '#F0FAF8', dim: '#B5CDCB', line: '#435D6A', mint: '#ABE6CD', red: '#FF9D8A' };

function ReviewButton({ label, press, primary }: { label: string; press: () => void; primary?: boolean }) {
  return <Action accessibilityLabel={label} onPress={press} focusColor={c.mint} style={[s.button, primary && s.primary]}>
    <Copy style={[s.buttonText, primary && s.primaryText]}>{label}</Copy>
  </Action>;
}

function SummaryContent({ answers, detail, retry, retryLabel, analyze, close }: Summary & {
  analyze: () => void; close?: () => void;
}) {
  const correct = answers.filter((item) => item.correct).length;
  const time = answers.reduce((total, item) => total + item.elapsedMs, 0);
  const metrics = [
    { label: 'Doğru', value: correct, color: c.mint },
    { label: 'Yanlış', value: answers.length - correct, color: c.red },
    { label: 'Cevap süresi', value: answers.length ? duration(time) : '—', color: c.text },
  ];
  return <View style={s.result}>
    <Copy accessibilityRole="header" style={s.title}>Oyun özeti</Copy>
    {detail && <Copy style={s.body}>{detail}</Copy>}
    <View style={s.metrics}>
      {metrics.map(({ label, value, color }) => <View style={s.metric} key={label} accessible accessibilityLabel={`${label} ${value}`}>
        <Copy style={s.metricLabel}>{label}</Copy>
        <Copy style={[s.metricValue, { color }]}>{value}</Copy>
      </View>)}
    </View>
    {answers.length > 0 ? <View style={s.answerList}>
      {answers.map((item, index) => <View style={s.answerRow} key={index} accessible
        accessibilityLabel={`${item.label}, ${item.correct ? 'doğru' : 'yanlış'}, ${duration(item.elapsedMs)}`}>
        <Feather name={item.correct ? 'check-circle' : 'x-circle'} size={16} color={item.correct ? c.mint : c.red} accessible={false} />
        <Copy style={s.answerName}>{item.label}</Copy>
        <Copy style={s.body}>{duration(item.elapsedMs)}</Copy>
      </View>)}
    </View> : <Copy style={s.body}>Bu turda değerlendirilen bir cevap yok.</Copy>}
    <View style={s.actions}>
      <ReviewButton label="Oyun analizi" press={analyze} primary />
      {retry && <ReviewButton label={retryLabel ?? 'Yeniden oyna'} press={retry} />}
      {close && <ReviewButton label="Kapat" press={close} />}
    </View>
  </View>;
}

function Analysis({ answers, recap, close }: { answers: readonly GameAnswer[]; recap?: string; close: () => void }) {
  const mistakes = answers.filter((item) => !item.correct);
  return <LessonIntroScreen reviewing nextLabel="Özete dön" backLabel="Analizi kapat" enter={close} back={close}
    lesson={{
      topic: 'Buddy ile oyun analizi',
      intro: mistakes.length ? 'Takıldığın adımlara sırayla bakalım.'
        : answers.length ? 'Bu turdaki bütün cevapların doğru. Eline sağlık!'
          : recap ?? 'Bu turda değerlendirebildiğim bir cevap yok. Bir sonraki turda görüşürüz!',
      examples: mistakes.map((item) => item.code ?? ''),
      captions: mistakes.map((item) => item.caption ?? item.label),
      attempts: mistakes.map((item) => item.attempt ?? ''),
    }} />;
}

export function GameReview(props: Summary) {
  const [analyzing, setAnalyzing] = useState(false);
  const close = () => setAnalyzing(false);
  return <>
    <SummaryContent {...props} analyze={() => setAnalyzing(true)} />
    {analyzing && <Modal visible onRequestClose={close}><Analysis answers={props.answers} close={close} /></Modal>}
  </>;
}

export function GameReviewLink({ answers, detail, recap, label = 'Oyun özeti' }: Pick<Summary, 'answers' | 'detail' | 'recap'> & { label?: string }) {
  const [screen, setScreen] = useState<'summary' | 'analysis'>();
  const close = () => setScreen(undefined);
  return <>
    <ReviewButton label={label} press={() => setScreen('summary')} primary />
    {screen && <Modal visible onRequestClose={screen === 'analysis' ? () => setScreen('summary') : close}>
      {screen === 'analysis' ? <Analysis answers={answers} recap={recap} close={() => setScreen('summary')} />
        : <SafeAreaView style={s.page}>
          <ScrollView contentContainerStyle={s.scroll}>
            <SummaryContent answers={answers} detail={detail} analyze={() => setScreen('analysis')} close={close} />
          </ScrollView>
        </SafeAreaView>}
    </Modal>}
  </>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.night },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 12 },
  result: { width: '100%', maxWidth: 680, alignSelf: 'center', padding: 16, gap: 10,
    backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, borderRadius: 15 },
  title: { color: c.text, fontFamily: fonts.black, fontSize: 34, lineHeight: 40, letterSpacing: -.65 },
  body: { color: c.dim, fontFamily: fonts.bold, fontSize: 14, lineHeight: 19 },
  metrics: { flexDirection: 'row', backgroundColor: c.night, paddingVertical: 12, borderRadius: 10, marginVertical: 5 },
  metric: { flex: 1, paddingHorizontal: 7, alignItems: 'center', gap: 2 },
  metricLabel: { color: c.dim, fontFamily: fonts.bold, fontSize: 12 },
  metricValue: { fontFamily: fonts.black, fontSize: 21, fontVariant: ['tabular-nums'], textAlign: 'center' },
  answerList: { borderTopWidth: 1, borderTopColor: c.line },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 37, paddingVertical: 7,
    borderBottomWidth: 1, borderBottomColor: c.line },
  answerName: { flex: 1, color: c.text, fontFamily: fonts.bold, fontSize: 13 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 6 },
  button: { backgroundColor: c.panel, borderWidth: 1, borderColor: c.line, paddingHorizontal: 12,
    minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center', borderRadius: 8 },
  primary: { backgroundColor: c.mint, borderColor: c.mint },
  buttonText: { color: c.text, fontFamily: fonts.black, fontSize: 15 },
  primaryText: { color: c.night },
});
