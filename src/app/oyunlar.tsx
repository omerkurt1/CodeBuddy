import { useRef, useState, type ComponentRef } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy, ErrorMessage, Wordmark } from '../components/ui';
import { GameTile, tileWidth } from '../components/GameTile';
import { LessonTrack } from '../components/LessonTrack';
import {
  findGame,
  games,
  type DifficultyLevel,
  type ProgrammingLanguage,
} from '../data/games';
import { DANCE_GAME_ID, FARM_GAME_ID, LAUNCH_GAME_ID, PIZZA_GAME_ID, SUSHI_GAME_ID, TREASURE_GAME_ID } from '../data/storage';
import { useSession } from '../SessionProvider';
import { colors, fonts } from '../theme';

const LANGUAGES: ('Tümü' | ProgrammingLanguage)[] = ['Tümü', 'Python', 'JavaScript', 'C'];
const DIFFICULTIES: ('Hepsi' | DifficultyLevel)[] = ['Hepsi', 'Kolay', 'Orta', 'Zor'];

const gallery = [
  ['/mahalle-kargo', 'Mahalle Kargo', 'Mahalle Kargo’yu oyna', 'Python · Döngüler ve koşullar', require('../../assets/cargo/town.webp'), 'mint'],
  ['/sera-nobeti', 'Sera Nöbeti', 'Sera Nöbeti’ni oyna', 'Python · Döngüler ve koşullar', require('../../assets/greenhouse/cover.webp'), 'mint'],
  ['/oda-atolyesi', 'Oda Atölyesi', 'Oda Atölyesi’ni oyna', 'Python · Listeler ve döngüler', require('../../assets/playground/room.webp'), 'sky'],
  ['/ray-kosusu', 'Ray Koşusu', 'Ray Koşusu’nu oyna', 'Python · Karşılaştırma', require('../../assets/playground/rails.webp'), 'sky'],
  ['/cek-birak-golf', 'Çek Bırak Golf', 'Çek Bırak Golf’ü oyna', 'Python · Yüzde hesabı', require('../../assets/golf/gate.webp'), 'mint'],
  ['/drag-yarisi', 'Drag Yarışı', 'Drag Yarışı’nı oyna', 'Python · Değişkenler', require('../../assets/drag-race/player.webp'), 'butter', true],
  ['/iz-arenasi', 'İz Arenası', 'İz Arenası’nı oyna', 'Python · Mantıksal VE', require('../../assets/iz-arena/player.webp'), 'sky', true],
  ['/bulut-parkuru', 'Bulut Parkuru', 'Bulut Parkuru’nu oyna', 'Python · Tür dönüşümü', require('../../assets/bulut-parkuru/cover.webp'), 'sky', true],
  ['/cizgi-arenasi', 'Çizgi Arenası', 'Çizgi Arenası’nı oyna', 'Python · Karşılaştırma', require('../../assets/cizgi-arenasi/cover.webp'), 'sky', true],
  ['/iki-kisilik-dart', 'İki Kişilik Dart', 'İki Kişilik Dart oyna', 'Python · Toplama', require('../../assets/arcade/dartboard.webp'), 'peach', true],
  ['/basket-atma', 'Basket Atma', 'Basket Atma oyna', 'Python · Tür dönüşümü', require('../../assets/arcade/basketball.webp'), 'butter', true],
  ['/hazine-avcisi', 'Hazine Avcısı', 'Hazine Avcısı’nı oyna', 'Python · print() ve değişkenler', require('../../assets/arcade/chest.webp'), 'butter', true],
  ['/kod-mutfagi', 'Kod Mutfağı', 'Kod Mutfağı’nı oyna', 'Python · Fonksiyonlar ve döngüler', require('../../assets/kitchen/pizza-4.webp'), 'peach'],
  ['/dans-kombosu', 'Dans Kombosu', 'Dans Kombosu’nu oyna', 'Koreografi', require('../../assets/dance/xbot-cover.webp'), 'sky'],
  ['/kalkis-izni', 'Kalkış İzni', 'Kalkış İzni’ni oyna', 'Python · Koşullar', require('../../assets/launch/cover.webp'), 'sky'],
  ['/hayvan-ciftligi', 'Hayvan Çiftliği', 'Hayvan Çiftliği’ni oyna', 'Python · Fonksiyon çağrıları', require('../../assets/farm/cover.webp'), 'mint'],
] as const;

export default function LibraryScreen() {
  const { width } = useWindowDimensions();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const lessonTop = useRef(0);
  const [languageFilter, setLanguageFilter] = useState<'Tümü' | ProgrammingLanguage>('Tümü');
  const [difficultyFilter, setDifficultyFilter] = useState<'Hepsi' | DifficultyLevel>('Hepsi');
  const [error, setError] = useState('');
  const { session, logout } = useSession();

  const treasureCompleted = session.completed_game_ids.includes(TREASURE_GAME_ID);
  const launchCompleted = session.completed_game_ids.includes(LAUNCH_GAME_ID);
  const farmCompleted = session.completed_game_ids.includes(FARM_GAME_ID);
  const danceCompleted = session.completed_game_ids.includes(DANCE_GAME_ID);
  const kitchenCompleted = [PIZZA_GAME_ID, SUSHI_GAME_ID]
    .filter((id) => session.completed_game_ids.includes(id)).length;
  const lastGame = findGame(session.last_game_id ?? undefined);
  const completion: Partial<Record<(typeof gallery)[number][0], boolean>> = {
    '/hazine-avcisi': treasureCompleted, '/dans-kombosu': danceCompleted, '/kalkis-izni': launchCompleted,
    '/hayvan-ciftligi': farmCompleted, '/kod-mutfagi': kitchenCompleted === 2,
  };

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
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll}>
        <View
          style={styles.container}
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
              Bir oyun seç
            </Copy>
            <Copy style={styles.subtitle}>
              Merak ettiğin oyunu aç veya öğrenme rotasında sırayla ilerle.
            </Copy>
          </View>

          <View style={styles.galleryHead}>
            <Copy accessibilityRole="header" style={styles.sectionTitle}>Oyun Alanı</Copy>
            <Action onPress={() => scroll.current?.scrollTo({ y: lessonTop.current, animated: false })}>
              <Copy style={styles.jumpLink}>Öğrenme rotasına git</Copy>
            </Action>
          </View>
          <View style={styles.gallery}>
            {gallery.map(([route, title, label, topic, art, tint, contain]) => (
              <GameTile key={route} label={(completion[route] ? title + ', tamamlandı. Tekrar oyna' : label) + ', ' + topic}
                title={title} topic={topic} art={art} tint={colors[tint]} contain={contain} completed={completion[route]}
                width={tileWidth(width)} onPress={() => router.push(route)} />
            ))}
          </View>
          <View onLayout={({ nativeEvent }) => { lessonTop.current = nativeEvent.layout.y; }}>
            <LessonTrack />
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
            <View style={styles.gallery}>
              {filteredGames.map((game) => (
                <GameTile key={game.id} label={`${game.title}, ${game.language}, ${game.difficulty}. Demoyu aç, ${game.concept}`}
                  title={game.title} topic={game.language + ' · ' + game.concept} art={game.image as number} tint={colors[game.tint]}
                  completed={session.completed_game_ids.includes(game.id)} width={tileWidth(width)}
                  onPress={() => router.push({ pathname: '/oyun/[id]', params: { id: game.id } })} />
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#EDF7F3' },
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
  gallery: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '1.3%', rowGap: 12, marginBottom: 20 },
  galleryHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', columnGap: 10 },
  sectionTitle: { fontFamily: fonts.black, fontSize: 25, lineHeight: 31, color: colors.ink },
  jumpLink: { fontFamily: fonts.extraBold, fontSize: 14, color: colors.teal },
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
