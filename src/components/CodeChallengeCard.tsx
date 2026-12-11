import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import {
  evaluateCodingQuestion,
  levelMeta,
  type CodingQuestion,
} from '../data/questionBank';
import type { ConceptAttemptResult } from '../data/storage';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import type { RecordAnswer } from './GameReview';
import { Action, Copy } from './ui';

export type ChallengeMode = 'warmup' | 'boost' | 'rescue';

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

const tokens = {
  card: '#1D2C37',
  border: '#3C5465',
  codeBg: '#101B23',
  ink: '#F6FAFD',
  muted: '#C2D4E0',
  accent: '#FFD052',
  accentInk: '#1A2329',
  teal: '#86E3CE',
  tealInk: '#132B27',
  coral: '#E84C22',
  coralInk: '#FFFFFF',
  secondary: '#2B3E4C',
  goodBg: '#193C35',
  warnBg: '#3D2721',
} as const;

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
  compact,
  record,
  onResolve,
  onCancel,
}: {
  question: CodingQuestion;
  mode: ChallengeMode;
  heading?: string;
  rewardText?: string;
  compact?: boolean;
  record: RecordAnswer;
  onResolve: (passed: boolean, attempt?: ConceptAttemptResult) => void;
  onCancel?: () => void;
}) {
  const { recordConceptResult } = useSession();
  const initialDraft = question.kind === 'debug' || question.kind === 'write' ? question.code : '';
  const [draft, setDraft] = useState(initialDraft);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [helpCount, setHelpCount] = useState(0);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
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
          });
        } else {
          setFeedback({
            ok: false,
            text: `${evalResult.message} 1 deneme hakkın daha var.`,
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

      <Copy style={[s.prompt, compact && s.promptCompact]}>{question.prompt}</Copy>

      {!isCodeEditor && (
        <View style={[s.codeBlock, compact && s.codeBlockCompact]}>
          <Copy style={[s.codeText, compact && s.codeTextCompact]}>{question.code}</Copy>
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
        <TextInput
          accessibilityLabel={isCodeEditor ? 'Python kod düzenleyici' : 'Eksik Python parçası'}
          value={draft}
          onChangeText={setDraft}
          editable={!busy && !exhausted}
          multiline={isCodeEditor}
          numberOfLines={isCodeEditor ? 5 : 1}
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          placeholder={isCodeEditor ? 'Python kodunu buraya yaz...' : 'Boşluğu doldur (ör. if veya >=)'}
          placeholderTextColor={tokens.muted}
          onSubmitEditing={() => { if (!isCodeEditor) void submitValue(draft); }}
          style={[s.input, isCodeEditor && (compact ? s.editorInputCompact : s.editorInput)]}
        />
      )}

      {feedback && (
        <View
          accessibilityRole="alert"
          style={[s.feedbackBox, feedback.ok ? s.feedbackGood : s.feedbackWarn]}
        >
          <Copy style={s.feedbackText}>{feedback.text}</Copy>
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
  compact,
  record,
  onResolve,
  onCancel,
}: {
  question: CodingQuestion;
  mode: ChallengeMode;
  heading?: string;
  rewardText?: string;
  compact?: boolean;
  record: RecordAnswer;
  onResolve: (passed: boolean, attempt?: ConceptAttemptResult) => void;
  onCancel?: () => void;
}) {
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
          compact={compact}
          record={record}
          onResolve={onResolve}
          onCancel={onCancel}
        />
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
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
    borderRadius: 16,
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
  prompt: { color: tokens.ink, fontFamily: fonts.bold, fontSize: 14.5, lineHeight: 20 },
  promptCompact: { fontSize: 13.5, lineHeight: 18 },
  codeBlock: {
    backgroundColor: tokens.codeBg,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: tokens.border,
    padding: 11,
  },
  codeBlockCompact: {
    padding: 9,
  },
  codeText: { color: tokens.ink, fontFamily: monoFont, fontSize: 13.5, lineHeight: 19 },
  codeTextCompact: { fontSize: 12.5, lineHeight: 17 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionBtn: {
    minHeight: 40,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: tokens.codeBg,
    borderWidth: 1.5,
    borderColor: tokens.border,
    justifyContent: 'center',
  },
  optionBtnActive: { backgroundColor: tokens.accent, borderColor: tokens.accent },
  optionText: { color: tokens.ink, fontFamily: monoFont, fontSize: 13.5, fontWeight: '700' },
  optionTextActive: { color: tokens.accentInk },
  input: {
    backgroundColor: tokens.codeBg,
    color: tokens.ink,
    borderWidth: 1.5,
    borderColor: tokens.border,
    borderRadius: 10,
    minHeight: 42,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontFamily: monoFont,
    fontSize: 14,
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
  feedbackBox: { borderRadius: 10, padding: 10, borderWidth: 1, borderColor: tokens.border },
  feedbackGood: { backgroundColor: tokens.goodBg },
  feedbackWarn: { backgroundColor: tokens.warnBg },
  feedbackText: { color: tokens.ink, fontFamily: fonts.bold, fontSize: 13.5, lineHeight: 19 },
  hintsBox: { backgroundColor: tokens.codeBg, borderRadius: 10, padding: 10, gap: 4 },
  hintText: { color: tokens.muted, fontSize: 13, lineHeight: 18 },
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
