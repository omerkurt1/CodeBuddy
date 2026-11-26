import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy, ErrorMessage, Wordmark } from '../components/ui';
import {
  findGame,
  games,
  type DifficultyLevel,
  type ProgrammingLanguage,
} from '../data/games';
import { useSession } from '../SessionProvider';
import { colors, fonts } from '../theme';

const LANGUAGES: ('Tümü' | ProgrammingLanguage)[] = ['Tümü', 'Python', 'JavaScript', 'C'];
const DIFFICULTIES: ('Hepsi' | DifficultyLevel)[] = ['Hepsi', 'Kolay', 'Orta', 'Zor'];

function difficultyStyle(level: DifficultyLevel) {
  if (level === 'Kolay') return { bg: colors.mint, dots: '●○○' };
  if (level === 'Orta') return { bg: colors.butter, dots: '●●○' };
  return { bg: colors.peach, dots: '●●●' };
}

export default function LibraryScreen() {
  const { width } = useWindowDimensions();
  const [contentWidth, setContentWidth] = useState(0);
  const [languageFilter, setLanguageFilter] = useState<'Tümü' | ProgrammingLanguage>('Tümü');
  const [difficultyFilter, setDifficultyFilter] = useState<'Hepsi' | DifficultyLevel>('Hepsi');
  const [error, setError] = useState('');
  const { session, logout } = useSession();

  const lastGame = findGame(session.last_game_id ?? undefined);
  const columns = width >= 900 ? 3 : width >= 560 ? 2 : 1;
  const cardWidth = contentWidth > 0 ? (contentWidth - 18 * (columns - 1)) / columns : 0;

  const filteredGames = games.filter((game) => {
    const langOk = languageFilter === 'Tümü' || game.language === languageFilter;
    const diffOk = difficultyFilter === 'Hepsi' || game.difficulty === difficultyFilter;
    return langOk && diffOk;
  });

  async function handleLogout() {
    setError('');
    try {
      await logout();
      router.replace('/karsilama');
    } catch {
      setError('Çıkış yapılamadı. Tekrar deneyebilirsin.');
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View
          style={styles.container}
          onLayout={(event) => setContentWidth(event.nativeEvent.layout.width)}
        >
          <View style={styles.header}>
            <Action accessibilityLabel="Giriş sayfasına dön" onPress={() => router.replace('/')}>
              <Wordmark small />
            </Action>

            <View style={styles.headerRight}>
              {session.auth_mode === 'member' && session.user_name ? (
                <View style={styles.sessionChip}>
                  <Feather name="user" size={15} color={colors.teal} />
                  <Copy style={styles.sessionText}>{session.user_name}</Copy>
                  <Action
                    accessibilityLabel="Çıkış Yap"
                    onPress={() => { void handleLogout(); }}
                    style={styles.sessionAction}
                  >
                    <Copy style={styles.sessionActionText}>Çıkış</Copy>
                  </Action>
                </View>
              ) : (
                <Action
                  accessibilityLabel="Misafir oturumu, üye ol sayfasına git"
                  onPress={() => router.push('/karsilama')}
                  style={styles.sessionChip}
                >
                  <Feather name="compass" size={15} color={colors.teal} />
                  <Copy style={styles.sessionText}>Misafir · Üye Ol</Copy>
                </Action>
              )}

              <Action
                accessibilityLabel="Nasıl keşfederim?"
                onPress={() => router.push('/yardim')}
                style={styles.help}
              >
                <Feather name="help-circle" size={22} color={colors.ink} />
              </Action>
            </View>
          </View>

          <View style={styles.intro}>
            <Copy accessibilityRole="header" style={[styles.title, width >= 900 && styles.wideTitle]}>
              Demo Oyun Örnekleri
            </Copy>
            <Copy style={styles.subtitle}>
              Dile ve zorluk derecesine göre seç, 1. seviyeyi hemen dene.
            </Copy>
          </View>

          <View style={styles.filtersBlock}>
            <View style={styles.filterGroup}>
              <Copy style={styles.filterGroupLabel}>Dil</Copy>
              <View style={styles.chipsRow}>
                {LANGUAGES.map((lang) => {
                  const active = languageFilter === lang;
                  return (
                    <Action
                      key={lang}
                      accessibilityLabel={`Dil filtresi: ${lang}`}
                      onPress={() => setLanguageFilter(lang)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Copy style={[styles.chipLabel, active && styles.chipLabelActive]}>{lang}</Copy>
                    </Action>
                  );
                })}
              </View>
            </View>

            <View style={styles.filterGroup}>
              <Copy style={styles.filterGroupLabel}>Kolaylık</Copy>
              <View style={styles.chipsRow}>
                {DIFFICULTIES.map((diff) => {
                  const active = difficultyFilter === diff;
                  return (
                    <Action
                      key={diff}
                      accessibilityLabel={`Zorluk filtresi: ${diff}`}
                      onPress={() => setDifficultyFilter(diff)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Copy style={[styles.chipLabel, active && styles.chipLabelActive]}>{diff}</Copy>
                    </Action>
                  );
                })}
              </View>
            </View>
          </View>

          {lastGame && (
            <Action
              accessibilityLabel={`Son baktığın oyun ${lastGame.title}, devam et`}
              onPress={() => router.push({ pathname: '/oyun/[id]', params: { id: lastGame.id } })}
              style={styles.recent}
            >
              <Feather name="clock" size={16} color={colors.muted} />
              <Copy style={styles.recentText}>
                Son baktığın demo: <Copy style={styles.recentTitle}>{lastGame.title}</Copy>
              </Copy>
              <Feather name="chevron-right" size={17} color={colors.teal} />
            </Action>
          )}

          {!!error && <ErrorMessage message={error} />}

          {filteredGames.length === 0 ? (
            <View style={styles.emptyBox}>
              <Copy style={styles.emptyTitle}>Bu filtreye uygun örnek bulunamadı.</Copy>
              <Action
                onPress={() => {
                  setLanguageFilter('Tümü');
                  setDifficultyFilter('Hepsi');
                }}
                style={styles.resetButton}
              >
                <Copy style={styles.resetLabel}>Tüm oyunları göster</Copy>
              </Action>
            </View>
          ) : (
            <View style={styles.grid}>
              {contentWidth > 0 && filteredGames.map((game) => {
                const diffBadge = difficultyStyle(game.difficulty);
                const completed = session.completed_game_ids.includes(game.id);
                return (
                  <Action
                    key={game.id}
                    accessibilityLabel={`${game.title}, ${game.language}, ${game.difficulty}. Demoyu aç`}
                    onPress={() => router.push({ pathname: '/oyun/[id]', params: { id: game.id } })}
                    style={[styles.card, { width: cardWidth }]}
                  >
                    <View style={[styles.cardArt, { backgroundColor: colors[game.tint] }]}>
                      <Image
                        source={game.image}
                        resizeMode="cover"
                        style={styles.cardImage}
                        accessible={false}
                      />
                    </View>
                    <View style={styles.cardBody}>
                      <View style={styles.metaRow}>
                        <View style={styles.langBadge}>
                          <Copy style={styles.langBadgeText}>{game.language}</Copy>
                        </View>
                        <View style={[styles.diffBadge, { backgroundColor: diffBadge.bg }]}>
                          <Copy style={styles.diffBadgeText}>
                            {diffBadge.dots} {game.difficulty}
                          </Copy>
                        </View>
                        {completed && (
                          <View style={styles.doneBadge}>
                            <Feather name="check" size={13} color={colors.teal} />
                          </View>
                        )}
                      </View>
                      <View style={styles.titleRow}>
                        <Copy style={styles.cardTitle}>{game.title}</Copy>
                        <Feather name="arrow-up-right" size={18} color={colors.teal} />
                      </View>
                      <Copy style={styles.cardDesc}>{game.shortDescription}</Copy>
                    </View>
                  </Action>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.sand },
  scroll: { paddingHorizontal: 22, paddingBottom: 36, flexGrow: 1 },
  container: { width: '100%', maxWidth: 980, alignSelf: 'center' },
  header: {
    minHeight: 86,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sessionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sessionText: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  sessionAction: { minHeight: 36, paddingLeft: 6, justifyContent: 'center' },
  sessionActionText: { fontFamily: fonts.extraBold, fontSize: 13, color: colors.teal },
  help: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  intro: { paddingTop: 14, paddingBottom: 20, gap: 6 },
  title: { fontFamily: fonts.black, fontSize: 32, lineHeight: 40, letterSpacing: -0.8, color: colors.ink },
  wideTitle: { fontSize: 40, lineHeight: 48 },
  subtitle: { color: colors.muted, fontSize: 16, lineHeight: 24 },
  filtersBlock: { gap: 12, marginBottom: 20 },
  filterGroup: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  filterGroupLabel: { fontFamily: fonts.extraBold, fontSize: 14, color: colors.ink, minWidth: 68 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  chipLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  chipLabelActive: { color: colors.white, fontFamily: fonts.extraBold },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    alignSelf: 'flex-start',
  },
  recentText: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  recentTitle: { color: colors.ink, fontFamily: fonts.bold, fontSize: 14 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  card: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    justifyContent: 'flex-start',
  },
  cardArt: { width: '100%', aspectRatio: 4 / 3, overflow: 'hidden' },
  cardImage: { width: '100%', height: '100%' },
  cardBody: { padding: 16, gap: 8 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  langBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.sandDeep,
  },
  langBadgeText: { fontFamily: fonts.extraBold, fontSize: 12, lineHeight: 16, color: colors.ink },
  diffBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  diffBadgeText: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 16, color: colors.ink },
  doneBadge: {
    marginLeft: 'auto',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: fonts.extraBold, fontSize: 19, lineHeight: 25, color: colors.ink, flexShrink: 1 },
  cardDesc: { fontSize: 14, lineHeight: 20, color: colors.muted },
  emptyBox: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 16,
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  resetButton: {
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: colors.teal,
  },
  resetLabel: { fontFamily: fonts.bold, fontSize: 14, color: colors.white },
});
