import Feather from '@expo/vector-icons/Feather';
import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, fonts } from '../theme';
import { Action, Copy } from './ui';

const tile = { paper: '#F8FEFC', line: '#C6DDDA', ink: '#142842', muted: '#435E70', forest: '#246F6B' };

export function GameTile({ label, title, topic, art, tint, onPress, width, contain, order, completed, current }: {
  label: string; title: string; topic: string; art: number | ImageSource; tint: string; onPress: () => void;
  width: DimensionValue; contain?: boolean; order?: number; completed?: boolean; current?: boolean;
}) {
  return <Action accessibilityLabel={label} style={[styles.tile, { width }, current && styles.current]}
    focusColor={colors.focus} onPress={onPress}>
    <View style={[styles.picture, { backgroundColor: tint }]}>
      <Image source={art} accessible={false} contentFit={contain ? 'contain' : 'cover'}
        style={contain ? styles.inset : StyleSheet.absoluteFill} />
      {order !== undefined && <View style={styles.order}>
        <Copy style={styles.orderText}>{order}</Copy>
      </View>}
    </View>
    <View style={styles.caption}>
      <Copy style={styles.topic}>{topic}</Copy>
      <Copy style={styles.name}>{title}</Copy>
      {completed && <Feather name="check-circle" size={15} color={tile.forest} style={styles.check} />}
    </View>
  </Action>;
}

export const tileWidth = (width: number): DimensionValue => width >= 1000 ? '23.9%' : width >= 650 ? '32%' : '48.1%';

const styles = StyleSheet.create({
  tile: { minWidth: 0, backgroundColor: tile.paper, borderWidth: 1, borderColor: tile.line, borderRadius: 15 },
  current: { borderColor: tile.forest, borderWidth: 2 },
  picture: { aspectRatio: 1.18, position: 'relative', overflow: 'hidden', borderTopLeftRadius: 13, borderTopRightRadius: 13 },
  inset: { position: 'absolute', width: '83%', height: '83%', top: '8.5%', left: '8.5%' },
  order: { position: 'absolute', top: 7, left: 7, minWidth: 25, minHeight: 25, paddingHorizontal: 5,
    borderRadius: 7, backgroundColor: tile.paper, justifyContent: 'center', alignItems: 'center' },
  orderText: { color: tile.forest, fontFamily: fonts.black, fontSize: 13 },
  caption: { gap: 3, paddingHorizontal: 9, paddingTop: 7, paddingBottom: 10 },
  topic: { color: tile.ink, fontFamily: fonts.black, fontSize: 15, lineHeight: 19 },
  name: { color: tile.muted, fontFamily: fonts.bold, fontSize: 13, lineHeight: 17 },
  check: { alignSelf: 'flex-end', position: 'absolute', top: -23, right: 6, backgroundColor: tile.paper, borderRadius: 8 },
});
