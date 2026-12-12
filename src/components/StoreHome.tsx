import { useState, type ReactNode } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from 'react-native';
import { BuddySprite } from './BuddySprite';
import { Action, Copy } from './ui';
import {
  conceptColumns,
  DIFFICULTY_GAMES,
  featuredRoutes,
  gallery,
  galleryByRoute,
  gameBlurb,
  quickPlays,
  shelves,
  type GalleryRoute,
} from '../data/gallery';
import { fonts } from '../theme';
import type { AppPalette } from '../ThemeProvider';

/** Web'de öne çıkan resmin büyümesi yumuşak olsun. */
const zoomTransition = (Platform.OS === 'web'
  ? { transitionProperty: 'transform', transitionDuration: '350ms', transitionTimingFunction: 'cubic-bezier(0.2, 0.8, 0.2, 1)' }
  : {}) as ViewStyle;

const heroArt = require('../../assets/hero/forest.jpg');

/** "Bir oyun seç" listesinde bir sayfada gösterilen en fazla oyun sayısı. */
const CATALOG_PAGE_SIZE = 7;

/** Afişin koyu katmanı üstündeki yazılar her iki temada da açık renktir. */
const onHero = { ink: '#FFFFFF', muted: 'rgba(241, 245, 249, 0.86)', line: 'rgba(255, 255, 255, 0.28)' };

type Props = {
  theme: AppPalette;
  width: number;
  pad: number;
  reduced: boolean;
  member: boolean;
  userName?: string | null;
  doneLessons: number;
  totalLessons: number;
  heroPrimaryLabel: string;
  onHeroPlay: () => void;
  onOpenLessons: () => void;
  onOpenGame: (route: GalleryRoute) => void;
  isCompleted: (route: GalleryRoute) => boolean;
  /** Bu bileşenin içindeki bir y konumuna kaydırır. */
  onJump: (y: number) => void;
};

function splitTopic(topic: string) {
  const sep = topic.indexOf(' · ');
  return sep >= 0 ? { lang: topic.slice(0, sep), concept: topic.slice(sep + 3) } : { lang: undefined, concept: topic };
}

/** Oyun resmini kapak gibi gösterir; saydam resimleri tonlu bir zemine ortalar. */
function Art({ route, theme, inset = 10 }: { route: GalleryRoute; theme: AppPalette; inset?: number }) {
  const [, , , , art, tint, contain] = galleryByRoute[route];
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: contain ? theme.tints[tint] : theme.tints.neutral }]}>
      <Image
        source={art}
        accessible={false}
        contentFit={contain ? 'contain' : 'cover'}
        style={contain ? [StyleSheet.absoluteFill, { margin: inset }] : StyleSheet.absoluteFill}
      />
    </View>
  );
}

function SectionHead({ title, subtitle, theme, right }: {
  title: string; subtitle?: string; theme: AppPalette; right?: ReactNode;
}) {
  return (
    <View style={styles.sectionHead}>
      <View style={styles.sectionTitles}>
        <Copy accessibilityRole="header" style={[styles.sectionTitle, { color: theme.ink }]}>{title}</Copy>
        {subtitle ? <Copy style={[styles.sectionSubtitle, { color: theme.muted }]}>{subtitle}</Copy> : null}
      </View>
      {right}
    </View>
  );
}

export function StoreHome(props: Props) {
  const {
    theme, width, pad, reduced, member, userName, doneLessons, totalLessons,
    heroPrimaryLabel, onHeroPlay, onOpenLessons, onOpenGame, isCompleted, onJump,
  } = props;
  const contentWidth = width - pad * 2;
  const wide = contentWidth >= 860;
  const [featured, setFeatured] = useState(0);
  const [featuredHover, setFeaturedHover] = useState(false);
  const [featuredPress, setFeaturedPress] = useState(false);
  const [openColumns, setOpenColumns] = useState<string[]>([]);
  const [catalogTab, setCatalogTab] = useState('all');
  const [catalogPage, setCatalogPage] = useState(0);
  const [catalogY, setCatalogY] = useState(0);
  const [heroMeasured, setHeroMeasured] = useState(0);

  const ratio = Math.min(1, doneLessons / totalLessons);
  const showProgress = member || doneLessons > 0;
  const heroHeight = Math.round(Math.min(540, Math.max(380, width * 0.34)));

  const featuredRoute = featuredRoutes[featured];
  const [, featuredTitle, , featuredTopic] = galleryByRoute[featuredRoute];
  const moveFeatured = (step: number) =>
    setFeatured((current) => (current + step + featuredRoutes.length) % featuredRoutes.length);

  const columnCount = contentWidth >= 1150 ? 6 : contentWidth >= 560 ? 3 : 2;
  const columnWidth = (contentWidth - 14 * (columnCount - 1)) / columnCount;

  const quickCount = contentWidth >= 1050 ? 5 : contentWidth >= 760 ? 4 : contentWidth >= 500 ? 3 : 2;
  const quickWidth = (contentWidth - 14 * (quickCount - 1)) / quickCount - (quickCount < quickPlays.length ? 18 : 0);

  const panelWidth = wide ? (contentWidth - 20) / 2 : contentWidth;
  const panelTileWidth = Math.floor((panelWidth - 36 - 12) / 2);

  const catalogTabs = [
    { id: 'all', title: 'Tümü', routes: gallery.map((item) => item[0]) as readonly GalleryRoute[] },
    ...shelves.map((shelf) => ({ id: shelf.id, title: shelf.title, routes: shelf.routes })),
  ];
  const catalog = catalogTabs.find((item) => item.id === catalogTab) ?? catalogTabs[0];
  // Her oyun listede yalnızca bir kez yer alır; liste CATALOG_PAGE_SIZE'lık sayfalara bölünür.
  const catalogRoutes = Array.from(new Set(catalog.routes));
  const pageCount = Math.max(1, Math.ceil(catalogRoutes.length / CATALOG_PAGE_SIZE));
  const page = Math.min(catalogPage, pageCount - 1);
  const pageRoutes = catalogRoutes.slice(page * CATALOG_PAGE_SIZE, (page + 1) * CATALOG_PAGE_SIZE);
  const rowColumns = contentWidth >= 1000 ? 2 : 1;
  const rowWidth = rowColumns === 2 ? Math.floor((contentWidth - 16) / 2) : contentWidth;
  const narrow = contentWidth < 560;

  function selectCatalog(id: string) {
    setCatalogTab(id);
    setCatalogPage(0);
  }

  function showCatalog(id: string) {
    selectCatalog(id);
    onJump(heroMeasured + catalogY - 12);
  }

  const openLabel = (route: GalleryRoute) => `${galleryByRoute[route][1]} oyununu aç`;

  return (
    <View>
      {/* Karşılama afişi */}
      <View style={[styles.hero, { minHeight: heroHeight, paddingHorizontal: pad }]} testID="welcome-banner"
        onLayout={(event: LayoutChangeEvent) => setHeroMeasured(event.nativeEvent.layout.height)}
      >
        <Image source={heroArt} accessible={false} contentFit="cover" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, wide ? styles.heroShadeWide : styles.heroShadeNarrow]} />


        <View style={[styles.heroInner, wide && styles.heroInnerWide]}>
          <View style={styles.heroText}>
            <View style={[styles.eyebrow, { backgroundColor: theme.ribbon }]}>
              <Feather name={member ? 'star' : 'gift'} size={13} color={theme.onRibbon} />
              <Copy style={[styles.eyebrowText, { color: theme.onRibbon }]}>
                {member ? 'Oyuncu hesabın açık' : 'Ücretsiz · 8–12 yaş'}
              </Copy>
            </View>

            <Copy
              accessibilityRole="header"
              style={[styles.heroTitle, width >= 900 && styles.heroTitleWide, { color: onHero.ink }]}
            >
              {member ? `Tekrar hoş geldin, ${userName ?? 'kodcu'}!` : 'Kodlamayı oynayarak öğren!'}
            </Copy>
            <Copy style={[styles.heroBody, { color: onHero.muted }]}>
              {member
                ? 'Kaldığın yerden devam et. Sıradaki dersin ve yeni oyunlar seni bekliyor.'
                : `${gallery.length} oyun ve adım adım Python dersleriyle kod yazmayı keşfet. Ücretsiz kayıt ol; puanların, rozetlerin ve ilerlemen hep seninle kalsın.`}
            </Copy>

            {!member && (
              <View style={styles.perks}>
                {['İlerlemen kaydedilir', 'Sınıf sıralamasına katıl', 'Beceri karneni gör'].map((perk) => (
                  <View key={perk} style={styles.perk}>
                    <Feather name="check-circle" size={16} color={theme.ribbon} />
                    <Copy style={[styles.perkText, { color: onHero.ink }]}>{perk}</Copy>
                  </View>
                ))}
              </View>
            )}

            {showProgress && (
              <View style={styles.progressBlock}>
                <View style={styles.progressLabels}>
                  <Copy style={[styles.progressText, { color: onHero.muted }]}>Ders ilerlemen</Copy>
                  <Copy style={[styles.progressText, { color: onHero.ink }]}>{doneLessons} / {totalLessons} ders</Copy>
                </View>
                <View
                  style={[styles.progressTrack, { borderColor: onHero.line }]}
                  accessible
                  accessibilityLabel={`${totalLessons} dersten ${doneLessons} tanesi tamamlandı`}
                >
                  <View style={[styles.progressFill, { width: `${Math.round(ratio * 100)}%`, backgroundColor: theme.success }]} />
                </View>
              </View>
            )}

            <View style={styles.heroActions}>
              {member ? (
                <Action
                  accessibilityLabel={heroPrimaryLabel}
                  focusColor={onHero.ink}
                  onPress={onHeroPlay}
                  effect="button"
                  style={[styles.heroPrimary, { backgroundColor: theme.heroButton, borderBottomColor: theme.heroButtonDepth }]}
                >
                  <Feather name="play" size={18} color={theme.onHeroButton} />
                  <Copy style={[styles.heroPrimaryText, { color: theme.onHeroButton }]}>{heroPrimaryLabel}</Copy>
                </Action>
              ) : (
                <Action
                  accessibilityLabel="Ücretsiz kayıt ol"
                  focusColor={onHero.ink}
                  onPress={() => router.push('/giris')}
                  effect="button"
                  style={[styles.heroPrimary, { backgroundColor: theme.heroButton, borderBottomColor: theme.heroButtonDepth }]}
                >
                  <Feather name="user-plus" size={18} color={theme.onHeroButton} />
                  <Copy style={[styles.heroPrimaryText, { color: theme.onHeroButton }]}>Ücretsiz kayıt ol</Copy>
                </Action>
              )}
              <Action
                accessibilityLabel="Derslere git"
                focusColor={onHero.ink}
                onPress={onOpenLessons}
                effect="button"
                style={styles.heroSecondary}
              >
                <Feather name="book-open" size={17} color={onHero.ink} />
                <Copy style={[styles.heroSecondaryText, { color: onHero.ink }]}>Derslere git</Copy>
              </Action>
            </View>

            {!member && (
              <Action
                accessibilityLabel="Zaten hesabın var mı? Oturum aç"
                focusColor={onHero.ink}
                onPress={() => router.push('/giris')}
                style={styles.heroLink}
              >
                <Copy style={[styles.heroLinkText, { color: onHero.muted }]}>
                  Zaten hesabın var mı? <Copy style={[styles.heroLinkStrong, { color: onHero.ink }]}>Oturum aç</Copy>
                </Copy>
              </Action>
            )}
          </View>

          {width >= 900 && (
            <View style={styles.heroStage} aria-hidden>
              <View style={styles.buddySpot}>
                <BuddySprite size={width >= 1300 ? 270 : 220} wearHat motion={reduced ? undefined : 'greet'} label="Kapibara Buddy" />
              </View>
              <View style={styles.codeCard}>
                <View style={styles.codeHead}>
                  <Copy style={styles.codeFile}>kapibara.py</Copy>
                  <View style={[styles.codeRun, { backgroundColor: theme.heroButton }]}>
                    <Feather name="play" size={11} color={theme.onHeroButton} />
                    <Copy style={[styles.codeRunText, { color: theme.onHeroButton }]}>Çalıştır</Copy>
                  </View>
                </View>
                <Copy style={styles.code}>
                  <Copy style={[styles.code, styles.codeKeyword]}>for</Copy> adim <Copy style={[styles.code, styles.codeKeyword]}>in</Copy> range(<Copy style={[styles.code, styles.codeNumber]}>3</Copy>):{'\n'}
                  {'    '}ileri_git(<Copy style={[styles.code, styles.codeNumber]}>2</Copy>){'\n'}
                  print(<Copy style={[styles.code, styles.codeString]}>&quot;Bitti!&quot;</Copy>)
                </Copy>
              </View>
            </View>
          )}
        </View>
      </View>

      <View style={[styles.body, { paddingHorizontal: pad }]}>
        {/* Öne çıkanlar */}
        <View style={styles.section}>
          <SectionHead title="Öne çıkanlar" subtitle="Bu hafta en çok oynananlar" theme={theme} />
          <View style={styles.featuredWrap}>
            <View
              style={[
                styles.featured,
                wide && styles.featuredWide,
                { backgroundColor: theme.surface, borderColor: theme.line, borderBottomColor: theme.depth },
              ]}
            >
              <Action
                accessibilityLabel={openLabel(featuredRoute)}
                focusColor={theme.focus}
                onPress={() => onOpenGame(featuredRoute)}
                effect="none"
                onHoverIn={() => setFeaturedHover(true)}
                onHoverOut={() => setFeaturedHover(false)}
                onPressIn={() => setFeaturedPress(true)}
                onPressOut={() => setFeaturedPress(false)}
                style={[styles.featuredArt, wide && styles.featuredArtWide]}
              >
                {/* Yalnızca resim kendi çerçevesinin içinde büyür; çerçeve yerinde kalır. */}
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    zoomTransition,
                    { transform: [{ scale: featuredPress ? 1.02 : featuredHover ? 1.06 : 1 }] },
                  ]}
                >
                  <Art route={featuredRoute} theme={theme} inset={24} />
                </View>
              </Action>
              <View style={[styles.featuredInfo, wide && styles.featuredInfoWide]}>
                <Copy style={[styles.featuredTitle, { color: theme.ink }]}>{featuredTitle}</Copy>
                <Copy style={[styles.featuredBlurb, { color: theme.muted }]}>{gameBlurb[featuredRoute]}</Copy>
                <View style={styles.tagRow}>
                  {[splitTopic(featuredTopic).lang, splitTopic(featuredTopic).concept].filter(Boolean).map((tag) => (
                    <View key={tag} style={[styles.tag, { backgroundColor: theme.track }]}>
                      <Copy style={[styles.tagText, { color: theme.ink }]}>{tag}</Copy>
                    </View>
                  ))}
                  {isCompleted(featuredRoute) && (
                    <View style={[styles.tag, { backgroundColor: theme.success }]}>
                      <Copy style={[styles.tagText, { color: '#052E16' }]}>Tamamlandı</Copy>
                    </View>
                  )}
                </View>
                <View style={styles.thumbRow}>
                  {featuredRoutes.map((route, index) => (
                    <Action
                      key={route}
                      accessibilityLabel={`${galleryByRoute[route][1]} tanıtımını göster`}
                      accessibilityState={{ selected: index === featured }}
                      focusColor={theme.focus}
                      onPress={() => setFeatured(index)}
                      style={[
                        styles.thumb,
                        { borderColor: index === featured ? theme.accent : 'transparent', opacity: index === featured ? 1 : 0.72 },
                      ]}
                    >
                      <Art route={route} theme={theme} inset={3} />
                    </Action>
                  ))}
                </View>
                <Action
                  accessibilityLabel={`${featuredTitle} hemen başlat`}
                  focusColor={theme.focus}
                  onPress={() => onOpenGame(featuredRoute)}
                  effect="button"
                  style={[styles.playButton, { backgroundColor: theme.accent, borderBottomColor: theme.accentDepth }]}
                >
                  <Feather name="play" size={16} color={theme.onAccent} />
                  <Copy style={[styles.playText, { color: theme.onAccent }]}>Hemen oyna</Copy>
                </Action>
              </View>
            </View>

            {wide && (['chevron-left', 'chevron-right'] as const).map((icon, index) => (
              <Action
                key={icon}
                accessibilityLabel={index === 0 ? 'Önceki öne çıkan oyun' : 'Sonraki öne çıkan oyun'}
                focusColor={theme.focus}
                onPress={() => moveFeatured(index === 0 ? -1 : 1)}
                effect="button"
                style={[
                  styles.arrow,
                  index === 0 ? styles.arrowLeft : styles.arrowRight,
                  { backgroundColor: theme.surface, borderColor: theme.line },
                ]}
              >
                <Feather name={icon} size={22} color={theme.ink} />
              </Action>
            ))}
          </View>
          <View style={styles.dots}>
            {featuredRoutes.map((route, index) => (
              <View
                key={route}
                style={[styles.dot, { backgroundColor: index === featured ? theme.accent : theme.depth }, index === featured && styles.dotActive]}
              />
            ))}
          </View>
        </View>

        {/* Konuya göre keşfet */}
        <View style={styles.section}>
          <SectionHead title="Konuya göre keşfet" subtitle="Öğrenmek istediğin Python konusunu seç, ona uygun oyunlarla pratik yap." theme={theme} />
          <View style={styles.columns}>
            {conceptColumns.map((column) => {
              const open = openColumns.includes(column.id);
              const shown = open ? column.routes : column.routes.slice(0, 2);
              const hidden = column.routes.length - shown.length;
              return (
                <View key={column.id} style={[styles.column, { width: columnWidth }]}>
                  <View style={[styles.columnHead, { borderBottomColor: theme.accent }]}>
                    <Feather name={column.icon} size={15} color={theme.accentInk} />
                    <Copy style={[styles.columnTitle, { color: theme.ink }]}>{column.title}</Copy>
                    <Copy style={[styles.columnCount, { color: theme.muted }]}>{column.routes.length}</Copy>
                  </View>
                  {shown.map((route) => (
                    <Action
                      key={route}
                      accessibilityLabel={`${openLabel(route)}, ${column.title}`}
                      focusColor={theme.focus}
                      onPress={() => onOpenGame(route)}
                      effect="lift"
                      style={[styles.columnCard, { borderColor: theme.line }]}
                    >
                      <Art route={route} theme={theme} />
                      <View style={styles.columnScrim}>
                        <Copy numberOfLines={1} style={styles.columnCardTitle}>{galleryByRoute[route][1]}</Copy>
                      </View>
                    </Action>
                  ))}
                  {column.routes.length > 2 && (
                    <Action
                      accessibilityLabel={open ? `${column.title} sütununu daralt` : `${column.title} için ${hidden} oyun daha göster`}
                      focusColor={theme.focus}
                      onPress={() =>
                        setOpenColumns((current) => (open ? current.filter((id) => id !== column.id) : [...current, column.id]))}
                      style={[styles.moreChip, { backgroundColor: theme.track }]}
                    >
                      <Copy style={[styles.moreText, { color: theme.accentInk }]}>{open ? 'Daha az göster' : `+${hidden} oyun daha`}</Copy>
                    </Action>
                  )}
                </View>
              );
            })}
          </View>
        </View>

        {/* Kısa turlar */}
        <View style={styles.section}>
          <SectionHead title="Kısa turlar" subtitle="Birkaç dakikada bitir, kodla puanını katla." theme={theme} />
          <ScrollView horizontal showsHorizontalScrollIndicator={quickCount < quickPlays.length} contentContainerStyle={styles.quickTrack} style={styles.quickScroll}>
            {quickPlays.map(({ route, badge }) => {
              const [, title, , topic] = galleryByRoute[route];
              return (
                <Action
                  key={route}
                  accessibilityLabel={`${openLabel(route)}, ${badge}`}
                  focusColor={theme.focus}
                  onPress={() => onOpenGame(route)}
                  effect="lift"
                  style={[styles.quickCard, { width: quickWidth, backgroundColor: theme.surface, borderColor: theme.line, borderBottomColor: theme.depth }]}
                >
                  <View style={styles.quickArt}>
                    <Art route={route} theme={theme} inset={16} />
                  </View>
                  <View style={styles.quickCaption}>
                    <View style={styles.quickText}>
                      <Copy numberOfLines={1} style={[styles.quickTitle, { color: theme.ink }]}>{title}</Copy>
                      <Copy numberOfLines={1} style={[styles.quickTopic, { color: theme.muted }]}>{splitTopic(topic).concept}</Copy>
                    </View>
                    <View style={[styles.price, { backgroundColor: theme.accent }]}>
                      <Copy style={[styles.priceText, { color: theme.onAccent }]}>{badge}</Copy>
                    </View>
                  </View>
                </Action>
              );
            })}
          </ScrollView>
        </View>

        {/* Sınıf tanıtım şeridi */}
        <View style={[styles.promo, { backgroundColor: theme.accent }]} testID="class-promo">
          <View style={[styles.promoIcon, { backgroundColor: theme.ribbon }]}>
            <Feather name="award" size={26} color={theme.onRibbon} />
          </View>
          <View style={styles.promoText}>
            <Copy style={[styles.promoTitle, { color: theme.onAccent }]}>Sınıfınla yarış, liderliği kap!</Copy>
            <Copy style={[styles.promoBody, { color: theme.onAccent }]}>
              Öğretmeninin verdiği kodla sınıfına katıl. Her doğru cevap sıralamada seni bir adım yukarı taşır.
            </Copy>
          </View>
          <Action
            accessibilityLabel="Sınıf yarışına katıl"
            focusColor={theme.onAccent}
            onPress={() => router.push('/sinif')}
            effect="button"
            style={[styles.promoButton, { backgroundColor: theme.surface }]}
          >
            <Copy style={[styles.promoButtonText, { color: theme.ink }]}>Sınıf koduyla katıl</Copy>
            <Feather name="arrow-right" size={16} color={theme.accentInk} />
          </Action>
        </View>

        {/* Yan yana iki panel */}
        <View style={[styles.panels, wide && styles.panelsWide]}>
          {shelves.slice(0, 2).map((shelf) => (
            <View
              key={shelf.id}
              style={[styles.panel, { width: panelWidth, backgroundColor: theme.surface, borderColor: theme.line, borderBottomColor: theme.depth }]}
            >
              <View style={styles.panelHead}>
                <View style={styles.sectionTitles}>
                  <Copy accessibilityRole="header" style={[styles.panelTitle, { color: theme.ink }]}>{shelf.title}</Copy>
                  <Copy style={[styles.sectionSubtitle, { color: theme.muted }]}>{shelf.subtitle}</Copy>
                </View>
                <Action
                  accessibilityLabel={`${shelf.title}: tümünü gör`}
                  focusColor={theme.focus}
                  onPress={() => showCatalog(shelf.id)}
                  style={styles.seeAll}
                >
                  <Copy style={[styles.seeAllText, { color: theme.accentInk }]}>Tümünü gör ({shelf.routes.length})</Copy>
                </Action>
              </View>
              <View style={styles.panelGrid}>
                {shelf.routes.slice(0, 4).map((route) => {
                  const ribbon = shelf.ribbons?.[route];
                  return (
                    <Action
                      key={route}
                      accessibilityLabel={`${openLabel(route)}, ${shelf.title}`}
                      focusColor={theme.focus}
                      onPress={() => onOpenGame(route)}
                      effect="lift"
                      style={[styles.panelTile, { width: panelTileWidth, backgroundColor: theme.surface, borderColor: theme.line, borderBottomColor: theme.depth }]}
                    >
                      <View style={styles.panelArt}>
                        <Art route={route} theme={theme} />
                        {ribbon && (
                          <View style={[styles.ribbon, { backgroundColor: theme.ribbon }]}>
                            <Copy style={[styles.ribbonText, { color: theme.onRibbon }]}>{ribbon}</Copy>
                          </View>
                        )}
                        {isCompleted(route) && (
                          <View style={[styles.doneDot, { backgroundColor: theme.success }]}>
                            <Feather name="check" size={13} color="#052E16" />
                          </View>
                        )}
                      </View>
                      <View style={styles.panelCaption}>
                        <Copy numberOfLines={1} style={[styles.panelTileTitle, { color: theme.ink }]}>{galleryByRoute[route][1]}</Copy>
                        <Copy numberOfLines={1} style={[styles.panelTileTopic, { color: theme.muted }]}>
                          {splitTopic(galleryByRoute[route][3]).concept}
                        </Copy>
                      </View>
                    </Action>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        {/* Tüm oyunlar: sekmeli liste */}
        <View
          style={styles.section}
          onLayout={(event: LayoutChangeEvent) => setCatalogY(event.nativeEvent.layout.y)}
          testID="game-catalog"
        >
          <SectionHead title="Bir oyun seç" subtitle="Tüm oyunlar tek listede. Kategoriye göre süz, birine tıkla ve başla." theme={theme} />
          <View style={[styles.catalogTabs, { borderBottomColor: theme.line }]}>
            {catalogTabs.map((item) => {
              const active = item.id === catalog.id;
              return (
                <Action
                  key={item.id}
                  accessibilityLabel={`${item.title} listesi`}
                  accessibilityState={{ selected: active }}
                  aria-selected={active}
                  focusColor={theme.focus}
                  onPress={() => selectCatalog(item.id)}
                  style={[styles.catalogTab, active && { backgroundColor: theme.accent }]}
                >
                  <Copy style={[styles.catalogTabText, { color: active ? theme.onAccent : theme.muted }]}>
                    {item.title}
                  </Copy>
                  <Copy style={[styles.catalogTabCount, { color: active ? theme.onAccent : theme.muted }]}>
                    {item.routes.length}
                  </Copy>
                </Action>
              );
            })}
          </View>

          <View style={styles.rows}>
            {pageRoutes.map((route) => {
              const [, title, label, topic] = galleryByRoute[route];
              const done = isCompleted(route);
              const { lang, concept } = splitTopic(topic);
              return (
                <Action
                  key={route}
                  accessibilityLabel={(done ? `${title}, tamamlandı. Tekrar oyna` : label) + ', ' + topic}
                  focusColor={theme.focus}
                  onPress={() => onOpenGame(route)}
                  effect="lift"
                  style={[styles.row, { width: rowWidth, backgroundColor: theme.surface, borderColor: theme.line }]}
                >
                  <View style={[styles.rowArt, narrow && { width: 88 }]}>
                    <Art route={route} theme={theme} inset={6} />
                  </View>
                  <View style={styles.rowMain}>
                    <Copy numberOfLines={1} style={[styles.rowTitle, { color: theme.ink }]}>{title}</Copy>
                    <View style={styles.tagRow}>
                      {[narrow ? undefined : lang, concept].filter(Boolean).map((tag) => (
                        <View key={tag} style={[styles.smallTag, { backgroundColor: theme.track }]}>
                          <Copy numberOfLines={1} style={[styles.smallTagText, { color: theme.ink }]}>{tag}</Copy>
                        </View>
                      ))}
                      {narrow && (
                        <View style={[styles.smallTag, { backgroundColor: done ? theme.success : theme.highlightSoft }]}>
                          <Copy style={[styles.smallTagText, { color: done ? '#052E16' : theme.highlightInk }]}>
                            {done ? 'Bitti' : DIFFICULTY_GAMES.has(route) ? '3 zorluk' : 'Kodla yönet'}
                          </Copy>
                        </View>
                      )}
                    </View>
                    {contentWidth >= 560 && (
                      <Copy numberOfLines={1} style={[styles.rowBlurb, { color: theme.muted }]}>{gameBlurb[route]}</Copy>
                    )}
                  </View>
                  <View style={styles.rowSide}>
                    {narrow ? null : done ? (
                      <View style={[styles.status, { backgroundColor: theme.success }]}>
                        <Feather name="check" size={13} color="#052E16" />
                        {contentWidth >= 420 && <Copy style={[styles.statusText, { color: '#052E16' }]}>Bitti</Copy>}
                      </View>
                    ) : (
                      <View style={[styles.status, { backgroundColor: theme.highlightSoft }]}>
                        <Copy style={[styles.statusText, { color: theme.highlightInk }]}>
                          {DIFFICULTY_GAMES.has(route) ? '3 zorluk' : 'Kodla yönet'}
                        </Copy>
                      </View>
                    )}
                    <Feather name="chevron-right" size={18} color={theme.muted} />
                  </View>
                </Action>
              );
            })}
          </View>

          <View style={styles.pager} testID="catalog-pager">
            <Action
              accessibilityLabel="Önceki sayfa"
              focusColor={theme.focus}
              disabled={page === 0}
              onPress={() => setCatalogPage(page - 1)}
              effect="button"
              style={[styles.pagerArrow, { backgroundColor: theme.surface, borderColor: theme.line, borderBottomColor: theme.depth }]}
            >
              <Feather name="chevron-left" size={22} color={theme.ink} />
            </Action>
            <View style={styles.pagerDots}>
              {Array.from({ length: pageCount }, (_, index) => {
                const active = index === page;
                return (
                  <Action
                    key={index}
                    accessibilityLabel={`${index + 1}. sayfa`}
                    accessibilityState={{ selected: active }}
                    focusColor={theme.focus}
                    onPress={() => setCatalogPage(index)}
                    style={[styles.pagerNumber, active && { backgroundColor: theme.accent }]}
                  >
                    <Copy style={[styles.pagerNumberText, { color: active ? theme.onAccent : theme.muted }]}>{index + 1}</Copy>
                  </Action>
                );
              })}
            </View>
            <Action
              accessibilityLabel="Sonraki sayfa"
              focusColor={theme.focus}
              disabled={page >= pageCount - 1}
              onPress={() => setCatalogPage(page + 1)}
              effect="button"
              style={[styles.pagerArrow, { backgroundColor: theme.surface, borderColor: theme.line, borderBottomColor: theme.depth }]}
            >
              <Feather name="chevron-right" size={22} color={theme.ink} />
            </Action>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { position: 'relative', overflow: 'hidden', justifyContent: 'center', paddingVertical: 44 },
  /** Yazının olduğu sol taraf koyu, sağa doğru yumuşakça açılan karartma. */
  heroShadeWide: {
    backgroundImage:
      'linear-gradient(90deg, rgba(8, 16, 10, 0.84) 0%, rgba(8, 16, 10, 0.7) 35%, rgba(8, 16, 10, 0.45) 65%, rgba(8, 16, 10, 0.3) 100%)',
  },
  heroShadeNarrow: { backgroundColor: 'rgba(8, 16, 10, 0.66)' },
  heroInner: { gap: 28 },
  heroInnerWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroText: { flexShrink: 1, maxWidth: 640, gap: 14 },
  eyebrow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  eyebrowText: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 0.3 },
  heroTitle: { fontFamily: fonts.black, fontSize: 34, lineHeight: 40, letterSpacing: -0.6 },
  heroTitleWide: { fontSize: 52, lineHeight: 58, letterSpacing: -1.2 },
  heroBody: { fontSize: 17, lineHeight: 26, maxWidth: 560 },
  perks: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  perkText: { fontFamily: fonts.bold, fontSize: 14 },
  progressBlock: { gap: 6, maxWidth: 420 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  progressText: { fontFamily: fonts.extraBold, fontSize: 13 },
  progressTrack: { height: 10, borderRadius: 999, borderWidth: 1, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.14)' },
  progressFill: { height: '100%', borderRadius: 999 },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  heroPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 52,
    paddingHorizontal: 22,
    borderRadius: 14,
    borderBottomWidth: 4,
    boxShadow: '0 10px 24px rgba(0, 0, 0, 0.35)',
  },
  heroPrimaryText: { fontFamily: fonts.black, fontSize: 16 },
  heroSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(8, 16, 10, 0.4)',
  },
  heroSecondaryText: { fontFamily: fonts.extraBold, fontSize: 15 },
  heroLink: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center' },
  heroLinkText: { fontSize: 14 },
  heroLinkStrong: { fontFamily: fonts.black, textDecorationLine: 'underline' },
  heroStage: { width: 440, height: 340, position: 'relative' },
  buddySpot: { position: 'absolute', right: 0, top: -16, alignItems: 'center', justifyContent: 'flex-end' },
  codeCard: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 300,
    borderRadius: 16,
    backgroundColor: '#1E2A20',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 10,
    boxShadow: '0 18px 40px rgba(0, 0, 0, 0.4)',
  },
  codeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  codeFile: { fontFamily: fonts.extraBold, fontSize: 13, color: 'rgba(233, 242, 228, 0.62)' },
  codeRun: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  codeRunText: { fontFamily: fonts.black, fontSize: 12 },
  code: {
    fontFamily: Platform.select({ web: 'ui-monospace, "Cascadia Code", Consolas, Menlo, monospace', ios: 'Menlo', default: 'monospace' }),
    fontSize: 15,
    lineHeight: 26,
    color: '#E9F2E4',
  },
  codeKeyword: { color: '#F4B23E' },
  codeNumber: { color: '#9FDCB0' },
  codeString: { color: '#F7C9A8' },
  body: { paddingTop: 36, gap: 44 },
  section: { gap: 16 },
  sectionHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 },
  sectionTitles: { flex: 1, minWidth: 200, gap: 2 },
  sectionTitle: { fontFamily: fonts.black, fontSize: 26, lineHeight: 32 },
  sectionSubtitle: { fontSize: 14, lineHeight: 20 },
  featuredWrap: { position: 'relative' },
  featured: { borderRadius: 22, borderWidth: 1.5, borderBottomWidth: 5, overflow: 'hidden' },
  featuredWide: { flexDirection: 'row' },
  featuredArt: { aspectRatio: 16 / 9, position: 'relative', overflow: 'hidden' },
  featuredArtWide: { flex: 1.7 },
  featuredInfo: { padding: 20, gap: 12 },
  featuredInfoWide: { flex: 1, padding: 26, justifyContent: 'center' },
  featuredTitle: { fontFamily: fonts.black, fontSize: 28, lineHeight: 34 },
  featuredBlurb: { fontSize: 16, lineHeight: 24 },
  tagRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  tagText: { fontFamily: fonts.extraBold, fontSize: 12 },
  thumbRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 64, height: 42, borderRadius: 8, borderWidth: 2.5, overflow: 'hidden', position: 'relative' },
  playButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 14,
    borderBottomWidth: 4,
    marginTop: 4,
  },
  playText: { fontFamily: fonts.black, fontSize: 15 },
  arrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -24,
    width: 44,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLeft: { left: -10 },
  arrowRight: { right: -10 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 999 },
  dotActive: { width: 26 },
  columns: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  column: { gap: 10 },
  columnHead: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingBottom: 8, borderBottomWidth: 3 },
  columnTitle: { flex: 1, fontFamily: fonts.black, fontSize: 15 },
  columnCount: { fontFamily: fonts.extraBold, fontSize: 13 },
  columnCard: { aspectRatio: 16 / 10, borderRadius: 14, borderWidth: 1, overflow: 'hidden', position: 'relative' },
  columnScrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: 'rgba(2, 6, 23, 0.62)',
  },
  columnCardTitle: { fontFamily: fonts.black, fontSize: 14, color: '#FFFFFF' },
  moreChip: { alignSelf: 'flex-start', minHeight: 32, paddingHorizontal: 12, borderRadius: 999, justifyContent: 'center' },
  moreText: { fontFamily: fonts.black, fontSize: 13 },
  quickTrack: { gap: 14, paddingVertical: 20, paddingHorizontal: 16 },
  quickScroll: { marginVertical: -20, marginHorizontal: -16 },
  quickCard: { borderRadius: 18, borderWidth: 1.5, borderBottomWidth: 4, overflow: 'hidden' },
  quickArt: { aspectRatio: 1.25, position: 'relative' },
  quickCaption: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  quickText: { flex: 1, minWidth: 0 },
  quickTitle: { fontFamily: fonts.black, fontSize: 15 },
  quickTopic: { fontFamily: fonts.bold, fontSize: 12 },
  price: { paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8 },
  priceText: { fontFamily: fonts.black, fontSize: 12 },
  promo: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 24,
    paddingVertical: 22,
    borderRadius: 22,
  },
  promoIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  promoText: { flex: 1, minWidth: 220, gap: 4 },
  promoTitle: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28 },
  promoBody: { fontSize: 15, lineHeight: 22, opacity: 0.92 },
  promoButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 18, borderRadius: 14 },
  promoButtonText: { fontFamily: fonts.black, fontSize: 15 },
  panels: { gap: 20 },
  panelsWide: { flexDirection: 'row' },
  panel: { padding: 16, borderRadius: 22, borderWidth: 1.5, borderBottomWidth: 5, gap: 14 },
  panelHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  panelTitle: { fontFamily: fonts.black, fontSize: 21, lineHeight: 26 },
  seeAll: { minHeight: 32, justifyContent: 'center' },
  seeAllText: { fontFamily: fonts.black, fontSize: 13 },
  panelGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  panelTile: { borderRadius: 18, borderWidth: 1.5, borderBottomWidth: 4, overflow: 'hidden', justifyContent: 'flex-start' },
  panelArt: { aspectRatio: 16 / 10, overflow: 'hidden', position: 'relative' },
  panelCaption: { gap: 2, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 12 },
  ribbon: { position: 'absolute', top: 10, left: 0, paddingLeft: 9, paddingRight: 11, paddingVertical: 3, borderTopRightRadius: 8, borderBottomRightRadius: 8 },
  ribbonText: { fontFamily: fonts.black, fontSize: 11, letterSpacing: 0.3 },
  doneDot: { position: 'absolute', top: 8, right: 8, width: 24, height: 24, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  panelTileTitle: { fontFamily: fonts.black, fontSize: 15 },
  panelTileTopic: { fontFamily: fonts.bold, fontSize: 12 },
  catalogTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 10, borderBottomWidth: 1 },
  catalogTab: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 38, paddingHorizontal: 14, borderRadius: 10 },
  catalogTabText: { fontFamily: fonts.black, fontSize: 14 },
  catalogTabCount: { fontFamily: fonts.bold, fontSize: 12, opacity: 0.85 },
  rows: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, columnGap: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 8,
    paddingRight: 12,
    borderRadius: 16,
    borderWidth: 1,
  },
  rowArt: { width: 116, aspectRatio: 16 / 10, borderRadius: 10, overflow: 'hidden', position: 'relative' },
  rowMain: { flex: 1, minWidth: 0, gap: 5 },
  rowTitle: { fontFamily: fonts.black, fontSize: 16 },
  rowBlurb: { fontSize: 13 },
  smallTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, maxWidth: '100%' },
  smallTagText: { fontFamily: fonts.extraBold, fontSize: 11 },
  rowSide: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 6 },
  pagerArrow: {
    width: 48,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderBottomWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pagerDots: { flexDirection: 'row', gap: 6 },
  pagerNumber: { minWidth: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  pagerNumberText: { fontFamily: fonts.black, fontSize: 15 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusText: { fontFamily: fonts.black, fontSize: 11 },
});
