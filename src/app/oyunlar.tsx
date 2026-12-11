import { useEffect, useRef, useState, type ComponentRef } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Modal, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BuddySprite } from '../components/BuddySprite';
import { GameTile, tileWidth } from '../components/GameTile';
import { useReducedLessonMotion } from '../components/LessonIntro';
import { LessonTrack } from '../components/LessonTrack';
import { Action, Copy, ErrorMessage, Wordmark } from '../components/ui';
import {
  findGame,
  games,
  type DifficultyLevel,
  type ProgrammingLanguage,
} from '../data/games';
import { lessonIds, type LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import {
  DANCE_GAME_ID,
  FARM_GAME_ID,
  LAUNCH_GAME_ID,
  PIZZA_GAME_ID,
  SUSHI_GAME_ID,
  TREASURE_GAME_ID,
  type ClassLeaderboard,
  type ConceptMastery,
} from '../data/storage';
import { CONCEPT_LABELS, difficultyMeta, levelMeta, type GameDifficulty } from '../data/questionBank';
import { useSession } from '../SessionProvider';
import { colors, fonts } from '../theme';

const LANGUAGES: ('Tümü' | ProgrammingLanguage)[] = ['Tümü', 'Python', 'JavaScript', 'C'];
const DIFFICULTIES: ('Hepsi' | DifficultyLevel)[] = ['Hepsi', 'Kolay', 'Orta', 'Zor'];

const p = {
  ground: '#FFFFFF',
  stage: '#ABBD98',
  card: '#ABBD98',
  line: '#8CA177',
  depth: '#748960',
  trackBg: '#DCE7D0',
  secondaryBtn: '#DCE7D0',
  selfRow: '#EEF4E7',
  leaderRowBg: 'rgba(255,255,255,0.42)',
  backdrop: 'rgba(20, 29, 23, 0.72)',
  accent: '#E84C22',
  accentDepth: '#B53412',
  accentInk: '#A92D0E',
  onAccent: '#FFFFFF',
  focus: '#E84C22',
  groundInk: '#233128',
  groundMuted: '#4C5E50',
  cardInk: '#1E2B22',
  cardMuted: '#334538',
  shadowOpacity: 0.45,
} as const;

type StoreTab = 'vitrin' | 'rota' | 'arsiv' | 'siralama';

const DIFFICULTY_GAMES = new Set<GalleryRoute>([
  '/mahalle-kargo',
  '/basket-atma',
  '/hazine-avcisi',
  '/iki-kisilik-dart',
  '/bulut-parkuru',
  '/iz-arenasi',
  '/drag-yarisi',
  '/cek-birak-golf',
  '/cizgi-arenasi',
  '/ray-kosusu',
  '/stil-atolyesi',
]);

const gallery = [
  ['/stil-atolyesi', 'Stil Atölyesi', 'Stil Atölyesi’ni oyna', 'Python · Listeler', require('../../assets/stil-atolyesi/cover.webp'), 'peach', true],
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

type GalleryEntry = (typeof gallery)[number];
type GalleryRoute = GalleryEntry[0];

const galleryByRoute = Object.fromEntries(gallery.map((item) => [item[0], item])) as Record<GalleryRoute, GalleryEntry>;

const shelves: { id: string; title: string; subtitle: string; routes: readonly GalleryRoute[] }[] = [
  {
    id: 'build',
    title: 'İnşa Et ve Tasarla',
    subtitle: 'Karakter, mahalle, sera ve oda kurarak kodla.',
    routes: ['/stil-atolyesi', '/mahalle-kargo', '/sera-nobeti', '/oda-atolyesi', '/kod-mutfagi'],
  },
  {
    id: 'speed',
    title: 'Hız ve Refleks',
    subtitle: 'Yarış, ray, parkur ve arena oyunlarıyla pratik yap.',
    routes: ['/drag-yarisi', '/ray-kosusu', '/bulut-parkuru', '/iz-arenasi', '/cizgi-arenasi'],
  },
  {
    id: 'arcade',
    title: 'Arcade ve Macera',
    subtitle: 'Kısa bulmacalar, spor ve klasik macera oyunları.',
    routes: ['/hazine-avcisi', '/cek-birak-golf', '/kalkis-izni', '/hayvan-ciftligi', '/dans-kombosu', '/iki-kisilik-dart', '/basket-atma'],
  },
];

function openLesson(id: LessonId) {
  if (id === 'ilk-kod') router.push({ pathname: '/hazine-avcisi', params: { lesson: id } });
  else if (id === 'kalkis-kosulu') router.push({ pathname: '/kalkis-izni', params: { lesson: id } });
  else if (id === 'dans-dongusu') router.push({ pathname: '/dans-kombosu', params: { lesson: id } });
  else router.push({ pathname: '/python-dersi/[id]', params: { id } });
}

export default function LibraryScreen() {
  const { width } = useWindowDimensions();
  const { sekme } = useLocalSearchParams<{ sekme?: string }>();
  const reduced = useReducedLessonMotion();
  const [tabOverride, setTab] = useState<StoreTab | null>(null);
  const tab: StoreTab = tabOverride ?? (sekme === 'siralama' ? 'siralama' : 'vitrin');
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [languageFilter, setLanguageFilter] = useState<'Tümü' | ProgrammingLanguage>('Tümü');
  const [difficultyFilter, setDifficultyFilter] = useState<'Hepsi' | DifficultyLevel>('Hepsi');
  const [pendingGame, setPendingGame] = useState<{ route: GalleryRoute; title: string } | null>(null);
  const [leaderboard, setLeaderboard] = useState<ClassLeaderboard | null>(null);
  const [masteryList, setMasteryList] = useState<ConceptMastery[]>([]);
  const [error, setError] = useState('');
  const { session, logout, getLeaderboard, getAllConceptMastery } = useSession();

  useEffect(() => {
    let active = true;
    void getAllConceptMastery().then((items) => {
      if (active) setMasteryList(items);
    });
    return () => { active = false; };
  }, [session.auth_mode, session.active_user_id, session.user_points, tab, getAllConceptMastery]);

  useEffect(() => {
    if (tab !== 'siralama') return;
    let active = true;
    void getLeaderboard().then((data) => {
      if (active) setLeaderboard(data);
    });
    return () => { active = false; };
  }, [tab, session.auth_mode, session.class_code, session.user_points, getLeaderboard]);

  const tilePalette = {
    paper: p.card,
    ink: p.cardInk,
    muted: p.cardMuted,
    line: p.line,
    depth: p.depth,
    forest: p.accent,
    onAccent: p.onAccent,
    focus: p.focus,
  };
  const brandPalette = {
    ink: p.groundInk,
    accent: p.accent,
    onAccent: p.onAccent,
  };

  const treasureCompleted = session.completed_game_ids.includes(TREASURE_GAME_ID);
  const launchCompleted = session.completed_game_ids.includes(LAUNCH_GAME_ID);
  const farmCompleted = session.completed_game_ids.includes(FARM_GAME_ID);
  const danceCompleted = session.completed_game_ids.includes(DANCE_GAME_ID);
  const kitchenCompleted = [PIZZA_GAME_ID, SUSHI_GAME_ID]
    .filter((id) => session.completed_game_ids.includes(id)).length;
  const lastGame = findGame(session.last_game_id ?? undefined);
  const doneLessons = session.completed_lesson_ids;
  const nextLesson = lessonIds.find((id) => !doneLessons.includes(id));
  const lessonRatio = Math.min(1, doneLessons.length / lessonIds.length);
  const compact = width < 640;
  const shelfCardWidth = width >= 900 ? 228 : 186;

  const completion: Partial<Record<GalleryRoute, boolean>> = {
    '/hazine-avcisi': treasureCompleted, '/dans-kombosu': danceCompleted, '/kalkis-izni': launchCompleted,
    '/hayvan-ciftligi': farmCompleted, '/kod-mutfagi': kitchenCompleted === 2,
  };
  const isRouteCompleted = (route: GalleryRoute) =>
    completion[route] ?? session.completed_game_ids.includes(route.slice(1));

  const totalCorrect = masteryList.reduce((sum, item) => sum + item.correct_count, 0);
  const totalAttempts = masteryList.reduce((sum, item) => sum + item.correct_count + item.wrong_count, 0);

  const filteredGames = games.filter((game) => {
    const langOk = languageFilter === 'Tümü' || game.language === languageFilter;
    const diffOk = difficultyFilter === 'Hepsi' || game.difficulty === difficultyFilter;
    return langOk && diffOk;
  });

  const heroPrimaryLabel = lastGame
    ? `Devam et: ${lastGame.title}`
    : nextLesson
      ? `Sıradaki ders: ${lessons[nextLesson].title}`
      : 'Hazine Avcısı’nı oyna';

  function handleHeroPlay() {
    if (lastGame) router.push({ pathname: '/oyun/[id]', params: { id: lastGame.id } });
    else if (nextLesson) openLesson(nextLesson);
    else router.push('/hazine-avcisi');
  }

  function openRouteTab() {
    setTab('rota');
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  async function handleLogout() {
    setError('');
    try {
      await logout();
      router.replace('/giris');
    } catch {
      setError('Çıkış yapılamadı. Tekrar deneyebilirsin.');
    }
  }

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: p.ground }]} testID="galeri-paleti">
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Action focusColor={p.focus} accessibilityLabel="Giriş sayfasına dön" onPress={() => router.replace('/')}>
              <Wordmark small palette={brandPalette} />
            </Action>

            <View style={styles.headerRight}>
              {session.auth_mode === 'member' && session.user_name ? (
                <View style={[styles.sessionChip, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                  <Feather name="user" size={15} color={p.accentInk} />
                  <Copy style={[styles.sessionText, { color: p.cardInk }]}>{session.user_name}</Copy>
                  <View style={[styles.pointsPill, { backgroundColor: p.trackBg }]}>
                    <Copy style={[styles.pointsPillText, { color: p.accentInk }]}>{session.user_points} p</Copy>
                  </View>
                  <Action
                    focusColor={p.accent} accessibilityLabel="Çıkış Yap"
                    onPress={() => { void handleLogout(); }}
                    style={styles.sessionAction}
                  >
                    <Copy style={[styles.sessionActionText, { color: p.accentInk }]}>Çıkış</Copy>
                  </Action>
                </View>
              ) : (
                <Action
                  focusColor={p.focus} accessibilityLabel="Giriş Yap"
                  onPress={() => router.push('/giris')}
                  style={[styles.sessionChip, { backgroundColor: p.accent, borderColor: p.accent, borderBottomColor: p.accentDepth }]}
                  pressedStyle={styles.chipPressed}
                >
                  <Feather name="log-in" size={15} color={p.onAccent} />
                  <Copy style={[styles.sessionText, { color: p.onAccent }]}>Giriş Yap</Copy>
                </Action>
              )}

              <Action
                focusColor={p.focus} accessibilityLabel="Sınıfına Katıl"
                onPress={() => router.push('/sinif')}
                style={[styles.sessionChip, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}
                pressedStyle={styles.chipPressed}
              >
                <Feather name="users" size={15} color={p.accentInk} />
                <Copy style={[styles.sessionText, { color: p.cardInk }]}>
                  {session.class_code ? session.class_code : 'Sınıfına Katıl'}
                </Copy>
              </Action>

              <Action
                focusColor={p.focus} accessibilityLabel="Nasıl keşfederim?"
                onPress={() => router.push('/yardim')}
                style={[styles.help, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}
                pressedStyle={styles.chipPressed}
              >
                <Feather name="help-circle" size={22} color={p.cardInk} />
              </Action>
            </View>
          </View>

          <View style={styles.topControls}>
            <View style={[styles.tabBar, { backgroundColor: p.stage, borderColor: p.line, borderBottomColor: p.depth }]}>
              {([
                ['vitrin', 'Vitrin', String(gallery.length)],
                ['rota', 'Öğrenme Rotası', String(lessonIds.length)],
                ['arsiv', 'Tüm Arşiv', String(games.length)],
                ['siralama', 'Sıralama', session.class_code ?? '—'],
              ] as const).map(([id, label, count]) => {
                const active = tab === id;
                return (
                  <Action
                    key={id}
                    accessibilityLabel={`${label} sekmesi`}
                    aria-selected={active}
                    accessibilityState={{ selected: active }}
                    focusColor={p.focus}
                    onPress={() => setTab(id)}
                    pressedStyle={styles.tabPressed}
                    style={[
                      styles.tabItem,
                      active && { backgroundColor: p.accent },
                    ]}
                  >
                    <Copy style={[styles.tabLabel, { color: active ? p.onAccent : p.cardInk }]}>{label}</Copy>
                    <View style={[
                      styles.tabCount,
                      { backgroundColor: active ? 'rgba(255,255,255,0.22)' : p.trackBg },
                    ]}>
                      <Copy style={[styles.tabCountText, { color: active ? p.onAccent : p.cardInk }]}>{count}</Copy>
                    </View>
                  </Action>
                );
              })}
            </View>
          </View>

          {!!error && <ErrorMessage message={error} />}

          {tab === 'vitrin' && (
            <View style={styles.tabPanel}>
              <View style={[styles.hero, compact && styles.heroCompact, { backgroundColor: p.stage, borderColor: p.line, borderBottomColor: p.depth }]}>
                <View style={styles.heroMain}>
                  <Copy accessibilityRole="header" style={[styles.title, width >= 900 && styles.wideTitle, { color: p.cardInk }]}>
                    Bir oyun seç
                  </Copy>
                  <Copy style={[styles.subtitle, { color: p.cardMuted }]}>
                    Merak ettiğin oyunu aç veya öğrenme rotasında sırayla ilerle.
                  </Copy>

                  <View style={styles.progressBlock}>
                    <View style={styles.progressLabels}>
                      <Copy style={[styles.progressText, { color: p.cardMuted }]}>Öğrenme rotası ilerlemesi</Copy>
                      <Copy style={[styles.progressCount, { color: p.accentInk }]}>{doneLessons.length} / {lessonIds.length} ders</Copy>
                    </View>
                    <View
                      style={[styles.progressTrack, { backgroundColor: p.trackBg, borderColor: p.line }]}
                      accessible
                      accessibilityLabel={`${lessonIds.length} dersten ${doneLessons.length} tanesi tamamlandı`}
                    >
                      <View style={[styles.progressFill, { width: `${Math.round(lessonRatio * 100)}%`, backgroundColor: p.accent }]} />
                    </View>
                  </View>

                  <View style={styles.heroActions}>
                    <Action
                      accessibilityLabel={heroPrimaryLabel}
                      focusColor={p.focus}
                      onPress={handleHeroPlay}
                      style={[styles.primaryCta, { backgroundColor: p.accent, borderColor: p.accent, borderBottomColor: p.accentDepth }]}
                      pressedStyle={styles.primaryCtaPressed}
                    >
                      <Feather name="play" size={17} color={p.onAccent} />
                      <Copy style={[styles.primaryCtaLabel, { color: p.onAccent }]}>{heroPrimaryLabel}</Copy>
                    </Action>

                    <Action
                      accessibilityLabel="Öğrenme rotasına git"
                      style={[styles.jumpButton, { backgroundColor: p.secondaryBtn, borderColor: p.line, borderBottomColor: p.depth }]}
                      pressedStyle={styles.chipPressed}
                      focusColor={p.focus}
                      onPress={openRouteTab}
                    >
                      <Feather name="compass" size={16} color={p.accentInk} />
                      <Copy style={[styles.jumpLink, { color: p.cardInk }]}>Öğrenme rotasına git</Copy>
                    </Action>
                  </View>
                </View>

                <View style={[styles.heroBuddy, compact && styles.heroBuddyCompact]}>
                  <View style={[styles.buddyShadow, { backgroundColor: p.depth, opacity: p.shadowOpacity }]} aria-hidden />
                  <BuddySprite
                    size={compact ? 96 : 128}
                    wearHat
                    motion={reduced ? undefined : 'greet'}
                    label="Kapibara Buddy"
                  />
                </View>
              </View>

              <View style={styles.modelStrip} testID="learning-model-strip">
                <View style={[styles.modelCard, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                  <View style={styles.modelHead}>
                    <Feather name="terminal" size={16} color={p.accentInk} />
                    <Copy style={[styles.modelTitle, { color: p.cardInk }]}>Kodla Yönet (Doğrudan Programlama)</Copy>
                  </View>
                  <Copy style={[styles.modelBody, { color: p.cardMuted }]}>
                    Kalkış İzni, Kod Mutfağı ve Hayvan Çiftliği oyunlarında yazdığın Python kodu sahneyi doğrudan yönetir.
                  </Copy>
                  <Action
                    accessibilityLabel="Kalkış İzni’ni dene"
                    focusColor={p.focus}
                    onPress={() => router.push('/kalkis-izni')}
                    style={[styles.modelBtn, { backgroundColor: p.secondaryBtn, borderColor: p.line, borderBottomColor: p.depth }]}
                    pressedStyle={styles.chipPressed}
                  >
                    <Copy style={[styles.modelBtnText, { color: p.cardInk }]}>Kalkış İzni’ni dene</Copy>
                    <Feather name="arrow-right" size={14} color={p.accentInk} />
                  </Action>
                </View>

                <View style={[styles.modelCard, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                  <View style={styles.modelHead}>
                    <Feather name="zap" size={16} color={p.accentInk} />
                    <Copy style={[styles.modelTitle, { color: p.cardInk }]}>Oyna ve Pekiştir (Pratik Modu)</Copy>
                  </View>
                  <Copy style={[styles.modelBody, { color: p.cardMuted }]}>
                    Mahalle Kargo, Drag Yarışı, Basket Atma ve Bulut Parkuru canlı kod akışı ve 4 seviyeli sorularla kavramları pekiştirir.
                  </Copy>
                  <Action
                    accessibilityLabel="Mahalle Kargo’yu dene"
                    focusColor={p.focus}
                    onPress={() => setPendingGame({ route: '/mahalle-kargo', title: 'Mahalle Kargo' })}
                    style={[styles.modelBtn, { backgroundColor: p.secondaryBtn, borderColor: p.line, borderBottomColor: p.depth }]}
                    pressedStyle={styles.chipPressed}
                  >
                    <Copy style={[styles.modelBtnText, { color: p.cardInk }]}>Mahalle Kargo’yu dene</Copy>
                    <Feather name="arrow-right" size={14} color={p.accentInk} />
                  </Action>
                </View>
              </View>

              {shelves.map((shelf) => (
                <View key={shelf.id} style={styles.shelf}>
                  <View style={styles.shelfHead}>
                    <View style={styles.shelfTitles}>
                      <Copy accessibilityRole="header" style={[styles.sectionTitle, { color: p.groundInk }]}>
                        {shelf.title}
                      </Copy>
                      <Copy style={[styles.shelfSubtitle, { color: p.groundMuted }]}>
                        {shelf.subtitle}
                      </Copy>
                    </View>
                    <Copy style={[styles.sectionMeta, { color: p.accent }]}>{shelf.routes.length} oyun</Copy>
                  </View>

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.shelfTrack}
                  >
                    {shelf.routes.map((route) => {
                      const [, title, label, topic, art, tint, contain] = galleryByRoute[route];
                      const done = isRouteCompleted(route);
                      return (
                        <GameTile
                          key={route}
                          palette={tilePalette}
                          label={(done ? title + ', tamamlandı. Tekrar oyna' : label) + ', ' + topic}
                          title={title}
                          topic={topic}
                          art={art}
                          tint={contain ? '#F2F4F6' : colors[tint]}
                          contain={contain}
                          completed={done}
                          width={shelfCardWidth}
                          onPress={() => {
                            if (DIFFICULTY_GAMES.has(route)) {
                              setPendingGame({ route, title });
                            } else {
                              router.push(route);
                            }
                          }}
                        />
                      );
                    })}
                  </ScrollView>
                </View>
              ))}
            </View>
          )}

          {tab === 'rota' && (
            <View style={styles.tabPanel}>
              {masteryList.length > 0 && (
                <View
                  style={[styles.masteryCard, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}
                  testID="skill-report-card"
                >
                  <View style={styles.masteryHead}>
                    <View style={styles.shelfTitles}>
                      <Copy accessibilityRole="header" style={[styles.sectionTitle, { color: p.cardInk }]}>
                        Beceri Karnem
                      </Copy>
                      <Copy style={[styles.shelfSubtitle, { color: p.cardMuted }]}>
                        Her kavramda 4 seviye bulunur. Doğru cevaplarla yükselir, zorlandığın alanları burada görürsün.
                      </Copy>
                    </View>
                    {totalAttempts > 0 && (
                      <View style={[styles.pointsPill, { backgroundColor: p.trackBg }]}>
                        <Copy style={[styles.pointsPillText, { color: p.accentInk }]}>
                          {totalCorrect} / {totalAttempts} doğru
                        </Copy>
                      </View>
                    )}
                  </View>

                  <View style={styles.masteryList}>
                    {masteryList.map((item) => {
                      const attempts = item.correct_count + item.wrong_count;
                      const meta = levelMeta(item.level);
                      const status = attempts === 0
                        ? 'Henüz denenmedi'
                        : item.wrong_count > item.correct_count
                          ? 'Pratik önerilir'
                          : item.level >= 3
                            ? 'Güçlü alan'
                            : 'Gelişiyor';
                      return (
                        <View
                          key={item.concept}
                          style={[styles.masteryRow, { backgroundColor: p.leaderRowBg, borderColor: p.line }]}
                        >
                          <View style={styles.masteryRowTop}>
                            <Copy style={[styles.masteryConcept, { color: p.cardInk }]}>
                              {CONCEPT_LABELS[item.concept]}
                            </Copy>
                            <View style={styles.masteryBadges}>
                              <View style={[styles.masteryStatusPill, { backgroundColor: p.trackBg }]}>
                                <Copy style={[styles.masteryStatusText, { color: p.cardMuted }]}>{status}</Copy>
                              </View>
                              <View style={[styles.masteryLevelPill, { backgroundColor: p.accent }]}>
                                <Copy style={[styles.masteryLevelText, { color: p.onAccent }]}>
                                  {`${meta.badge} · ${meta.label}`}
                                </Copy>
                              </View>
                            </View>
                          </View>

                          <View style={[styles.masteryBarTrack, { backgroundColor: p.trackBg }]}>
                            <View
                              style={[
                                styles.masteryBarFill,
                                { width: `${Math.round((item.level / 4) * 100)}%`, backgroundColor: p.accent },
                              ]}
                            />
                          </View>

                          {attempts > 0 && (
                            <Copy style={[styles.masteryStats, { color: p.cardMuted }]}>
                              {`${item.correct_count} doğru / ${attempts} deneme`}
                            </Copy>
                          )}
                        </View>
                      );
                    })}
                  </View>
                </View>
              )}

              <LessonTrack palette={tilePalette} ink={p.groundInk} muted={p.groundMuted} accent={p.accent} />
            </View>
          )}

          {tab === 'arsiv' && (
            <View style={styles.tabPanel}>
              <View style={styles.shelfHead}>
                <View style={styles.shelfTitles}>
                  <Copy accessibilityRole="header" style={[styles.sectionTitle, { color: p.groundInk }]}>
                    Tüm Kodlama Demoları
                  </Copy>
                  <Copy style={[styles.shelfSubtitle, { color: p.groundMuted }]}>
                    Python, JavaScript ve C için başlangıç dil önizlemeleri (JS ve C oyunları Faz 2 yol haritasında).
                  </Copy>
                </View>
                <Copy style={[styles.sectionMeta, { color: p.accent }]}>{filteredGames.length} örnek</Copy>
              </View>

              <View style={styles.filtersBlock}>
                <View style={styles.filterGroup}>
                  <Copy style={[styles.filterGroupLabel, { color: p.groundInk }]}>Dil</Copy>
                  <View style={styles.chipsRow}>
                    {LANGUAGES.map((lang) => {
                      const active = languageFilter === lang;
                      return (
                        <Action
                          key={lang}
                          accessibilityLabel={`Dil filtresi: ${lang}`}
                          onPress={() => setLanguageFilter(lang)}
                          focusColor={p.focus}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? p.accent : p.card,
                              borderColor: active ? p.accent : p.line,
                              borderBottomColor: active ? p.accentDepth : p.depth,
                            },
                          ]}
                          pressedStyle={styles.chipPressed}
                        >
                          <Copy style={[styles.chipLabel, { color: active ? p.onAccent : p.cardInk }]}>{lang}</Copy>
                        </Action>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.filterGroup}>
                  <Copy style={[styles.filterGroupLabel, { color: p.groundInk }]}>Kolaylık</Copy>
                  <View style={styles.chipsRow}>
                    {DIFFICULTIES.map((diff) => {
                      const active = difficultyFilter === diff;
                      return (
                        <Action
                          key={diff}
                          accessibilityLabel={`Zorluk filtresi: ${diff}`}
                          onPress={() => setDifficultyFilter(diff)}
                          focusColor={p.focus}
                          style={[
                            styles.chip,
                            {
                              backgroundColor: active ? p.accent : p.card,
                              borderColor: active ? p.accent : p.line,
                              borderBottomColor: active ? p.accentDepth : p.depth,
                            },
                          ]}
                          pressedStyle={styles.chipPressed}
                        >
                          <Copy style={[styles.chipLabel, { color: active ? p.onAccent : p.cardInk }]}>{diff}</Copy>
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
                  focusColor={p.focus}
                  style={[styles.recent, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}
                  pressedStyle={styles.chipPressed}
                >
                  <Feather name="clock" size={16} color={p.cardMuted} />
                  <Copy style={[styles.recentText, { color: p.cardMuted }]}>
                    Son baktığın demo: <Copy style={[styles.recentTitle, { color: p.cardInk }]}>{lastGame.title}</Copy>
                  </Copy>
                  <Feather name="chevron-right" size={17} color={p.accentInk} />
                </Action>
              )}

              {filteredGames.length === 0 ? (
                <View style={[styles.emptyBox, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                  <Copy style={[styles.emptyTitle, { color: p.cardInk }]}>Bu filtreye uygun örnek bulunamadı.</Copy>
                  <Action
                    onPress={() => {
                      setLanguageFilter('Tümü');
                      setDifficultyFilter('Hepsi');
                    }}
                    focusColor={p.accent}
                    style={[styles.resetButton, { backgroundColor: p.accent, borderColor: p.accent, borderBottomColor: p.accentDepth }]}
                    pressedStyle={styles.primaryCtaPressed}
                  >
                    <Copy style={[styles.resetLabel, { color: p.onAccent }]}>Tüm oyunları göster</Copy>
                  </Action>
                </View>
              ) : (
                <View style={styles.gallery}>
                  {filteredGames.map((game) => (
                    <GameTile
                      palette={tilePalette}
                      key={game.id}
                      label={`${game.title}, ${game.language}, ${game.difficulty}. Demoyu aç, ${game.concept}`}
                      title={game.title}
                      topic={game.language + ' · ' + game.concept}
                      art={game.image as number}
                      tint={colors[game.tint]}
                      completed={session.completed_game_ids.includes(game.id)}
                      width={tileWidth(width)}
                      onPress={() => router.push({ pathname: '/oyun/[id]', params: { id: game.id } })}
                    />
                  ))}
                </View>
              )}
            </View>
          )}
          {tab === 'siralama' && (
            <View style={styles.tabPanel}>
              <View style={styles.shelfHead}>
                <View style={styles.shelfTitles}>
                  <Copy accessibilityRole="header" style={[styles.sectionTitle, { color: p.groundInk }]}>
                    Sınıf Sıralaması
                  </Copy>
                  <Copy style={[styles.shelfSubtitle, { color: p.groundMuted }]}>
                    Oyunları tamamla, doğru cevaplarla puan topla ve sınıfında yüksel.
                  </Copy>
                </View>
                <Action
                  accessibilityLabel="Sınıfına Katıl veya QR Göster"
                  focusColor={p.focus}
                  onPress={() => router.push('/sinif')}
                  style={[styles.jumpButton, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}
                  pressedStyle={styles.chipPressed}
                >
                  <Feather name="users" size={16} color={p.accentInk} />
                  <Copy style={[styles.jumpLink, { color: p.cardInk }]}>
                    {session.class_code ? 'Sınıf & QR' : 'Sınıfına Katıl'}
                  </Copy>
                </Action>
              </View>

              {session.auth_mode !== 'member' || !leaderboard ? (
                <View style={[styles.emptyBox, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                  <Feather name="award" size={28} color={p.accentInk} />
                  <Copy style={[styles.emptyTitle, { color: p.cardInk, textAlign: 'center' }]}>
                    {session.auth_mode !== 'member'
                      ? 'Sınıf sıralamasına katılmak için oyuncu hesabınla giriş yap.'
                      : 'Henüz bir sınıfa katılmadın. QR kod okut veya sınıf kodunu gir!'}
                  </Copy>
                  <Action
                    accessibilityLabel={session.auth_mode !== 'member' ? 'Giriş Yap' : 'Sınıfına Katıl'}
                    onPress={() => router.push(session.auth_mode !== 'member' ? '/giris' : '/sinif')}
                    focusColor={p.focus}
                    style={[styles.resetButton, { backgroundColor: p.accent, borderColor: p.accent, borderBottomColor: p.accentDepth }]}
                    pressedStyle={styles.primaryCtaPressed}
                  >
                    <Copy style={[styles.resetLabel, { color: p.onAccent }]}>
                      {session.auth_mode !== 'member' ? 'Giriş Yap' : 'Sınıfına Katıl'}
                    </Copy>
                  </Action>
                </View>
              ) : (
                <View style={[styles.leaderCard, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                  <View style={styles.leaderHead}>
                    <View>
                      <Copy style={[styles.leaderClassName, { color: p.cardInk }]}>{leaderboard.class_name}</Copy>
                      <Copy style={[styles.leaderClassCode, { color: p.cardMuted }]}>
                        Sınıf Kodu: {leaderboard.class_code}
                      </Copy>
                    </View>
                    <View style={[styles.pointsPill, { backgroundColor: p.trackBg }]}>
                      <Copy style={[styles.pointsPillText, { color: p.accentInk }]}>Senin Puanın: {session.user_points} p</Copy>
                    </View>
                  </View>

                  <View style={styles.leaderRows}>
                    {leaderboard.entries.map((entry) => (
                      <View
                        key={`${entry.rank}-${entry.username}`}
                        style={[
                          styles.leaderRow,
                          { backgroundColor: entry.is_self ? p.selfRow : p.leaderRowBg, borderColor: entry.is_self ? p.accent : p.line },
                        ]}
                      >
                        <View style={[
                          styles.rankBadge,
                          { backgroundColor: entry.rank === 1 ? p.accent : p.trackBg },
                        ]}>
                          <Copy style={[styles.rankText, { color: entry.rank === 1 ? p.onAccent : p.cardInk }]}>
                            {entry.rank}
                          </Copy>
                        </View>
                        <Copy style={[styles.leaderName, { color: p.cardInk }]}>
                          {entry.username}{entry.is_self ? ' (Sen)' : ''}
                        </Copy>
                        <Copy style={[styles.leaderPoints, { color: entry.rank === 1 || entry.is_self ? p.accentInk : p.cardInk }]}>
                          {entry.points} p
                        </Copy>
                      </View>
                    ))}
                  </View>

                  <Copy style={[styles.offlineNotice, { color: p.cardMuted }]}>
                    Çevrimdışı gizlilik modu: Demo sınıfı verileri cihazında yerel SQLite veritabanında tutulur; dış sunucuya kişisel veri gönderilmez.
                  </Copy>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal
        visible={pendingGame !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingGame(null)}
      >
        <View style={[styles.diffOverlay, { backgroundColor: p.backdrop }]}>
          <View style={[styles.diffDialog, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
            <View style={styles.diffHead}>
              <View style={styles.diffTitleWrap}>
                <Copy accessibilityRole="header" style={[styles.diffTitle, { color: p.cardInk }]}>
                  {pendingGame?.title ?? ''}
                </Copy>
                <Copy style={[styles.diffSubtitle, { color: p.cardMuted }]}>
                  Kod sorularının zorluk seviyesini seç
                </Copy>
              </View>
              <Action
                accessibilityLabel="Zorluk seçimini kapat"
                focusColor={p.focus}
                onPress={() => setPendingGame(null)}
                style={[styles.diffClose, { backgroundColor: p.trackBg, borderColor: p.line }]}
              >
                <Feather name="x" size={18} color={p.cardInk} />
              </Action>
            </View>

            <View style={styles.diffList}>
              {(['kolay', 'orta', 'zor'] as const).map((diffId: GameDifficulty) => {
                const info = difficultyMeta(diffId);
                const recommended = diffId === 'kolay';
                return (
                  <Action
                    key={diffId}
                    accessibilityLabel={`${info.label} zorlukta başlat, ${info.short}`}
                    focusColor={p.focus}
                    onPress={() => {
                      const target = pendingGame?.route;
                      setPendingGame(null);
                      if (target) {
                        router.push(`${target}?zorluk=${diffId}` as never);
                      }
                    }}
                    pressedStyle={styles.chipPressed}
                    style={[
                      styles.diffOption,
                      {
                        backgroundColor: recommended ? p.selfRow : p.trackBg,
                        borderColor: recommended ? p.accent : p.line,
                        borderBottomColor: recommended ? p.accentDepth : p.depth,
                      },
                    ]}
                  >
                    <View style={styles.diffOptionMain}>
                      <View style={styles.diffOptionTop}>
                        <Copy style={[styles.diffOptionTitle, { color: p.cardInk }]}>{info.label}</Copy>
                        {recommended && (
                          <View style={[styles.diffBadge, { backgroundColor: p.accent }]}>
                            <Copy style={[styles.diffBadgeText, { color: p.onAccent }]}>Önerilen</Copy>
                          </View>
                        )}
                      </View>
                      <Copy style={[styles.diffOptionDesc, { color: p.cardMuted }]}>{info.desc}</Copy>
                    </View>
                    <View style={[styles.diffPoints, { backgroundColor: recommended ? p.accent : p.card }]}>
                      <Copy style={[styles.diffPointsText, { color: recommended ? p.onAccent : p.accentInk }]}>
                        {info.pointsLabel}
                      </Copy>
                    </View>
                  </Action>
                );
              })}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingBottom: 44, flexGrow: 1 },
  container: { width: '100%', maxWidth: 980, alignSelf: 'center' },
  header: {
    minHeight: 78,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  headerRight: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  sessionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },
  sessionText: { fontFamily: fonts.bold, fontSize: 14 },
  pointsPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pointsPillText: { fontFamily: fonts.black, fontSize: 12, fontVariant: ['tabular-nums'] },
  sessionAction: { minHeight: 36, paddingLeft: 6, justifyContent: 'center' },
  sessionActionText: { fontFamily: fonts.extraBold, fontSize: 13 },
  help: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 2,
    marginBottom: 18,
  },
  tabBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    maxWidth: '100%',
    gap: 6,
    padding: 5,
    borderRadius: 16,
    borderWidth: 1.5,
    borderBottomWidth: 4,
  },
  tabItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 11,
  },
  tabPressed: { opacity: 0.9, transform: [{ translateY: 1 }] },
  tabLabel: { fontFamily: fonts.extraBold, fontSize: 14 },
  tabCount: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabCountText: { fontFamily: fonts.black, fontSize: 11, fontVariant: ['tabular-nums'] },
  tabPanel: { gap: 24 },
  hero: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
    padding: 22,
    borderRadius: 22,
    borderWidth: 1.5,
    borderBottomWidth: 5,
  },
  heroCompact: { padding: 16, gap: 14 },
  heroMain: { flex: 1, minWidth: 210, gap: 10 },
  title: { fontFamily: fonts.black, fontSize: 32, lineHeight: 38, letterSpacing: -0.7 },
  wideTitle: { fontSize: 40, lineHeight: 46 },
  subtitle: { fontSize: 16, lineHeight: 23, maxWidth: 540 },
  progressBlock: { gap: 6, marginTop: 2, maxWidth: 420 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  progressText: { fontFamily: fonts.bold, fontSize: 13 },
  progressCount: { fontFamily: fonts.extraBold, fontSize: 13, fontVariant: ['tabular-nums'] },
  progressTrack: { height: 10, borderRadius: 999, borderWidth: 1, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 4,
  },
  primaryCtaPressed: { borderBottomWidth: 2, transform: [{ translateY: 2 }], opacity: 0.96 },
  primaryCtaLabel: { fontFamily: fonts.black, fontSize: 14 },
  jumpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 4,
  },
  jumpLink: { fontFamily: fonts.extraBold, fontSize: 14 },
  heroBuddy: { position: 'relative', alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: 6 },
  heroBuddyCompact: { alignSelf: 'center' },
  buddyShadow: { position: 'absolute', bottom: 4, width: '72%', height: 10, borderRadius: 999 },
  shelf: { gap: 10 },
  shelfHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    columnGap: 12,
    rowGap: 4,
  },
  shelfTitles: { gap: 2, flex: 1, minWidth: 200 },
  sectionTitle: { fontFamily: fonts.black, fontSize: 23, lineHeight: 28 },
  shelfSubtitle: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  sectionMeta: { fontFamily: fonts.extraBold, fontSize: 14, fontVariant: ['tabular-nums'] },
  shelfTrack: { flexDirection: 'row', gap: 12, paddingVertical: 4, paddingRight: 4 },
  filtersBlock: { gap: 12 },
  filterGroup: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 },
  filterGroupLabel: { fontFamily: fonts.extraBold, fontSize: 14, minWidth: 68 },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipPressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }], opacity: 0.96 },
  chipLabel: { fontFamily: fonts.extraBold, fontSize: 14 },
  recent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 3,
    alignSelf: 'flex-start',
  },
  recentText: { fontSize: 14, lineHeight: 20 },
  recentTitle: { fontFamily: fonts.bold, fontSize: 14 },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '1.3%', rowGap: 14 },
  emptyBox: {
    borderWidth: 1.5,
    borderBottomWidth: 4,
    borderRadius: 18,
    padding: 28,
    alignItems: 'center',
    gap: 14,
  },
  emptyTitle: { fontFamily: fonts.bold, fontSize: 16 },
  resetButton: {
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: 14,
    borderWidth: 1.5,
    borderBottomWidth: 4,
  },
  resetLabel: { fontFamily: fonts.black, fontSize: 14 },
  leaderCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1.5,
    borderBottomWidth: 5,
    gap: 14,
  },
  leaderHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  leaderClassName: { fontFamily: fonts.black, fontSize: 20, lineHeight: 25 },
  leaderClassCode: { fontFamily: fonts.bold, fontSize: 13 },
  leaderRows: { gap: 8 },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  rankBadge: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontFamily: fonts.black, fontSize: 14, fontVariant: ['tabular-nums'] },
  leaderName: { flex: 1, fontFamily: fonts.extraBold, fontSize: 15 },
  leaderPoints: { fontFamily: fonts.black, fontSize: 15, fontVariant: ['tabular-nums'] },
  diffOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  diffDialog: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 22,
    borderWidth: 1.5,
    borderBottomWidth: 5,
    padding: 20,
    gap: 14,
  },
  diffHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  diffTitleWrap: { flex: 1, gap: 2 },
  diffTitle: { fontFamily: fonts.black, fontSize: 23, lineHeight: 28 },
  diffSubtitle: { fontSize: 14, lineHeight: 20 },
  diffClose: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  diffList: { gap: 10 },
  diffOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 13,
    borderRadius: 16,
    borderWidth: 1.5,
    borderBottomWidth: 4,
  },
  diffOptionMain: { flex: 1, gap: 3 },
  diffOptionTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diffOptionTitle: { fontFamily: fonts.black, fontSize: 17 },
  diffBadge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  diffBadgeText: { fontFamily: fonts.black, fontSize: 11 },
  diffOptionDesc: { fontSize: 13, lineHeight: 18 },
  diffPoints: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, flexShrink: 0 },
  diffPointsText: { fontFamily: fonts.black, fontSize: 13, fontVariant: ['tabular-nums'] },
  masteryCard: {
    padding: 18,
    borderRadius: 20,
    borderWidth: 1.5,
    borderBottomWidth: 5,
    gap: 14,
  },
  masteryHead: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  masteryList: { gap: 10 },
  masteryRow: {
    borderRadius: 14,
    borderWidth: 1.5,
    padding: 12,
    gap: 8,
  },
  masteryRowTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  masteryConcept: { fontFamily: fonts.extraBold, fontSize: 15 },
  masteryBadges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  masteryStatusPill: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  masteryStatusText: { fontFamily: fonts.bold, fontSize: 11.5 },
  masteryLevelPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  masteryLevelText: { fontFamily: fonts.black, fontSize: 11.5 },
  masteryBarTrack: { height: 8, borderRadius: 999, overflow: 'hidden' },
  masteryBarFill: { height: '100%', borderRadius: 999 },
  masteryStats: { fontFamily: fonts.bold, fontSize: 12 },
  offlineNotice: { fontFamily: fonts.bold, fontSize: 12, lineHeight: 17 },
  modelStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  modelCard: {
    flexGrow: 1,
    flexBasis: 260,
    padding: 15,
    borderRadius: 18,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    gap: 8,
    justifyContent: 'space-between',
  },
  modelHead: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  modelTitle: { fontFamily: fonts.extraBold, fontSize: 15, flexShrink: 1 },
  modelBody: { fontSize: 13.5, lineHeight: 19 },
  modelBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderBottomWidth: 3,
  },
  modelBtnText: { fontFamily: fonts.extraBold, fontSize: 13 },
});
