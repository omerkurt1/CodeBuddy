import Feather from '@expo/vector-icons/Feather';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts } from '../theme';
import { useSession } from '../SessionProvider';
import { useGameForeground, useReducedLessonMotion } from './LessonIntro';
import { Copy } from './ui';
import { MenuButton } from './MenuButton';
import { BuddySprite } from './BuddySprite';

type AnswerInput = { label: string; correct: boolean; caption?: string; code?: string; attempt?: string; skipPoints?: boolean };
export type GameAnswer = AnswerInput & { elapsedMs: number };
export type RecordAnswer = (answer: AnswerInput) => void;

export function useGameReview(enabled: boolean, task?: string | number) {
  const { addPoints } = useSession();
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
    if (answer.correct && !answer.skipPoints) {
      void addPoints('codebuddy-soru', 25, answer.label);
    }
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

export type CodeLogEntry = { code: string; comment?: string };
type Summary = {
  answers: readonly GameAnswer[];
  codeLog?: readonly CodeLogEntry[];
  detail?: string;
  recap?: string;
  retry?: () => void;
  retryLabel?: string;
};
const c = {
  cover: '#27534A', binding: '#153932', paper: '#F6F8FF', edge: '#CBD6ED',
  ink: '#192A42', muted: '#485D76', green: '#265F4A', red: '#9B354D',
};

function PageHeading({ title }: { title: string }) {
  return <View style={s.heading}>
    <Copy accessibilityRole="header" accessibilityLiveRegion="polite" style={s.title}>{title}</Copy>
    <View style={s.buddy}><BuddySprite size={53} label="Kapibara Buddy" /></View>
  </View>;
}

function recentUniqueCodeLog(codeLog?: readonly CodeLogEntry[]) {
  if (!codeLog?.length) return [];
  const deduped: CodeLogEntry[] = [];
  for (const entry of codeLog) {
    if (deduped[deduped.length - 1]?.code !== entry.code) {
      deduped.push(entry);
    }
  }
  return deduped.slice(-4);
}

function SummaryPage({ answers, codeLog, detail, showNotes, dismiss, retry, retryLabel }: Summary & {
  showNotes: () => void; dismiss?: () => void;
}) {
  const correct = answers.filter((item) => item.correct).length;
  const wrong = answers.length - correct;
  const time = answers.reduce((total, item) => total + item.elapsedMs, 0);
  const metrics = [
    { label: 'Doğru', value: correct, color: c.green },
    { label: 'Yanlış', value: wrong, color: c.red },
    { label: 'Cevap süresi', value: answers.length ? duration(time) : '—', color: c.ink },
  ];
  const turnCode = recentUniqueCodeLog(codeLog);
  return <>
    <PageHeading title="Oyun özeti" />
    {detail && <Copy style={s.body}>{detail}</Copy>}
    <View style={s.metrics}>
      {metrics.map(({ label, value, color }) => <View key={label} style={s.metric} accessible accessibilityLabel={`${label} ${value}`}>
        <Copy style={s.metricLabel}>{label}</Copy>
        <Copy style={[s.metricValue, { color }]}>{value}</Copy>
      </View>)}
    </View>
    {answers.length ? <View style={s.answerList}>
      {answers.map((item, index) => <View style={s.answerRow} key={index} accessible
        accessibilityLabel={`${item.label}, ${item.correct ? 'doğru' : 'yanlış'}, ${duration(item.elapsedMs)}`}>
        <Feather name={item.correct ? 'check-circle' : 'x-circle'} size={16} color={item.correct ? c.green : c.red} accessible={false} />
        <Copy style={s.answerName}>{item.label}</Copy>
        <Copy style={s.body}>{duration(item.elapsedMs)}</Copy>
      </View>)}
    </View> : <Copy style={s.body}>Bu turda cevaplanan soru yok.</Copy>}
    {turnCode.length > 0 && (
      <View style={s.codeLogBox} testID="review-turn-code">
        <Copy style={s.codeLogHeading}>Bu turda çalışan Python kodları</Copy>
        {turnCode.map((entry, idx) => (
          <View key={`${idx}-${entry.code}`} style={s.codeLogItem}>
            <Copy style={s.codeLogLine}>{entry.code}</Copy>
            {entry.comment ? <Copy style={s.codeLogComment}>{`# ${entry.comment}`}</Copy> : null}
          </View>
        ))}
      </View>
    )}
    <View style={s.actions}>
      <MenuButton label={wrong ? 'Hataları gör' : 'Buddy’nin notu'} icon="book-open" onPress={showNotes} primary />
      {retry && <MenuButton label={retryLabel ?? 'Yeniden oyna'} icon="rotate-ccw" onPress={retry} />}
      {dismiss && <MenuButton label="Kapat" icon="x" onPress={dismiss} />}
    </View>
  </>;
}

function ErrorPage({ answer, index, total, emptyNote, back, next, previous, dismiss }: {
  answer?: GameAnswer; index: number; total: number; emptyNote: string;
  back: () => void; next: () => void; previous: () => void; dismiss?: () => void;
}) {
  return <>
    <PageHeading title={answer ? 'Buddy ile hatalara bak' : 'Buddy’nin notu'} />
    {answer ? <>
      <Copy style={s.pageCount}>Hata {index + 1} / {total}</Copy>
      <Copy accessibilityRole="header" style={s.question}>{answer.label}</Copy>
      {answer.attempt && <View style={[s.codeBlock, s.attemptBlock]}>
        <Copy style={[s.codeLabel, { color: c.red }]}>Senin cevabın</Copy>
        <Copy style={s.code}>{answer.attempt}</Copy>
      </View>}
      {answer.code && <View style={s.codeBlock}>
        <Copy style={[s.codeLabel, { color: c.green }]}>Doğru cevap</Copy>
        <Copy style={s.code}>{answer.code}</Copy>
      </View>}
      {answer.caption && <Copy style={s.body}>{answer.caption}</Copy>}
    </> : <Copy style={s.body}>{emptyNote}</Copy>}
    <View style={s.actions}>
      {index + 1 < total && <MenuButton label="Sonraki hata" icon="arrow-up" onPress={next} primary />}
      <MenuButton label="Özete dön" icon="arrow-left" onPress={back} />
      {index > 0 && <MenuButton label="Önceki hata" icon="arrow-down" onPress={previous} />}
      {dismiss && <MenuButton label="Kapat" icon="x" onPress={dismiss} />}
    </View>
  </>;
}

type Flip = { kind: 'page'; leaf: number; underneath: number } | { kind: 'cover' };

// Page -1 is the summary. Other pages index into the answers Buddy can explain.
function ReviewNotebook({ dismiss, ...summary }: Summary & { dismiss?: () => void }) {
  const reduced = useReducedLessonMotion();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(-1);
  const [flip, setFlip] = useState<Flip>();
  const [angle] = useState(() => new Animated.Value(0));
  const moving = useRef(false);
  const mistakes = summary.answers.filter((item) => !item.correct);
  const emptyNote = summary.answers.length ? 'Bu turdaki bütün cevapların doğru. Eline sağlık!'
    : summary.recap ?? 'Bu turda birlikte inceleyebileceğimiz bir cevap yok. Sonraki turda görüşürüz!';

  useEffect(() => () => angle.stopAnimation(), [angle]);

  function animate(nextFlip: Flip, from: number, to: number, done: () => void) {
    if (moving.current) return;
    if (reduced) {
      done();
      return;
    }
    moving.current = true;
    angle.setValue(from);
    setFlip(nextFlip);
    Animated.timing(angle, {
      toValue: to, duration: nextFlip.kind === 'cover' ? 490 : 540,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: Platform.OS !== 'web',
    }).start(({ finished }) => {
      moving.current = false;
      if (!finished) return;
      setFlip(undefined);
      done();
    });
  }

  function turn(next: number) {
    if (moving.current || next === page) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    const forward = next > page;
    animate({ kind: 'page', leaf: forward ? page : next, underneath: forward ? next : page },
      forward ? 0 : 168, forward ? 168 : 0, () => setPage(next));
  }

  function close(action: () => void) {
    animate({ kind: 'cover' }, 168, 0, () => {
      if (!dismiss) setPage(-1);
      action();
    });
  }

  const exit = dismiss ? () => close(dismiss) : undefined;
  const retry = summary.retry;
  const renderPage = (index: number) => index === -1 ?
    <SummaryPage {...summary} showNotes={() => turn(0)} dismiss={exit} retry={retry && (() => close(retry))} /> :
    <ErrorPage answer={mistakes[index]} index={index} total={mistakes.length} emptyNote={emptyNote}
      back={() => turn(-1)} next={() => turn(index + 1)} previous={() => turn(index - 1)} dismiss={exit} />;

  const isTurning = flip?.kind === 'page';
  const closing = flip?.kind === 'cover';
  const faceOpacity = angle.interpolate({ inputRange: [0, 89, 91, 168], outputRange: [1, 1, 0, 0] });
  const backOpacity = angle.interpolate({ inputRange: [0, 89, 91, 168], outputRange: [0, 0, 1, 1] });
  const shading = angle.interpolate({ inputRange: [0, 77, 168], outputRange: [0, .28, .06] });
  const notebook = <View style={s.notebook} testID="review-notebook">
    <View pointerEvents="none" style={s.binding} aria-hidden>
      {[0, 1, 2, 3].map((i) => <View key={i} style={s.eyelet}><View style={s.ring} /></View>)}
    </View>
    <View style={s.pageWindow}>
      <View testID="review-paper" style={s.paper} pointerEvents={flip ? 'none' : 'auto'}
        aria-hidden={!!flip} importantForAccessibility={flip ? 'no-hide-descendants' : 'auto'}>
        {renderPage(isTurning ? flip.underneath : page)}
      </View>
      {!!flip && <Animated.View testID={closing ? 'review-cover' : 'review-turning-sheet'}
        pointerEvents="none" aria-hidden importantForAccessibility="no-hide-descendants"
        style={[s.leaf, closing && s.coverLeaf, {
          transform: [{ perspective: 880 },
            { rotateX: angle.interpolate({ inputRange: [0, 168], outputRange: ['0deg', '168deg'] }) }],
        }]}>
        <Animated.View style={[isTurning ? s.turningFront : [s.face, s.closedCover], { opacity: faceOpacity }]}>
          {isTurning ? <View style={s.paper}>{renderPage(flip.leaf)}</View> : <>
            <Feather name="book" color="#F7DA98" size={30} />
            <Copy style={s.coverTitle}>Buddy’nin oyun defteri</Copy>
          </>}
        </Animated.View>
        <Animated.View testID="review-leaf-back" style={[s.face, s.reverse, closing && s.insideCover, { opacity: backOpacity }]}>
          {!closing && [0, 1, 2, 3, 4, 5].map((line) => <View key={line} style={s.rule} />)}
        </Animated.View>
        <Animated.View style={[s.face, s.shading, { opacity: shading }]} />
      </Animated.View>}
    </View>
  </View>;

  if (!dismiss) return notebook;
  return <Modal visible onRequestClose={page === -1 ? exit : () => turn(-1)}>
    <SafeAreaView style={s.page}>
      <ScrollView ref={scroll} contentContainerStyle={s.scroll}>{notebook}</ScrollView>
    </SafeAreaView>
  </Modal>;
}

export function GameReview(props: Summary) {
  return <ReviewNotebook {...props} />;
}

export function GameReviewLink({ answers, codeLog, detail, recap, label = 'Oyun özeti', primary = true }:
  Pick<Summary, 'answers' | 'codeLog' | 'detail' | 'recap'> & { label?: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  return <>
    <MenuButton label={label} icon="book" onPress={() => setOpen(true)} primary={primary} style={s.summaryLink} />
    {open && <ReviewNotebook answers={answers} codeLog={codeLog} detail={detail} recap={recap} dismiss={() => setOpen(false)} />}
  </>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#213A35' },
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 16 },
  notebook: {
    width: '100%', maxWidth: 576, alignSelf: 'center', padding: 5, borderRadius: 21, borderBottomWidth: 6,
    borderColor: c.binding, backgroundColor: c.cover,
  },
  binding: {
    flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 23,
    paddingTop: 7, marginBottom: -7, zIndex: 3,
  },
  eyelet: {
    width: 29, height: 26, borderRadius: 14, backgroundColor: c.binding, alignItems: 'center',
    justifyContent: 'center', borderWidth: 1, borderColor: '#72958B',
  },
  ring: { width: 15, height: 29, marginTop: -11, borderRadius: 8,
    borderWidth: 4, borderTopColor: '#F7D996', borderBottomColor: '#916731', borderColor: '#D3A956' },
  pageWindow: { borderRadius: 13, borderBottomWidth: 4, borderColor: c.edge, backgroundColor: '#E8EDF9' },
  paper: { borderRadius: 13, backgroundColor: c.paper, padding: 14, paddingTop: 21, gap: 10 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flexShrink: 1, color: c.ink, fontFamily: fonts.black, fontSize: 30, lineHeight: 35, letterSpacing: -.65 },
  buddy: { width: 54, height: 54, borderRadius: 27, overflow: 'hidden', backgroundColor: '#E2EBE6' },
  body: { color: c.muted, fontFamily: fonts.bold, fontSize: 14, lineHeight: 21 },
  metrics: { flexDirection: 'row', backgroundColor: '#E7EDF9', paddingVertical: 11, borderRadius: 10 },
  metric: { flex: 1, paddingHorizontal: 5, alignItems: 'center', gap: 2 },
  metricLabel: { color: c.muted, fontFamily: fonts.bold, fontSize: 12, textAlign: 'center' },
  metricValue: { fontFamily: fonts.black, fontSize: 20, fontVariant: ['tabular-nums'], textAlign: 'center' },
  answerList: { borderTopWidth: 1, borderTopColor: c.edge },
  answerRow: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, paddingVertical: 7,
    borderBottomWidth: 1, borderBottomColor: c.edge },
  answerName: { flex: 1, color: c.ink, fontFamily: fonts.bold, fontSize: 13 },
  pageCount: { color: c.muted, fontFamily: fonts.extraBold, fontSize: 13, fontVariant: ['tabular-nums'] },
  question: { color: c.ink, fontFamily: fonts.black, fontSize: 18, lineHeight: 24 },
  codeBlock: { backgroundColor: '#E2F0E9', borderRadius: 8, padding: 9, gap: 4 },
  attemptBlock: { backgroundColor: '#F7E4EB' },
  codeLabel: { fontFamily: fonts.extraBold, fontSize: 13 },
  code: { color: c.ink, fontSize: 14, lineHeight: 20,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }) },
  codeLogBox: { backgroundColor: '#192A42', borderRadius: 10, padding: 11, gap: 6 },
  codeLogHeading: { color: '#FFD052', fontFamily: fonts.extraBold, fontSize: 12.5 },
  codeLogItem: { gap: 1, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.08)', paddingTop: 5 },
  codeLogLine: {
    color: '#F4F9FC',
    fontSize: 12.5,
    lineHeight: 17,
    fontFamily: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'Consolas, monospace' }),
  },
  codeLogComment: { color: '#9CC4D8', fontFamily: fonts.bold, fontSize: 11.5 },
  actions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 6 },
  summaryLink: { alignSelf: 'flex-start' },
  leaf: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, transformOrigin: '50% 0%' },
  coverLeaf: { bottom: 0 },
  turningFront: { borderRadius: 13, overflow: 'hidden' },
  face: { ...StyleSheet.absoluteFill, borderRadius: 13, overflow: 'hidden' },
  reverse: { backgroundColor: '#E2E9F6', borderColor: '#A9B8D1', borderWidth: 1, borderBottomWidth: 3,
    paddingHorizontal: 22, paddingVertical: 28, justifyContent: 'space-evenly' },
  rule: { height: 1, backgroundColor: '#BBC9E0' },
  shading: { backgroundColor: '#17273E' },
  insideCover: { backgroundColor: '#44756A', borderColor: '#203E37', borderWidth: 5 },
  closedCover: { backgroundColor: c.cover, borderWidth: 3, borderColor: '#689185', borderBottomColor: c.binding,
    borderBottomWidth: 8, alignItems: 'center', justifyContent: 'center', gap: 8 },
  coverTitle: { color: '#FFF2D1', fontFamily: fonts.black, fontSize: 23, textAlign: 'center', paddingHorizontal: 10 },
});
