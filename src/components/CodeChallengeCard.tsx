import Feather from '@expo/vector-icons/Feather';
import { useMemo, useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { explainPythonLine } from '../data/pythonExplain';
import {
  evaluateCodingQuestion,
  levelMeta,
  type CodingQuestion,
  type FailedTestCase,
} from '../data/questionBank';
import type { ConceptAttemptResult } from '../data/storage';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useThemePalette, type AppPalette } from '../ThemeProvider';
import { codeColors } from './GameFrame';
import type { RecordAnswer } from './GameReview';
import { HighlightedPython } from './LiveCodeStrip';
import { Action, Copy } from './ui';

export type ChallengeMode = 'warmup' | 'boost' | 'rescue';

const QUICK_TOKENS: readonly { label: string; insert: string; a11y: string }[] = [
  { label: '4 Boşluk', insert: '    ', a11y: '4 boşluk girinti ekle' },
  { label: ':', insert: ':', a11y: 'İki nokta ekle' },
  { label: '==', insert: '==', a11y: 'Eşitlik operatörü ekle' },
  { label: '>=', insert: '>=', a11y: 'Büyük veya eşit operatörü ekle' },
  { label: '!=', insert: '!=', a11y: 'Eşit değil operatörü ekle' },
  { label: '"', insert: '"', a11y: 'Tırnak işareti ekle' },
  { label: '()', insert: '()', a11y: 'Parantez ekle' },
];

const modeCopy: Record<ChallengeMode, { heading: string; skipLabel: string; passBonusText: string }> = {
  warmup: {
    heading: 'Hazırlık Kodu',
    skipLabel: 'Kodsuz Başla',
    passBonusText: 'Başlangıç Turbo + Puan',
  },
  boost: {
    heading: 'Turbo Güçlendirme Kodu',
    skipLabel: 'Oyuna Dön',
    passBonusText: '+10 sn · Turbo · +150 Puan',
  },
  rescue: {
    heading: 'Bir Can Daha',
    skipLabel: 'Turu Bitir',
    passBonusText: 'Can + Süre Kurtarma',
  },
};

/** Kartın renkleri aktif temadan gelir; kod alanları iki temada da koyu kalır. */
function challengeTokens(t: AppPalette) {
  return {
    card: t.surface,
    border: t.line,
    depth: t.depth,
    codeBg: codeColors.bg,
    codeBorder: codeColors.line,
    codeInk: codeColors.ink,
    codeMuted: codeColors.muted,
    codeDetail: codeColors.keyword,
    codeGood: codeColors.number,
    ink: t.ink,
    muted: t.muted,
    accent: t.accent,
    accentInk: t.onAccent,
    teal: t.accentInk,
    secondary: t.secondary,
    goodBg: t.selected,
    warnBg: t.dangerSoft,
  };
}

type ChallengeTokens = ReturnType<typeof challengeTokens>;

function useChallengeStyles() {
  const palette = useThemePalette();
  const tokens = useMemo(() => challengeTokens(palette), [palette]);
  const s = useMemo(() => makeStyles(tokens), [tokens]);
  return { tokens, s };
}

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'Consolas, Monaco, monospace',
});

export function CodeChallengeCard({
  question,
  mode,
  heading,
  rewardText,
  liveContext,
  compact,
  record,
  onResolve,
  onCancel,
}: {
  question: CodingQuestion;
  mode: ChallengeMode;
  heading?: string;
  rewardText?: string;
  liveContext?: string;
  compact?: boolean;
  record: RecordAnswer;
  onResolve: (passed: boolean, attempt?: ConceptAttemptResult) => void;
  onCancel?: () => void;
}) {
  const { tokens, s } = useChallengeStyles();
  const { recordConceptResult } = useSession();
  const initialDraft = question.kind === 'debug' || question.kind === 'write' ? question.code : '';
  const [draft, setDraft] = useState(initialDraft);
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showTurkish, setShowTurkish] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [helpCount, setHelpCount] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; failedCase?: FailedTestCase } | null>(null);
  const [busy, setBusy] = useState(false);

  const meta = levelMeta(question.level);
  const baseCopy = modeCopy[mode];
  const copy = {
    heading: heading ?? baseCopy.heading,
    skipLabel: baseCopy.skipLabel,
    passBonusText: rewardText ?? baseCopy.passBonusText,
  };
  const exhausted = attempts >= 2 || feedback?.ok === true;
  const isChoice = question.kind === 'predict' && Boolean(question.options?.length);
  const isCodeEditor = question.kind === 'debug' || question.kind === 'write';
  const codeLines = question.code.split('\n');
  const editorLineCount = Math.max(1, draft.split('\n').length);

  function insertToken(snippet: string) {
    if (busy || exhausted) return;
    const start = selection?.start ?? draft.length;
    const end = selection?.end ?? draft.length;
    const next = draft.slice(0, start) + snippet + draft.slice(end);
    const nextCursor = start + snippet.length;
    setDraft(next);
    setSelection({ start: nextCursor, end: nextCursor });
  }

  async function submitValue(submission: string) {
    if (busy || exhausted || !submission.trim()) return;
    setBusy(true);
    try {
      const evalResult = evaluateCodingQuestion(question, submission);
      const nextAttempts = attempts + 1;

      record({
        label: `${copy.heading} · ${question.title}`,
        correct: evalResult.correct,
        caption: `${question.prompt} ${evalResult.message}`,
        code: evalResult.expectedCode,
        attempt: evalResult.attemptCode,
        skipPoints: true,
      });

      const attemptRes = await recordConceptResult(
        question.concept,
        evalResult.correct,
        evalResult.correct ? meta.points : 0,
        `${question.title} (${meta.badge})`,
      );

      if (evalResult.correct) {
        setFeedback({
          ok: true,
          text: `+${meta.points} p! ${evalResult.message}`,
        });
        onResolve(true, attemptRes);
      } else {
        setAttempts(nextAttempts);
        if (nextAttempts >= 2) {
          setFeedback({
            ok: false,
            text: evalResult.message,
            failedCase: evalResult.failedCase,
          });
        } else {
          const retryMessage = evalResult.hintMessage
            ? `${evalResult.hintMessage} 1 deneme hakkın daha var.`
            : `${evalResult.message} 1 deneme hakkın daha var.`;
          setFeedback({
            ok: false,
            text: retryMessage,
            failedCase: evalResult.failedCase,
          });
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={[s.card, compact && s.cardCompact]} testID="code-challenge-card">
      <View style={s.head}>
        <View style={s.titleGroup}>
          <Copy accessibilityRole="header" style={[s.title, compact && s.titleCompact]}>{copy.heading}</Copy>
          <Copy style={s.subtitle}>{question.title}</Copy>
        </View>
        <View style={s.pills}>
          <View style={s.levelPill}>
            <Copy style={s.levelText}>{`${meta.badge} · ${meta.label}`}</Copy>
          </View>
          <View style={s.rewardPill}>
            <Copy style={s.rewardText}>{`+${meta.points} p`}</Copy>
          </View>
        </View>
      </View>

      <View style={s.bonusRow}>
        <Feather name="zap" size={14} color={tokens.teal} />
        <Copy style={s.bonusText}>{`Ödül: ${copy.passBonusText}`}</Copy>
      </View>

      {liveContext ? (
        <View style={s.contextPill} testID="challenge-live-context">
          <Feather name="activity" size={13} color={tokens.accent} />
          <Copy style={s.contextText}>{liveContext}</Copy>
        </View>
      ) : null}

      <Copy style={[s.prompt, compact && s.promptCompact]}>{question.prompt}</Copy>

      {!isCodeEditor && (
        <View style={[s.codeBlock, compact && s.codeBlockCompact]}>
          <View style={s.codeHeader}>
            <Copy style={s.codeHeaderLabel}>Python</Copy>
            <Action
              accessibilityLabel={showTurkish ? 'Türkçe okunuşunu gizle' : 'Kodun Türkçe okunuşunu göster'}
              accessibilityState={{ expanded: showTurkish }}
              focusColor={tokens.accent}
              onPress={() => setShowTurkish((prev) => !prev)}
              style={s.turkishToggle}
            >
              <Feather name="book-open" size={12} color={tokens.teal} />
              <Copy style={s.turkishToggleText}>
                {showTurkish ? 'Okunuşu Gizle' : 'Türkçe Okunuş'}
              </Copy>
            </Action>
          </View>

          <View style={s.codeLines}>
            {codeLines.map((line, index) => {
              const reading = showTurkish ? explainPythonLine(line) : null;
              return (
                <View key={`${index}-${line}`} style={s.codeLineItem}>
                  <View style={s.codeLineRow}>
                    <Copy style={s.lineNumber}>{index + 1}</Copy>
                    <View style={s.codeLineContent}>
                      <HighlightedPython code={line || ' '} compact={compact} singleLine={false} />
                    </View>
                  </View>
                  {reading ? (
                    <Copy style={s.readingLine}>{`↳ ${reading}`}</Copy>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      )}

      {isChoice ? (
        <View style={s.options}>
          {question.options?.map((option) => {
            const active = selectedOption === option;
            return (
              <Action
                key={option}
                accessibilityLabel={`Seçenek: ${option}`}
                disabled={busy || exhausted}
                focusColor={tokens.accent}
                onPress={() => {
                  setSelectedOption(option);
                  void submitValue(option);
                }}
                style={[s.optionBtn, active && s.optionBtnActive]}
              >
                <Copy style={[s.optionText, active && s.optionTextActive]}>{option}</Copy>
              </Action>
            );
          })}
        </View>
      ) : (
        <>
          {isCodeEditor ? (
            <View style={s.editorShell}>
              <View style={s.gutter} pointerEvents="none">
                {Array.from({ length: editorLineCount }, (_, idx) => (
                  <Copy key={idx} style={[s.gutterNum, compact && s.gutterNumCompact]}>{idx + 1}</Copy>
                ))}
              </View>
              <TextInput
                accessibilityLabel="Python kod düzenleyici"
                value={draft}
                onChangeText={setDraft}
                onSelectionChange={(event) => setSelection(event.nativeEvent.selection)}
                editable={!busy && !exhausted}
                multiline
                numberOfLines={5}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                placeholder="Python kodunu buraya yaz..."
                placeholderTextColor={tokens.muted}
                style={[s.input, s.editorTextInput, compact ? s.editorInputCompact : s.editorInput]}
              />
            </View>
          ) : (
            <TextInput
              accessibilityLabel="Eksik Python parçası"
              value={draft}
              onChangeText={setDraft}
              editable={!busy && !exhausted}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              placeholder="Boşluğu doldur (ör. if veya >=)"
              placeholderTextColor={tokens.muted}
              onSubmitEditing={() => { void submitValue(draft); }}
              style={s.input}
            />
          )}

          {isCodeEditor && !exhausted && (
            <View style={s.tokenBar} testID="quick-token-bar">
              {QUICK_TOKENS.map((item) => (
                <Action
                  key={item.label}
                  accessibilityLabel={item.a11y}
                  focusColor={tokens.accent}
                  disabled={busy}
                  onPress={() => insertToken(item.insert)}
                  style={s.tokenBtn}
                >
                  <Copy style={s.tokenBtnText}>{item.label}</Copy>
                </Action>
              ))}
            </View>
          )}
        </>
      )}

      {feedback && (
        <View
          accessibilityRole="alert"
          style={[s.feedbackBox, feedback.ok ? s.feedbackGood : s.feedbackWarn]}
        >
          <Copy style={s.feedbackText}>{feedback.text}</Copy>
          {!feedback.ok && feedback.failedCase ? (
            <View style={s.testDiffGrid} testID="failed-test-card">
              <View style={s.testDiffCell}>
                <Copy style={s.testDiffLabel}>Test</Copy>
                <Copy style={s.testDiffValue}>{feedback.failedCase.label}</Copy>
              </View>
              <View style={s.testDiffCell}>
                <Copy style={[s.testDiffLabel, s.testDiffActualLabel]}>Senin kodun</Copy>
                <Copy style={s.testDiffValue}>{feedback.failedCase.actual}</Copy>
              </View>
              <View style={s.testDiffCell}>
                <Copy style={[s.testDiffLabel, s.testDiffExpectedLabel]}>Beklenen</Copy>
                <Copy style={s.testDiffValue}>{feedback.failedCase.expected}</Copy>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {helpCount > 0 && (
        <View style={s.hintsBox}>
          {question.hints.slice(0, helpCount).map((hint) => (
            <Copy key={hint} style={s.hintText}>{`• ${hint}`}</Copy>
          ))}
        </View>
      )}

      <View style={s.actions}>
        {!isChoice && !exhausted && (
          <Action
            accessibilityLabel="Kodu Çalıştır ve Gönder"
            focusColor={tokens.accent}
            disabled={busy || !draft.trim()}
            onPress={() => { void submitValue(draft); }}
            style={[s.primaryBtn, (!draft.trim() || busy) && s.disabledBtn]}
          >
            <Feather name="play" size={16} color={tokens.accentInk} />
            <Copy style={s.primaryText}>{isCodeEditor ? 'Çalıştır ve Test Et' : 'Cevabı Gönder'}</Copy>
          </Action>
        )}

        {helpCount < question.hints.length && !feedback?.ok && (
          <Action
            accessibilityLabel="İpucu Göster"
            focusColor={tokens.accent}
            onPress={() => setHelpCount((c) => Math.min(question.hints.length, c + 1))}
            style={s.secondaryBtn}
          >
            <Feather name="help-circle" size={15} color={tokens.ink} />
            <Copy style={s.secondaryText}>{helpCount === 0 ? 'İpucu' : 'Çözüm İpucu'}</Copy>
          </Action>
        )}

        <Action
          accessibilityLabel={copy.skipLabel}
          focusColor={tokens.accent}
          onPress={() => {
            if (onCancel && !feedback?.ok && attempts < 2) onCancel();
            else onResolve(false);
          }}
          style={s.secondaryBtn}
        >
          <Copy style={s.secondaryText}>{attempts >= 2 && !feedback?.ok ? 'Devam Et' : copy.skipLabel}</Copy>
        </Action>
      </View>
    </View>
  );
}

export function InStageChallengeOverlay({
  question,
  mode,
  heading,
  rewardText,
  liveContext,
  compact,
  record,
  onResolve,
  onCancel,
}: {
  question: CodingQuestion;
  mode: ChallengeMode;
  heading?: string;
  rewardText?: string;
  liveContext?: string;
  compact?: boolean;
  record: RecordAnswer;
  onResolve: (passed: boolean, attempt?: ConceptAttemptResult) => void;
  onCancel?: () => void;
}) {
  const { s } = useChallengeStyles();
  return (
    <View style={s.stageOverlay}>
      <ScrollView
        style={s.stageScroller}
        contentContainerStyle={s.stageScrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <CodeChallengeCard
          key={question.id}
          question={question}
          mode={mode}
          heading={heading}
          rewardText={rewardText}
          liveContext={liveContext}
          compact={compact}
          record={record}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      </ScrollView>
    </View>
  );
}

const makeStyles = (tokens: ChallengeTokens) => StyleSheet.create({
  stageOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(13, 21, 27, 0.76)',
    borderRadius: 16,
    padding: 10,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  stageScroller: {
    width: '100%',
    maxHeight: '100%',
  },
  stageScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    backgroundColor: tokens.card,
    borderWidth: 1.5,
    borderColor: tokens.border,
    borderBottomWidth: 4,
    borderBottomColor: tokens.depth,
    borderRadius: 18,
    padding: 14,
    gap: 9,
  },
  cardCompact: {
    padding: 10,
    gap: 6,
    borderRadius: 14,
  },
  head: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  titleGroup: { gap: 2 },
  title: { color: tokens.ink, fontFamily: fonts.black, fontSize: 19, lineHeight: 23 },
  titleCompact: { fontSize: 17, lineHeight: 21 },
  subtitle: { color: tokens.teal, fontFamily: fonts.bold, fontSize: 12.5 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  levelPill: { backgroundColor: tokens.secondary, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  levelText: { color: tokens.ink, fontFamily: fonts.extraBold, fontSize: 11.5 },
  rewardPill: { backgroundColor: tokens.accent, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  rewardText: { color: tokens.accentInk, fontFamily: fonts.black, fontSize: 11.5 },
  bonusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bonusText: { color: tokens.teal, fontFamily: fonts.bold, fontSize: 12.5 },
  contextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: tokens.codeBg,
    borderWidth: 1,
    borderColor: tokens.codeBorder,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  contextText: { color: tokens.codeDetail, fontFamily: fonts.bold, fontSize: 12, flexShrink: 1 },
  prompt: { color: tokens.ink, fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 20 },
  promptCompact: { fontSize: 13.5, lineHeight: 18 },
  codeBlock: {
    backgroundColor: tokens.codeBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.codeBorder,
    padding: 10,
    gap: 6,
  },
  codeBlockCompact: {
    padding: 8,
    gap: 4,
  },
  codeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  codeHeaderLabel: {
    color: tokens.codeMuted,
    fontFamily: fonts.extraBold,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  turkishToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: tokens.secondary,
    borderWidth: 1,
    borderColor: tokens.border,
  },
  turkishToggleText: { color: tokens.teal, fontFamily: fonts.bold, fontSize: 11.5 },
  codeLines: { gap: 3 },
  codeLineItem: { gap: 2 },
  codeLineRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  lineNumber: {
    width: 16,
    textAlign: 'right',
    color: '#7391A4',
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 17,
  },
  codeLineContent: { flex: 1, minWidth: 0 },
  readingLine: {
    marginLeft: 24,
    color: tokens.codeGood,
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionBtn: {
    minHeight: 40,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: tokens.codeBg,
    borderWidth: 1.5,
    borderColor: tokens.codeBorder,
    justifyContent: 'center',
  },
  optionBtnActive: { backgroundColor: tokens.accent, borderColor: tokens.accent },
  optionText: { color: tokens.codeInk, fontFamily: monoFont, fontSize: 13.5, fontWeight: '700' },
  optionTextActive: { color: tokens.accentInk },
  editorShell: {
    flexDirection: 'row',
    alignItems: 'stretch',
    backgroundColor: tokens.codeBg,
    borderWidth: 1.5,
    borderColor: tokens.codeBorder,
    borderRadius: 10,
    overflow: 'hidden',
  },
  gutter: {
    paddingVertical: 8,
    paddingHorizontal: 7,
    backgroundColor: '#0C151C',
    borderRightWidth: 1,
    borderRightColor: tokens.border,
    alignItems: 'flex-end',
  },
  gutterNum: {
    color: '#7391A4',
    fontFamily: monoFont,
    fontSize: 12,
    lineHeight: 20,
  },
  gutterNumCompact: {
    lineHeight: 17,
  },
  input: {
    backgroundColor: tokens.codeBg,
    color: tokens.codeInk,
    borderWidth: 1.5,
    borderColor: tokens.codeBorder,
    borderRadius: 10,
    minHeight: 42,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontFamily: monoFont,
    fontSize: 14,
  },
  editorTextInput: {
    flex: 1,
    borderWidth: 0,
    borderRadius: 0,
  },
  editorInput: {
    minHeight: 102,
    textAlignVertical: 'top',
    lineHeight: 20,
  },
  editorInputCompact: {
    minHeight: 72,
    textAlignVertical: 'top',
    lineHeight: 17,
  },
  tokenBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tokenBtn: {
    minHeight: 34,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: tokens.secondary,
    borderWidth: 1,
    borderColor: tokens.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tokenBtnText: {
    color: tokens.accent,
    fontFamily: monoFont,
    fontSize: 12.5,
    fontWeight: '700',
  },
  feedbackBox: { borderRadius: 10, padding: 10, borderWidth: 1, borderColor: tokens.border, gap: 8 },
  feedbackGood: { backgroundColor: tokens.goodBg },
  feedbackWarn: { backgroundColor: tokens.warnBg },
  feedbackText: { color: tokens.ink, fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 19 },
  testDiffGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: tokens.codeBg,
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: tokens.codeBorder,
  },
  testDiffCell: { flexGrow: 1, minWidth: 85, gap: 2 },
  testDiffLabel: { color: tokens.codeMuted, fontFamily: fonts.extraBold, fontSize: 11 },
  testDiffActualLabel: { color: '#FFAB70' },
  testDiffExpectedLabel: { color: tokens.codeGood },
  testDiffValue: { color: tokens.codeInk, fontFamily: monoFont, fontSize: 12.5 },
  hintsBox: { backgroundColor: tokens.secondary, borderRadius: 10, padding: 10, gap: 4 },
  hintText: { color: tokens.codeMuted, fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 44,
    paddingHorizontal: 15,
    borderRadius: 11,
    backgroundColor: tokens.accent,
  },
  disabledBtn: { opacity: 0.5 },
  primaryText: { color: tokens.accentInk, fontFamily: fonts.black, fontSize: 14 },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 11,
    backgroundColor: tokens.secondary,
    borderWidth: 1,
    borderColor: tokens.border,
  },
  secondaryText: { color: tokens.ink, fontFamily: fonts.bold, fontSize: 13 },
});
