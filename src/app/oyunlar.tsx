import { useEffect, useRef, useState, type ComponentRef } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Modal, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useReducedLessonMotion } from '../components/LessonIntro';
import { LessonTrack } from '../components/LessonTrack';
import { SiteFooter } from '../components/SiteFooter';
import { StoreHome } from '../components/StoreHome';
import { ThemeToggle } from '../components/ThemeToggle';
import { Action, Copy, ErrorMessage, Wordmark } from '../components/ui';
import { DIFFICULTY_GAMES, galleryByRoute, type GalleryRoute } from '../data/gallery';
import { lessonIds, type LessonId } from '../data/lessonIds';
import { lessons } from '../data/lessons';
import {
  DANCE_GAME_ID,
  FARM_GAME_ID,
  TREASURE_GAME_ID,
  type ClassLeaderboard,
  type ConceptMastery,
} from '../data/storage';
import { CONCEPT_LABELS, difficultyMeta, levelMeta, type GameDifficulty } from '../data/questionBank';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useAppTheme, type AppPalette } from '../ThemeProvider';

/** Anasayfanın renk adlarını aktif temanın renklerine bağlar. */
function homePalette(t: AppPalette) {
  return {
    ground: t.page,
    stage: t.hero,
    card: t.surface,
    line: t.line,
    depth: t.depth,
    trackBg: t.track,
    secondaryBtn: t.secondary,
    selfRow: t.selected,
    leaderRowBg: t.row,
    backdrop: t.backdrop,
    accent: t.accent,
    accentDepth: t.accentDepth,
    accentInk: t.accentInk,
    onAccent: t.onAccent,
    focus: t.focus,
    groundInk: t.ink,
    groundMuted: t.muted,
    cardInk: t.ink,
    cardMuted: t.muted,
    progress: t.success,
    pointsBg: t.highlightSoft,
    pointsInk: t.highlightInk,
    tabCountActive: t.tabCountActive,
    shadowOpacity: t.shadowOpacity,
  };
}

type StoreTab = 'vitrin' | 'rota' | 'siralama';

function openLesson(id: LessonId) {
  if (id === 'ilk-kod') router.push({ pathname: '/hazine-avcisi', params: { lesson: id } });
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
  const [pendingGame, setPendingGame] = useState<{ route: GalleryRoute; title: string } | null>(null);
  const [leaderboard, setLeaderboard] = useState<ClassLeaderboard | null>(null);
  const [masteryList, setMasteryList] = useState<ConceptMastery[]>([]);
  const [error, setError] = useState('');
  const { session, logout, getLeaderboard, getAllConceptMastery } = useSession();
  const { palette: theme } = useAppTheme();
  const p = homePalette(theme);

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
    frame: theme.tileFrame,
    frameLine: theme.tileFrameLine,
    thumb: theme.tints.sky,
  };
  const brandPalette = {
    ink: p.groundInk,
    accent: p.accent,
    onAccent: p.onAccent,
  };

  const treasureCompleted = session.completed_game_ids.includes(TREASURE_GAME_ID);
  const farmCompleted = session.completed_game_ids.includes(FARM_GAME_ID);
  const danceCompleted = session.completed_game_ids.includes(DANCE_GAME_ID);
  const doneLessons = session.completed_lesson_ids;
  const nextLesson = lessonIds.find((id) => !doneLessons.includes(id));
  const pad = Math.round(Math.min(72, Math.max(16, width * 0.04)));
  const wideHeader = width >= 900;
  const [homeY, setHomeY] = useState(0);

  const completion: Partial<Record<GalleryRoute, boolean>> = {
    '/hazine-avcisi': treasureCompleted, '/dans-kombosu': danceCompleted, '/hayvan-ciftligi': farmCompleted,
  };
  const isRouteCompleted = (route: GalleryRoute) =>
    completion[route] ?? session.completed_game_ids.includes(route.slice(1));

  const totalCorrect = masteryList.reduce((sum, item) => sum + item.correct_count, 0);
  const totalAttempts = masteryList.reduce((sum, item) => sum + item.correct_count + item.wrong_count, 0);

  const heroPrimaryLabel = nextLesson
    ? `Sıradaki ders: ${lessons[nextLesson].title}`
    : 'Oynamaya devam et';

  function handleHeroPlay() {
    if (nextLesson) openLesson(nextLesson);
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


  function openGame(route: GalleryRoute) {
    if (DIFFICULTY_GAMES.has(route)) setPendingGame({ route, title: galleryByRoute[route][1] });
    else router.push(route);
  }

  const tabs = [
    ['vitrin', 'Ana Sayfa', 'home'],
    ['rota', 'Dersler', 'book-open'],
    ['siralama', 'Sıralama', 'award'],
  ] as const;

  const nav = (
    <View style={[styles.nav, !wideHeader && styles.navCompact]} accessibilityRole="tablist">
      {tabs.map(([id, label, icon]) => {
        const active = tab === id;
        return (
          <Action
            key={id}
            accessibilityLabel={`${label} sekmesi`}
            aria-selected={active}
            accessibilityState={{ selected: active }}
            focusColor={p.focus}
            onPress={() => {
              setTab(id);
              scroll.current?.scrollTo({ y: 0, animated: false });
            }}
            style={[styles.navItem, !wideHeader && styles.navItemCompact, { borderBottomColor: active ? p.accent : 'transparent' }]}
          >
            <Feather name={icon} size={16} color={active ? p.accentInk : p.cardMuted} />
            <Copy style={[styles.navLabel, { color: active ? p.cardInk : p.cardMuted }]}>{label}</Copy>
          </Action>
        );
      })}
    </View>
  );

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: p.ground }]} testID="galeri-paleti">
      <StatusBar style={theme.statusBar} />
      <ScrollView ref={scroll} contentContainerStyle={styles.scroll} stickyHeaderIndices={[0]}>
        <View style={[styles.headerBar, { backgroundColor: p.card, borderBottomColor: p.line, paddingHorizontal: pad }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Action focusColor={p.focus} accessibilityLabel="Giriş sayfasına dön" onPress={() => router.replace('/')}>
                <Wordmark small palette={brandPalette} />
              </Action>
              {wideHeader && nav}
            </View>
              <View style={styles.headerRight}>
                {session.auth_mode === 'member' && session.user_name ? (
                  <View style={[styles.sessionChip, { backgroundColor: p.card, borderColor: p.line, borderBottomColor: p.depth }]}>
                    <Feather name="user" size={15} color={p.accentInk} />
                    <Copy style={[styles.sessionText, { color: p.cardInk }]}>{session.user_name}</Copy>
                    <View style={[styles.pointsPill, { backgroundColor: p.pointsBg }]}>
                      <Copy style={[styles.pointsPillText, { color: p.pointsInk }]}>{session.user_points} p</Copy>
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
                    effect="button"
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
                  effect="button"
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
                  effect="button"
                  pressedStyle={styles.chipPressed}
                >
                  <Feather name="help-circle" size={22} color={p.cardInk} />
                </Action>
  
                <ThemeToggle />
              </View>
            </View>
          {!wideHeader && nav}
        </View>

        <View>
          {!!error && <View style={{ paddingHorizontal: pad, paddingTop: 12 }}><ErrorMessage message={error} /></View>}

          {tab === 'vitrin' && (
            <View onLayout={(event) => setHomeY(event.nativeEvent.layout.y)}>
              <StoreHome
                theme={theme}
                width={width}
                pad={pad}
                reduced={reduced}
                member={session.auth_mode === 'member'}
                userName={session.user_name}
                doneLessons={doneLessons.length}
                totalLessons={lessonIds.length}
                heroPrimaryLabel={heroPrimaryLabel}
                onHeroPlay={handleHeroPlay}
                onOpenLessons={openRouteTab}
                onOpenGame={openGame}
                isCompleted={isRouteCompleted}
                onJump={(y) => scroll.current?.scrollTo({ y: homeY + y, animated: !reduced })}
              />
            </View>
          )}

          <View style={{ paddingHorizontal: pad }}>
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
                      <View style={[styles.pointsPill, { backgroundColor: p.pointsBg }]}>
                        <Copy style={[styles.pointsPillText, { color: p.pointsInk }]}>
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
                                { width: `${Math.round((item.level / 4) * 100)}%`, backgroundColor: p.progress },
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
                  effect="button"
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
                    effect="button"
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
                    <View style={[styles.pointsPill, { backgroundColor: p.pointsBg }]}>
                      <Copy style={[styles.pointsPillText, { color: p.pointsInk }]}>Senin Puanın: {session.user_points} p</Copy>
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
        </View>

        <SiteFooter pad={pad} width={width} />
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
                effect="button"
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
                    effect="button"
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
  scroll: { flexGrow: 1 },
  headerBar: { borderBottomWidth: 1, zIndex: 10 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 36, flexShrink: 1 },
  nav: { flexDirection: 'row', alignItems: 'stretch', gap: 6, alignSelf: 'stretch' },
  navCompact: { marginTop: -4, marginBottom: 0 },
  navItemCompact: { minHeight: 50 },
  navItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 68,
    paddingTop: 3,
    paddingHorizontal: 12,
    borderBottomWidth: 3,
    borderRadius: 0,
  },
  navLabel: { fontFamily: fonts.black, fontSize: 15 },
  header: {
    minHeight: 68,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    alignContent: 'center',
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
  tabPanel: { gap: 24, paddingTop: 36 },
  primaryCtaPressed: { borderBottomWidth: 2, transform: [{ translateY: 2 }], opacity: 0.96 },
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
  chipPressed: { borderBottomWidth: 1, transform: [{ translateY: 2 }], opacity: 0.96 },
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
});
