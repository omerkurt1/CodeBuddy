import Feather from '@expo/vector-icons/Feather';
import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, fonts } from '../theme';
import { Action, Copy } from './ui';

const tile: {
  paper: string; line: string; ink: string; muted: string; forest: string; focus: string;
  depth?: string; onAccent?: string;
  /** Saydam oyun resimlerinin arkasındaki çerçeve; renk ve kenar çizgisi. */
  frame?: string; frameLine?: string;
  /** Ders küçük resimlerinin zemini. */
  thumb?: string;
} = { paper: '#F8FEFC', line: '#C6DDDA', ink: '#142842', muted: '#435E70', forest: '#246F6B', focus: colors.focus };

export type TileColors = typeof tile;

export function GameTile({ label, title, topic, art, tint, onPress, width, contain, order, completed, current, palette = tile }: {
  label: string; title: string; topic: string; art: number | ImageSource; tint: string; onPress: () => void;
  width: DimensionValue; contain?: boolean; order?: number; completed?: boolean; current?: boolean; palette?: TileColors;
}) {
  const sep = topic.indexOf(' · ');
  const lang = sep >= 0 ? topic.slice(0, sep) : undefined;
  const concept = sep >= 0 ? topic.slice(sep + 3) : topic;
  const badgeInk = palette.onAccent ?? '#2A0C12';

  return <Action accessibilityLabel={label} effect="lift"
    style={[
      styles.tile,
      {
        width,
        backgroundColor: palette.paper,
        borderColor: current ? palette.forest : palette.line,
        borderBottomColor: current ? palette.forest : (palette.depth ?? palette.line),
      },
      current && styles.current,
    ]}
    pressedStyle={styles.pressed}
    focusColor={palette.focus} onPress={onPress}>
    <View style={[styles.picture, { backgroundColor: tint }]}>
      {contain ? (
        <View style={[styles.containFrame, palette.frame !== undefined && { backgroundColor: palette.frame },
          palette.frameLine !== undefined && { borderColor: palette.frameLine }]}>
          <Image source={art} accessible={false} contentFit="contain" style={styles.inset} />
        </View>
      ) : (
        <Image source={art} accessible={false} contentFit="cover" style={StyleSheet.absoluteFill} />
      )}
      {order !== undefined && <View style={[styles.order, { backgroundColor: palette.paper }]}>
        <Copy style={[styles.orderText, { color: palette.forest }]}>{order}</Copy>
      </View>}
      {completed ? (
        <View style={[styles.badge, styles.doneBadge, { backgroundColor: palette.forest }]}>
          <Feather name="check" size={13} color={badgeInk} />
        </View>
      ) : current ? (
        <View style={[styles.badge, { backgroundColor: palette.forest }]}>
          <Copy style={[styles.badgeText, { color: badgeInk }]}>Sıradaki</Copy>
        </View>
      ) : null}
      {lang && <View style={[styles.langTag, { backgroundColor: palette.paper, borderColor: palette.line }]}>
        <Copy style={[styles.langText, { color: palette.ink }]}>{lang}</Copy>
      </View>}
    </View>
    <View style={styles.caption}>
      <Copy style={[styles.name, { color: palette.ink }]}>{title}</Copy>
      <Copy style={[styles.concept, { color: palette.muted }]}>{concept}</Copy>
    </View>
  </Action>;
}

export const tileWidth = (width: number): DimensionValue => width >= 1000 ? '23.9%' : width >= 650 ? '32%' : '48.1%';

const styles = StyleSheet.create({
  tile: { minWidth: 0, flexShrink: 0, justifyContent: 'flex-start', borderWidth: 1.5, borderBottomWidth: 4, borderRadius: 18, overflow: 'hidden' },
  current: { borderWidth: 2, borderBottomWidth: 4 },
  pressed: { borderBottomWidth: 2, transform: [{ translateY: 2 }], opacity: 0.96 },
  picture: { aspectRatio: 1.2, position: 'relative', overflow: 'hidden', borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  containFrame: {
    ...StyleSheet.absoluteFill,
    margin: 8,
    padding: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  inset: { width: '100%', height: '100%' },
  order: { position: 'absolute', top: 7, left: 7, minWidth: 25, minHeight: 25, paddingHorizontal: 5,
    borderRadius: 7, justifyContent: 'center', alignItems: 'center' },
  orderText: { fontFamily: fonts.black, fontSize: 13 },
  badge: { position: 'absolute', top: 7, right: 7, minHeight: 24, paddingHorizontal: 8, borderRadius: 999,
    justifyContent: 'center', alignItems: 'center' },
  doneBadge: { width: 24, paddingHorizontal: 0 },
  badgeText: { fontFamily: fonts.black, fontSize: 11, lineHeight: 14 },
  langTag: { position: 'absolute', bottom: 7, left: 7, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 7, borderWidth: 1 },
  langText: { fontFamily: fonts.extraBold, fontSize: 11, lineHeight: 14 },
  caption: { gap: 3, paddingHorizontal: 11, paddingTop: 10, paddingBottom: 12 },
  name: { fontFamily: fonts.black, fontSize: 16, lineHeight: 20 },
  concept: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 17 },
});
