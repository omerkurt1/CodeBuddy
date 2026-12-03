import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { Image as GameArtwork } from 'expo-image';
import { router } from 'expo-router';
import { Image, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy, ErrorMessage, Wordmark } from '../components/ui';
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

  const treasureCompleted = session.completed_game_ids.includes(TREASURE_GAME_ID);
  const launchCompleted = session.completed_game_ids.includes(LAUNCH_GAME_ID);
  const farmCompleted = session.completed_game_ids.includes(FARM_GAME_ID);
  const danceCompleted = session.completed_game_ids.includes(DANCE_GAME_ID);
  const kitchenCompleted = [PIZZA_GAME_ID, SUSHI_GAME_ID]
    .filter((id) => session.completed_game_ids.includes(id)).length;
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

          <LessonTrack />
          <Copy accessibilityRole="header" style={styles.cardTitle}>Oyun Alanı</Copy>
          <Action accessibilityLabel="Mahalle Kargo’yu oyna" onPress={() => router.push('/mahalle-kargo')} style={styles.featured}>
            <GameArtwork source={require('../../assets/cargo/town.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Mahalle Kargo</Copy>
              <Copy style={styles.cardDesc}>Python kodunla kuryeye yol göster. Her turda koliler ve teslimat sırası değişir.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Sera Nöbeti’ni oyna" onPress={() => router.push('/sera-nobeti')} style={styles.featured}>
            <GameArtwork source={require('../../assets/greenhouse/cover.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Sera Nöbeti</Copy>
              <Copy style={styles.cardDesc}>Python’la sulamayı planla. Bitkileri büyüt, üç güne su yetiştir.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Oda Atölyesi’ni oyna" onPress={() => router.push('/oda-atolyesi')} style={styles.featured}>
            <GameArtwork source={require('../../assets/playground/room.webp')} contentFit="cover" style={[styles.featuredImage, { backgroundColor: '#C0CDEB' }]} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Oda Atölyesi</Copy>
              <Copy style={styles.cardDesc}>Sipariş listesini Python’la oku, mobilyaları sırayla yerleştir.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Ray Koşusu’nu oyna" onPress={() => router.push('/ray-kosusu')} style={styles.featured}>
            <GameArtwork source={require('../../assets/playground/rails.webp')} contentFit="cover" style={[styles.featuredImage, { backgroundColor: '#A6C7EE' }]} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Ray Koşusu</Copy>
              <Copy style={styles.cardDesc}>Raylarda koş, vagonlardan sıyrıl. Üç parkur sonra makası aç.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Çek Bırak Golf’ü oyna" onPress={() => router.push('/cek-birak-golf')} style={styles.featured}>
            <GameArtwork source={require('../../assets/golf/gate.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Çek Bırak Golf</Copy>
              <Copy style={styles.cardDesc}>Topu çekip bırak, üç sahayı mümkün olan en az vuruşla bitir.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Drag Yarışı’nı oyna" onPress={() => router.push('/drag-yarisi')} style={styles.featured}>
            <GameArtwork source={require('../../assets/drag-race/player.webp')} contentFit="contain" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Drag Yarışı</Copy>
              <Copy style={styles.cardDesc}>Gaza bas, doğru devirde vites değiştir, pistin ortasında nitroyu aç.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="İz Arenası’nı oyna" onPress={() => router.push('/iz-arenasi')} style={styles.featured}>
            <GameArtwork source={require('../../assets/iz-arena/player.webp')} contentFit="contain" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>İz Arenası</Copy>
              <Copy style={styles.cardDesc}>Işık izi bırak, rakiplerinin önünü kes. Son kalan motor kazanır.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Bulut Parkuru’nu oyna" onPress={() => router.push('/bulut-parkuru')} style={styles.featured}>
            <GameArtwork source={require('../../assets/bulut-parkuru/cover.webp')} contentFit="contain" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Bulut Parkuru</Copy>
              <Copy style={styles.cardDesc}>Ördeği zıplat, engelleri aş ve yıldızları topla.</Copy>
            </View>
            <Feather name="arrow-right" size={21} color={colors.teal} />
          </Action>
          {([
            ['/iki-kisilik-dart', 'İki Kişilik Dart', 'Arkadaşınla sırayla at, üç turda en yüksek puanı topla.', require('../../assets/arcade/dartboard.webp')],
            ['/basket-atma', 'Basket Atma', 'Topu kaydırarak at. Beş denemede kaç basket atarsın?', require('../../assets/arcade/basketball.webp')],
          ] as const).map(([route, title, description, image]) => (
            <Action key={route} accessibilityLabel={title + ' oyna'} onPress={() => router.push(route)} style={styles.featured}>
              <GameArtwork source={image} contentFit="contain" style={styles.featuredImage} accessible={false} />
              <View style={styles.featuredBody}>
                <Copy style={styles.cardTitle}>{title}</Copy>
                <Copy style={styles.cardDesc}>{description}</Copy>
              </View>
              <Feather name="arrow-right" size={21} color={colors.teal} />
            </Action>
          ))}
          <Copy accessibilityRole="header" style={styles.cardTitle}>Serbest demolar</Copy>
          <Action
            accessibilityLabel={treasureCompleted ? "Hazine Avcısı, tamamlandı. Tekrar oyna" : "Hazine Avcısı’nı oyna"}
            onPress={() => router.push('/hazine-avcisi')}
            style={styles.featured}
          >
            <GameArtwork source={require('../../assets/arcade/chest.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Hazine Avcısı</Copy>
              <Copy style={styles.cardDesc}>Kancayı tam zamanında fırlat, altınları ve sandıkları yüzeye çek.</Copy>
            </View>
            <Feather name={treasureCompleted ? 'check-circle' : 'arrow-right'} size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel="Kod Mutfağı’nı oyna" onPress={() => router.push('/kod-mutfagi')} style={styles.featured}>
            <View style={[styles.featuredImage, styles.kitchenThumbnail]}>
              <GameArtwork source={require('../../assets/kitchen/pizza-4.webp')} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} />
            </View>
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Kod Mutfağı</Copy>
              <Copy style={styles.cardDesc}>Python tariflerini düzelt. Pizza ve sushi siparişlerini hazırla.</Copy>
            </View>
            <Copy style={styles.kitchenProgress}>{kitchenCompleted}/2</Copy>
            <Feather name={kitchenCompleted === 2 ? 'check-circle' : 'arrow-right'} size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel={danceCompleted ? 'Dans Kombosu, tamamlandı. Tekrar oyna' : 'Dans Kombosu’nu oyna'}
            onPress={() => router.push('/dans-kombosu')} style={styles.featured}>
            <GameArtwork source={require('../../assets/dance/xbot-cover.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Dans Kombosu</Copy>
              <Copy style={styles.cardDesc}>Kartları sırala, X Bot sekiz vuruşluk koreografini oynasın.</Copy>
            </View>
            <Feather name={danceCompleted ? 'check-circle' : 'arrow-right'} size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel={launchCompleted ? 'Kalkış İzni, tamamlandı. Tekrar oyna' : 'Kalkış İzni’ni oyna'}
            onPress={() => router.push('/kalkis-izni')} style={styles.featured}>
            <GameArtwork source={require('../../assets/launch/cover.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Kalkış İzni</Copy>
              <Copy style={styles.cardDesc}>Python koşulunu düzelt, Finn’in uzay gemisini yörüngeye çıkar.</Copy>
            </View>
            <Feather name={launchCompleted ? 'check-circle' : 'arrow-right'} size={21} color={colors.teal} />
          </Action>
          <Action accessibilityLabel={farmCompleted ? 'Hayvan Çiftliği, tamamlandı. Tekrar oyna' : 'Hayvan Çiftliği’ni oyna'}
            onPress={() => router.push('/hayvan-ciftligi')} style={styles.featured}>
            <GameArtwork source={require('../../assets/farm/cover.webp')} contentFit="cover" style={styles.featuredImage} accessible={false} />
            <View style={styles.featuredBody}>
              <Copy style={styles.cardTitle}>Hayvan Çiftliği</Copy>
              <Copy style={styles.cardDesc}>Python kodunu düzelt, çiftliğin sabah bakımını tamamla.</Copy>
            </View>
            <Feather name={farmCompleted ? 'check-circle' : 'arrow-right'} size={21} color={colors.teal} />
          </Action>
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
  featured: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.white,
    overflow: 'hidden',
    paddingRight: 12,
    marginBottom: 21,
  },
  featuredImage: { width: 84, minHeight: 86, alignSelf: 'stretch' },
  kitchenThumbnail: { backgroundColor: "#6d2828" },
  kitchenProgress: { fontFamily: fonts.bold, color: colors.teal },
  featuredBody: { flex: 1, paddingVertical: 10 },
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
