import { GameReviewLink, useGameReview } from '../../components/GameReview';
import { useEffect, useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { Image, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy, ErrorMessage, PrimaryButton, Wordmark } from '../../components/ui';
import { findGame } from '../../data/games';
import { useSession } from '../../SessionProvider';
import { colors, fonts } from '../../theme';

export default function GamePreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string | string[] }>();
  const gameId = typeof id === 'string' ? id : undefined;
  return <GamePreview key={gameId} id={gameId} />;
}

function GamePreview({ id }: { id?: string }) {
  const game = findGame(id);
  const { session, recordVisit, completeDemo } = useSession();
  const [saveError, setSaveError] = useState(false);
  const [selection, setSelection] = useState<{ gameId: string; index: number } | null>(null);
  const gameId = game?.id;

  const selectedOption = selection && selection.gameId === gameId ? selection.index : null;
  const isCompleted = !!(gameId && session.completed_game_ids.includes(gameId));
  const isCorrect = !!(game && selectedOption === game.correctIndex);
  const analysis = useGameReview(!!game);

  useEffect(() => {
    if (!gameId) return;
    let active = true;
    recordVisit(gameId).then(
      () => { if (active) setSaveError(false); },
      () => { if (active) setSaveError(true); },
    );
    return () => { active = false; };
  }, [gameId, recordVisit]);

  async function pickOption(index: number) {
    if (!game) return;
    analysis.record({ label: game.concept, correct: index === game.correctIndex,
      caption: `${game.challengePrompt} Sen “${game.options[index]}” seçtin. Doğru cevap “${game.options[game.correctIndex]}”. ${game.explanation}`,
      code: game.code });
    setSelection({ gameId: game.id, index });
    if (index === game.correctIndex) {
      try {
        await completeDemo(game.id);
      } catch {
        setSaveError(true);
      }
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Action onPress={() => router.replace('/oyunlar')} style={styles.back}>
              <Feather name="arrow-left" size={20} color={colors.ink} />
              <Copy style={styles.backLabel}>Oyunlar</Copy>
            </Action>
            <Wordmark small />
          </View>

          {game ? (
            <>
              <View style={[styles.hero, { backgroundColor: colors[game.tint] }]}>
                <Image
                  source={game.image}
                  resizeMode="cover"
                  style={styles.heroImage}
                  accessible
                  accessibilityLabel={`${game.title} sahnesi`}
                />
              </View>

              <View style={styles.body}>
                <View style={styles.badgesRow}>
                  <View style={styles.badge}>
                    <Copy style={styles.badgeText}>{game.language}</Copy>
                  </View>
                  <View style={styles.badgeSoft}>
                    <Copy style={styles.badgeText}>{game.difficulty}</Copy>
                  </View>
                  <View style={styles.badgeSoft}>
                    <Feather name="code" size={14} color={colors.teal} />
                    <Copy style={styles.badgeConcept}>{game.concept}</Copy>
                  </View>
                </View>

                <Copy accessibilityRole="header" style={styles.title}>{game.title}</Copy>
                <Copy style={styles.description}>{game.description}</Copy>

                <View style={styles.code}>
                  <Copy accessibilityLabel={`Örnek ${game.language} kodu. ${game.code}`} style={styles.codeText}>
                    {game.code}
                  </Copy>
                </View>
                <Copy style={styles.explanation}>{game.explanation}</Copy>

                <View style={styles.challengeBox}>
                  <Copy accessibilityRole="header" style={styles.challengeTitle}>
                    1. Seviye Denemesi
                  </Copy>
                  <Copy style={styles.challengePrompt}>{game.challengePrompt}</Copy>

                  <View style={styles.optionsList}>
                    {game.options.map((option, index) => {
                      const picked = selectedOption === index;
                      const correct = picked && index === game.correctIndex;
                      const wrong = picked && index !== game.correctIndex;
                      return (
                        <Action
                          key={option}
                          onPress={() => { void pickOption(index); }}
                          style={[
                            styles.optionButton,
                            correct && styles.optionCorrect,
                            wrong && styles.optionWrong,
                          ]}
                        >
                          <Copy style={styles.optionText}>{option}</Copy>
                          {correct && <Feather name="check-circle" size={18} color={colors.teal} />}
                          {wrong && <Feather name="x-circle" size={18} color={colors.error} />}
                        </Action>
                      );
                    })}
                  </View>

                  {selectedOption !== null && !isCorrect && (
                    <Copy style={styles.tryAgain}>Yaklaştın! Yukarıdaki kod satırına tekrar bakıp başka bir seçenek dene.</Copy>
                  )}

                  {selectedOption !== null && <GameReviewLink answers={analysis.answers} />}
                  {(isCorrect || isCompleted) && (
                    <View style={styles.successPanel}>
                      <Copy style={styles.successText}>{game.successMessage}</Copy>
                      {session.auth_mode !== 'member' && (
                        <Action
                          onPress={() => router.push('/karsilama')}
                          style={styles.signupCta}
                        >
                          <Copy style={styles.signupCtaText}>İlerlemeni kaydetmek için Üye Ol</Copy>
                          <Feather name="arrow-right" size={17} color={colors.white} />
                        </Action>
                      )}
                    </View>
                  )}
                </View>

                {saveError && (
                  <ErrorMessage message="Oyun bilgisi cihazına kaydedilemedi, ancak denemeye devam edebilirsin." />
                )}

                <PrimaryButton label="Diğer oyunlara bak" onPress={() => router.replace('/oyunlar')} />
              </View>
            </>
          ) : (
            <View style={styles.missing}>
              <Copy accessibilityRole="header" style={styles.title}>Bu oyun bulunamadı.</Copy>
              <Copy style={styles.description}>Oyun kütüphanesinden başka bir örnek seçebilirsin.</Copy>
              <PrimaryButton label="Oyunlara dön" onPress={() => router.replace('/oyunlar')} />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.sand },
  scroll: { paddingHorizontal: 22, paddingBottom: 36 },
  container: { width: '100%', maxWidth: 660, alignSelf: 'center' },
  header: { minHeight: 84, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 10 },
  backLabel: { fontFamily: fonts.bold, fontSize: 16 },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  heroImage: { width: '100%', height: '100%' },
  body: { paddingTop: 24, gap: 16 },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  badgeSoft: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10, backgroundColor: colors.sky },
  badgeText: { fontFamily: fonts.extraBold, fontSize: 13, color: colors.ink },
  badgeConcept: { fontFamily: fonts.bold, fontSize: 13, color: colors.teal },
  title: { fontFamily: fonts.black, fontSize: 32, lineHeight: 40, letterSpacing: -0.8, color: colors.ink },
  description: { color: colors.muted, lineHeight: 26, fontSize: 16 },
  code: { backgroundColor: colors.ink, padding: 20, borderRadius: 14 },
  codeText: { color: colors.white, fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 15, lineHeight: 26 },
  explanation: { color: colors.muted, fontSize: 15, lineHeight: 24 },
  challengeBox: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    gap: 14,
  },
  challengeTitle: { fontFamily: fonts.extraBold, fontSize: 20, lineHeight: 26, color: colors.ink },
  challengePrompt: { fontSize: 15, lineHeight: 23, color: colors.ink },
  optionsList: { gap: 10 },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.line,
  },
  optionCorrect: { backgroundColor: colors.mint, borderColor: colors.teal },
  optionWrong: { backgroundColor: colors.errorBackground, borderColor: '#E5A9A4' },
  optionText: { fontFamily: fonts.bold, fontSize: 15, color: colors.ink },
  tryAgain: { fontFamily: fonts.bold, fontSize: 14, color: colors.error },
  successPanel: {
    backgroundColor: colors.mint,
    borderRadius: 12,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#B8DEC4',
  },
  successText: { fontFamily: fonts.bold, fontSize: 15, lineHeight: 22, color: colors.ink },
  signupCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.teal,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  signupCtaText: { fontFamily: fonts.extraBold, fontSize: 15, color: colors.white },
  missing: { gap: 24, paddingVertical: 50 },
});
