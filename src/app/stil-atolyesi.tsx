import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { GameTopBar } from '../components/GameFrame';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InStageChallengeOverlay } from '../components/CodeChallengeCard';
import { GameReview, useGameReview } from '../components/GameReview';
import { useArcadeLesson } from '../components/LessonIntro';
import { LiveCodeStrip } from '../components/LiveCodeStrip';
import { useGameCodeHud } from '../components/useGameCodeHud';
import { Action, Copy } from '../components/ui';
import { categories, equipPiece, initialOutfit, outfitLayers, wardrobe, type Category, type StudioMode, type WardrobePiece } from '../data/stilAtolyesi';
import { fonts } from '../theme';
import { useAppTheme, useThemePalette, type AppPalette } from '../ThemeProvider';

const castle = require('../../assets/stil-atolyesi/castle.webp');
const lesson = {
  topic: 'Python’da listeleri birleştirme',
  intro: 'Gardıropta altın tacı açmak için iki listeyi birleştireceksin. Önce renklerle küçük bir örnek yapalım.',
  examples: ['renkler = ["mavi"]', 'renkler = renkler + ["mor"]', 'print(renkler)\n# ["mavi", "mor"]'],
  captions: ['Listeyi köşeli parantezle yazabilirsin.', '+ işareti ikinci listenin öğelerini ilk listenin sonuna ekler.', 'Önce mavi vardı. Şimdi listede mavi ve mor var.'],
};
/** Sahne dışındaki çerçeve renkleri temadan gelir; oyunun kendi renkleri sabit kalır. */
function colorsPalette(t: AppPalette) {
  return {
    ink: t.ink,
    soft: t.muted,
    canvas: t.page,
    card: t.surface,
    edge: t.line,
    depth: t.depth,
    grape: t.accentInk,
    accent: t.accent,
    accentDepth: t.accentDepth,
    onAccent: t.onAccent,
    selected: t.selected,
    swatch: t.track,
    white: '#FFFFFF',
    runway: '#202441',
    floor: '#2E3559',
    blush: '#EED2F1',
  };
}
type ColorsPalette = ReturnType<typeof colorsPalette>;

function useThemed() {
  const palette = useThemePalette();
  return useMemo(() => {
    const colors = colorsPalette(palette);
    return { colors, s: makeStyles(colors) };
  }, [palette]);
}

export default function StyleStudio() {
  const { colors, s } = useThemed();
  const { mode: themeMode } = useAppTheme();
  const { width } = useWindowDimensions();
  const desktop = width >= 870;
  const learning = useArcadeLesson(lesson, 'Atölyeye geç');
  const [mode, setMode] = useState<StudioMode>('paper');
  const [category, setCategory] = useState<Category>('top');
  const [outfits, setOutfits] = useState(initialOutfit);
  const [angled, setAngled] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [question, setQuestion] = useState<WardrobePiece>();
  const [finished, setFinished] = useState(false);
  const review = useGameReview(!!question && !learning.paused);
  const hud = useGameCodeHud('listeler');
  const { pushCode, resetCode, advanceQuestion } = hud;
  const outfit = outfits[mode];
  const dress = outfit.dress;

  function equip(item: WardrobePiece) {
    setOutfits((previous) => ({ ...previous, [mode]: equipPiece(previous[mode], item) }));
    pushCode(
      hud.difficulty === 'kolay' ? `ekle("${item.id}")` : `kombin = kombin + ["${item.id}"]`,
      `${item.label} seçildi`,
    );
  }

  function choose(item: WardrobePiece) {
    if (item.id === 'tiara' && !unlocked) {
      setQuestion(item);
    } else {
      equip(item);
    }
  }

  function restart() {
    review.reset();
    resetCode('kombin = ["elbise"]', `${hud.meta.label} atölye`);
    setOutfits(initialOutfit);
    setCategory('top');
    setUnlocked(false);
    setAngled(false);
    setFinished(false);
  }

  if (learning.intro) return learning.intro;

  const paper = mode === 'paper';
  const layers = outfitLayers(mode, outfit, angled);
  const worn = Object.values(outfit).filter((item): item is WardrobePiece =>
    !!item && (!dress || (item.slot !== 'top' && item.slot !== 'bottom')));
  return <SafeAreaView edges={['bottom', 'left', 'right']} style={s.page}>
    <StatusBar style={themeMode === 'dark' ? 'light' : 'dark'} />
    <GameTopBar right={<Action accessibilityLabel="Buddy’yle hazırlan" style={s.link} onPress={learning.remember} focusColor={colors.grape}>
      <Feather name="book-open" color={colors.grape} size={17} />
      <Copy style={s.linkText}>Buddy’yle hazırlan</Copy>
    </Action>} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
      <View style={s.layout}>
        <Copy accessibilityRole="header" style={s.title}>{`Stil Atölyesi · ${hud.meta.label}`}</Copy>
        <View style={s.modes}>
          <Action accessibilityState={{ selected: paper }} aria-pressed={paper} style={[s.tab, paper && s.tabOn]} onPress={() => setMode('paper')} focusColor={colors.grape}>
            <Copy style={[s.tabText, paper && s.tabTextOn]}>2B · Kâğıt bebek</Copy>
          </Action>
          <Action accessibilityState={{ selected: !paper }} aria-pressed={!paper} style={[s.tab, !paper && s.tabOn]} onPress={() => setMode('runway')} focusColor={colors.grape}>
            <Copy style={[s.tabText, !paper && s.tabTextOn]}>3B · Podyum</Copy>
          </Action>
        </View>
        <View style={[s.workspace, desktop && s.workspaceWide]}>
          <View style={[s.stage, desktop && s.stageWide, !paper && s.stageRunway]}>
            {paper ? <>
              <View pointerEvents="none" style={s.paperFloor} />
              <Image source={castle} style={StyleSheet.absoluteFill} contentFit="cover" accessible={false} aria-hidden />
            </> : <>
              <View pointerEvents="none" style={s.light} />
              <View pointerEvents="none" style={s.platformBack} />
              <View pointerEvents="none" style={s.platformTop} />
            </>}
            <View testID="stili-gor" accessible accessibilityRole="image" accessibilityLabel={worn.map((item) => item.label).join(', ')} style={s.figure}>
              {layers.map(({ id, source }) => <Image key={id} source={source} style={StyleSheet.absoluteFill}
                contentFit="contain" accessible={false} aria-hidden />)}
            </View>
            {!paper && <Action accessibilityLabel={angled ? 'Önden bak' : 'Çaprazdan bak'} style={s.angle} focusColor={colors.white} onPress={() => setAngled(!angled)}>
              <Feather name="rotate-cw" size={16} color={colors.white} /><Copy style={s.angleText}>{angled ? 'Önden bak' : 'Çaprazdan bak'}</Copy>
            </Action>}
            {!finished && !question && (
              <LiveCodeStrip
                entries={hud.liveEntries}
                level={hud.liveLevel}
                compact={!desktop}
                rightOffset={paper ? 10 : 128}
              />
            )}
            {question && (
              <InStageChallengeOverlay
                question={hud.currentQuestion}
                mode="boost"
                heading="Altın Taç Kilidi"
                rewardText="Altın Taç Kilidini Aç"
                compact
                record={review.record}
                onCancel={() => setQuestion(undefined)}
                onResolve={(passed) => {
                  advanceQuestion();
                  if (passed && question) {
                    setUnlocked(true);
                    equip(question);
                  }
                  setQuestion(undefined);
                }}
              />
            )}
          </View>
          {finished ? <View style={s.panel}>
            <GameReview answers={review.answers} detail="Kombinin hazır." retry={restart} retryLabel="Yeni kombin yap" />
          </View> : <View style={s.panel}>
            <Copy accessibilityRole="header" style={s.panelTitle}>Gardırop</Copy>
            <View style={s.categories}>
              {categories.map(({ id, label }) => <Action key={id} aria-pressed={category === id}
                accessibilityState={{ selected: category === id }} onPress={() => setCategory(id)}
                style={[s.category, category === id && s.categoryOn]} focusColor={colors.grape}>
                <Copy style={s.linkText}>{label}</Copy>
              </Action>)}
            </View>
            <View style={s.wardrobe}>
              {wardrobe[mode][category].map((item) => {
                const locked = item.id === 'tiara' && !unlocked;
                const selected = outfit[item.slot]?.id === item.id && (!dress || !['top', 'bottom'].includes(item.slot));
                return <Action key={item.id} accessibilityLabel={locked ? `${item.label}, kod kilidi` : item.label}
                  accessibilityState={{ selected }} aria-pressed={selected} onPress={() => choose(item)} focusColor={colors.grape}
                  style={[s.look, selected && s.lookOn]}>
                  <View style={s.swatch}>
                    <Image source={item.thumb} style={s.swatchImage} contentFit="contain" accessible={false} aria-hidden />
                    {locked && <Feather name="lock" size={14} color={colors.grape} style={s.badge} />}
                    {selected && <Feather name="check" size={15} color={colors.grape} style={s.badge} />}
                  </View>
                  <Copy style={s.lookLabel}>{item.label}</Copy>
                </Action>;
              })}
            </View>
            {dress && category === 'dress' && <Action onPress={() => equip(dress)} style={s.link} focusColor={colors.grape}>
              <Copy style={s.linkText}>Elbiseyi çıkar</Copy>
            </Action>}
            <Action accessibilityLabel="Kombini tamamla" style={s.primary} onPress={() => setFinished(true)} focusColor={colors.grape}>
              <Copy style={s.primaryText}>Kombini tamamla</Copy><Feather name="check" size={18} color={colors.onAccent} />
            </Action>
          </View>}
        </View>
      </View>
    </ScrollView>
    {learning.review}
  </SafeAreaView>;
}

const desktopPanelWidth = 402;

const makeStyles = (colors: ColorsPalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.canvas },
  scroll: { paddingHorizontal: 14, paddingTop: 20, paddingBottom: 14 },
  layout: { width: '100%', maxWidth: 1120, alignSelf: 'center', gap: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, paddingHorizontal: 5, gap: 6 },
  linkText: { color: colors.grape, fontFamily: fonts.extraBold, fontSize: 14 },
  title: { color: colors.ink, fontFamily: fonts.black, fontSize: 36, lineHeight: 42, letterSpacing: -1 },
  modes: { flexDirection: 'row', alignSelf: 'flex-start', backgroundColor: colors.card, borderRadius: 26, padding: 4, borderWidth: 1, borderColor: colors.edge },
  tab: { justifyContent: 'center', paddingHorizontal: 13, minHeight: 44, borderRadius: 22 },
  tabOn: { backgroundColor: colors.accent },
  tabText: { color: colors.grape, fontFamily: fonts.extraBold, fontSize: 14 },
  tabTextOn: { color: colors.onAccent },
  workspace: { gap: 14, paddingBottom: 12 },
  workspaceWide: { flexDirection: 'row', alignItems: 'flex-start' },
  stage: { height: 376, width: '100%', overflow: 'hidden', borderRadius: 24, backgroundColor: colors.blush, borderWidth: 1, borderColor: colors.edge,
    borderBottomWidth: 5, borderBottomColor: colors.depth, alignItems: 'center', justifyContent: 'center' },
  stageWide: { height: 508, flex: 1, width: undefined },
  stageRunway: { backgroundColor: colors.runway, borderColor: colors.floor },
  paperFloor: { position: 'absolute', top: '77%', left: 0, right: 0, bottom: 0, backgroundColor: '#D6A9DB', borderTopWidth: 3, borderTopColor: '#ECC7ED' },
  figure: { width: '84%', height: '96%' },
  light: { position: 'absolute', top: -180, width: 464, height: 630, borderRadius: 280, backgroundColor: '#33395E', borderWidth: 40, borderColor: '#2B3053' },
  platformBack: { position: 'absolute', width: '82%', height: '21%', bottom: '1%', borderRadius: 110, backgroundColor: '#151C36', borderWidth: 2, borderColor: '#667297' },
  platformTop: { position: 'absolute', width: '80%', height: '16%', bottom: '7%', borderRadius: 105, backgroundColor: '#67759E', borderWidth: 2, borderColor: '#A4B5DD' },
  angle: { minHeight: 44, position: 'absolute', bottom: 10, right: 10, paddingHorizontal: 10, borderRadius: 14, flexDirection: 'row', gap: 6, alignItems: 'center', backgroundColor: '#202441' },
  angleText: { color: colors.white, fontFamily: fonts.extraBold, fontSize: 13 },
  panel: { width: '100%', maxWidth: desktopPanelWidth, alignSelf: 'flex-start', gap: 12 },
  panelTitle: { fontSize: 28, fontFamily: fonts.black, color: colors.ink },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  category: { minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: colors.edge, paddingHorizontal: 9, backgroundColor: colors.card },
  categoryOn: { backgroundColor: colors.selected, borderColor: colors.accent },
  wardrobe: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  look: { width: '31.4%', minWidth: 0, backgroundColor: colors.card, padding: 4, borderWidth: 2, borderColor: colors.edge, borderRadius: 15 },
  lookOn: { borderColor: colors.accent, backgroundColor: colors.selected },
  swatch: { height: 82, borderRadius: 10, alignItems: 'center', overflow: 'hidden', backgroundColor: colors.swatch },
  swatchImage: { width: '88%', height: '88%', alignSelf: 'center', marginTop: 4 },
  badge: { position: 'absolute', right: 4, top: 4 },
  lookLabel: { textAlign: 'center', marginVertical: 6, color: colors.ink, fontFamily: fonts.extraBold, fontSize: 13 },
  primary: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, minHeight: 48, paddingHorizontal: 14, backgroundColor: colors.accent, borderRadius: 15,
    borderBottomWidth: 4, borderBottomColor: colors.accentDepth },
  primaryText: { color: colors.onAccent, fontFamily: fonts.extraBold, fontSize: 15 },
  shade: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#211733B8', padding: 16 },
  question: { width: '100%', maxWidth: 400, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.edge, borderRadius: 19, padding: 12, gap: 9 },
  questionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  questionTitle: { color: colors.ink, fontFamily: fonts.black, fontSize: 21 },
  close: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center' },
  body: { color: colors.soft, fontSize: 15, lineHeight: 22 },
  code: { backgroundColor: '#2E2241', color: '#F6EDFF', fontFamily: 'monospace', fontSize: 13, lineHeight: 22, borderRadius: 8, padding: 9 },
  input: { borderWidth: 1, borderColor: colors.grape, borderRadius: 8, paddingHorizontal: 10, minHeight: 46, color: colors.ink, fontFamily: fonts.bold, fontSize: 16 },
  questionActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  error: { color: '#922444', fontFamily: fonts.bold, fontSize: 14 },
});
