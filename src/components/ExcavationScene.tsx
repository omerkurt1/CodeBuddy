import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { Copy } from './ui';
import { directions, start, treasureMap, type DigMove, type Position } from '../data/treasure';
import { fonts } from '../theme';
import { foxFrames, chestFrames, rockArt, soilArt, surfaceArt } from '../data/excavationArt';

export const digMotion = { strike: 470, travel: 300 };
export type DigPhase = 'idle' | 'strike' | 'travel';
export const sniffDuration = 780;
const cheerDuration = 720;
const skyMargin = 0.19;
export const mineColors = {
  page: '#141E2B', panel: '#202B3B', code: '#141D2B', border: '#485971', field: '#7186A0',
  text: '#F1F5FC', muted: '#C2D0E2', mint: '#A8EBE0', ink: '#211A2A', gold: '#FFCD5B',
  rust: '#FFB4A1', rustPanel: '#532F37', goodPanel: '#254741', active: '#334960',
  shade: '#1B2636', earth: '#90443945', earthEdge: '#F3AF845E', stone: '#40394EB0',
  passage: '#372533', passageRim: '#B5785F',
  target: '#FFE2A0', grassShadow: '#283B37AB', gravel: '#FFD29A', particle: '#694135',
};

const native = Platform.OS !== 'web';
const sameCell = (a: Position | undefined, x: number, y: number) => a?.x === x && a.y === y;

function useSprite(frames: readonly number[], duration: number, reduced: boolean) {
  const [frame, setFrame] = useState<{ sequence: readonly number[]; index: number }>();
  useEffect(() => {
    if (frames.length < 2 || reduced) return;
    const timers = frames.slice(1).map((_, index) =>
      setTimeout(() => setFrame({ sequence: frames, index: index + 1 }), (index + 1) * duration / frames.length));
    return () => {
      timers.forEach(clearTimeout);
      setFrame(undefined);
    };
  }, [duration, frames, reduced]);
  return frames[reduced ? frames.length - 1 : frame?.sequence === frames ? frame.index : 0];
}

type SceneProps = {
  position: Position;
  tunnel: readonly DigMove[];
  active?: DigMove;
  blockedTarget?: Position;
  lastDirection?: DigMove['direction'];
  phase: DigPhase;
  sniffing: boolean;
  found: boolean;
  reduced: boolean;
  wide: boolean;
};

export function ExcavationScene({ position, tunnel, active, blockedTarget, lastDirection, phase, sniffing, found, reduced, wide }: SceneProps) {
  const [width, setWidth] = useState(0);
  const [actor] = useState(() => new Animated.ValueXY());
  const [dust] = useState(() => new Animated.Value(0));
  const columns = treasureMap[0].length;
  const stride = width / columns;
  const rowHeight = wide ? 0.72 : 0.76;
  const rise = stride * rowHeight;
  const boardHeight = treasureMap.length * rowHeight + skyMargin;
  const horizon = (rowHeight + skyMargin) / boardHeight;

  useEffect(() => {
    const target = { x: position.x * stride, y: position.y * rise };
    if (phase !== 'travel' || reduced) {
      actor.setValue(target);
      return;
    }
    const animation = Animated.timing(actor, {
      toValue: target, duration: digMotion.travel - 25, easing: Easing.out(Easing.cubic), useNativeDriver: native,
    });
    animation.start();
    return () => animation.stop();
  }, [actor, phase, position.x, position.y, reduced, rise, stride]);

  useEffect(() => {
    dust.setValue(0);
    if (phase !== 'strike' || reduced) return;
    const animation = Animated.sequence([
      Animated.delay(135),
      Animated.timing(dust, { toValue: 1, duration: 305, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [dust, phase, reduced]);

  const focus = active?.target ?? blockedTarget;
  const striking = phase === 'strike';
  const facing = active?.direction ?? lastDirection;
  const direction = facing ? directions[facing] : directions.sağ;
  const blocked = active?.type === 'blocked';
  const frames = found ? foxFrames.found : sniffing ? foxFrames.sniff
    : striking ? (blocked ? foxFrames.blocked : foxFrames.dig)
    : phase === 'travel' ? foxFrames.walk : foxFrames.ready;
  const duration = found ? cheerDuration : sniffing ? sniffDuration : striking ? digMotion.strike : digMotion.travel;
  const art = useSprite(frames, duration, reduced);
  const treasureArt = useSprite(chestFrames, 485, reduced || !found);
  const tilt = active && direction.y !== 0 ? direction.y * (striking ? 33 : 24) : 0;

  return (
    <View style={styles.stage}>
      <View
        accessible accessibilityRole="image"
        accessibilityLabel={'Kazı alanı. Tilki ' + (position.y + 1) + '. satırda, ' + (position.x + 1) +
          '. sütunda. Sandık 4. satırda, 4. sütunda. Üçüncü sütunda, ikinci ve üçüncü satırda kaya var.'}
        onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
        style={[styles.board, { aspectRatio: columns / boardHeight }]}
      >
        <View pointerEvents="none" style={styles.world}>
          <Image accessible={false} source={soilArt} contentFit="fill" style={[styles.soil, { height: `${(1 - horizon) * 100}%` }]} />
          <Image accessible={false} source={surfaceArt} contentFit="fill" style={[styles.surface, { height: `${horizon * 100}%` }]} />
        </View>
        <View style={{ height: stride * skyMargin }} />
        {treasureMap.map((row, y) => (
          <View key={y} style={styles.row}>
            {row.map((cell, x) => {
              const opened = (column: number, row: number) =>
                tunnel.some((move) => move.type !== 'blocked' && sameCell(move.target, column, row));
              const dug = opened(x, y);
              const entry = y === 1 && x === start.x;
              const focused = sameCell(focus, x, y);
              const stone = cell === 'rock';
              return (
                <View key={x} style={styles.cell}>
                  {cell !== 'surface' && (
                    <View style={[styles.earth, dug && styles.passage, stone && styles.stone,
                      focused && styles.target, focused && (blocked || !!blockedTarget) && styles.blocked,
                      cell === 'treasure' && styles.treasure]}>
                      {stone && <Image source={rockArt} contentFit="contain" style={styles.rock} />}
                      {cell === 'treasure' && (
                        <Image source={found ? treasureArt : chestFrames[0]}
                          contentFit="contain" style={styles.chest} testID="excavation-chest" />
                      )}
                    </View>
                  )}
                  {dug && (entry || opened(x, y - 1)) && (
                    <View style={[styles.joinAbove, entry && { height: rise * 0.14 }]} />
                  )}
                  {dug && opened(x - 1, y) && <View style={styles.joinLeft} />}
                  {striking && focused && !reduced && (
                    <Animated.View pointerEvents="none" style={[styles.dust, {
                      opacity: dust.interpolate({ inputRange: [0, 0.24, 1], outputRange: [0, 0.95, 0] }),
                      transform: [
                        { translateX: dust.interpolate({ inputRange: [0, 1], outputRange: [-direction.x * stride * .26, -direction.x * stride * .68] }) },
                        { translateY: dust.interpolate({ inputRange: [0, 1], outputRange: [-direction.y * rise * .3, -direction.y * rise * .7 - 7] }) },
                        { scale: dust.interpolate({ inputRange: [0, 1], outputRange: [0.52, 1.25] }) },
                      ],
                    }]}>
                      <View style={[styles.chip, styles.firstChip]} />
                      <View style={[styles.chip, styles.secondChip]} />
                      {!stone && <View style={[styles.chip, styles.thirdChip]} />}
                    </Animated.View>
                  )}
                </View>
              );
            })}
          </View>
        ))}
        {stride > 0 && (
          <Animated.View pointerEvents="none" testID="excavation-buddy" style={[styles.actor, {
            width: stride, height: rise, top: stride * skyMargin,
            transform: [{ translateX: actor.x }, { translateY: actor.y }],
          }]}>
            {position.y === start.y && <View style={styles.shadow} />}
            <View style={[styles.actorArt, {
              transform: [
                { translateX: found ? -stride * .38 : 0 },
                { translateY: position.y === start.y ? rise * .14 : found ? rise * .13 : 0 },
                { rotate: `${tilt}deg` },
                { scaleX: direction.x === -1 ? -1 : 1 },
              ],
            }]}>
              <Image accessible={false} source={art} contentFit="contain" style={styles.fox} />
            </View>
            {found && <Feather name="star" accessibilityElementsHidden size={19} color={mineColors.gold} style={styles.spark} />}
          </Animated.View>
        )}
      </View>

      <View style={styles.legend}>
        <Legend icon="octagon" label="Sert kaya" />
        <Legend icon="package" label="Sandık" />
        {tunnel.length > 0 && <Legend icon="minus" label="Açılan tünel" />}
      </View>
    </View>
  );
}

function Legend({ icon, label }: { icon: 'octagon' | 'package' | 'minus'; label: string }) {
  return (
    <View style={styles.legendItem}>
      <Feather name={icon} size={14} color={mineColors.gold} />
      <Copy style={styles.legendText}>{label}</Copy>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { backgroundColor: '#AD6953', borderRadius: 14, borderWidth: 1, borderColor: mineColors.border,
    overflow: 'hidden' },
  board: { width: '100%', alignSelf: 'center' },
  world: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: '#88CFE5' },
  surface: { position: 'absolute', top: 0, width: '100%' },
  soil: { position: 'absolute', bottom: 0, width: '100%' },
  row: { flex: 1, minHeight: 0, flexDirection: 'row' },
  cell: { flex: 1, minWidth: 0, padding: 3 },
  earth: { flex: 1, borderRadius: 9, borderWidth: 1, borderColor: mineColors.earthEdge, backgroundColor: mineColors.earth,
    justifyContent: 'center', alignItems: 'center' },
  passage: { backgroundColor: mineColors.passage, borderColor: mineColors.passageRim, borderTopWidth: 4 },
  joinAbove: { position: 'absolute', bottom: '93%', left: '16%', width: '68%', height: 13, backgroundColor: mineColors.passage },
  joinLeft: { position: 'absolute', right: '93%', top: '17%', height: '66%', width: 16, backgroundColor: mineColors.passage },
  stone: { backgroundColor: mineColors.stone },
  target: { borderColor: mineColors.target, borderWidth: 2 },
  blocked: { borderColor: mineColors.rust },
  treasure: { borderColor: mineColors.gold },
  rock: { width: '90%', height: '90%' },
  chest: { width: '91%', height: '94%' },
  actor: { position: 'absolute', left: 0, top: 0, alignItems: 'center', justifyContent: 'center' },
  actorArt: { width: '125%', height: '112%', justifyContent: 'center', alignItems: 'center' },
  fox: { width: '100%', height: '100%' },
  shadow: { position: 'absolute', bottom: '3%', width: '58%', height: '7%', borderRadius: 20, backgroundColor: mineColors.grassShadow },
  spark: { position: 'absolute', top: 0, right: 5 },
  dust: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'center', alignItems: 'center' },
  chip: { width: 7, height: 7, backgroundColor: mineColors.gravel, position: 'absolute', borderRadius: 2, borderColor: mineColors.particle, borderWidth: 1 },
  firstChip: { top: '24%', left: '28%', transform: [{ rotate: '25deg' }] },
  secondChip: { bottom: '29%', right: '29%', transform: [{ rotate: '-12deg' }] },
  thirdChip: { top: '43%', right: '17%', width: 5, height: 5 },
  legend: { flexDirection: 'row', backgroundColor: mineColors.shade, paddingHorizontal: 12,
    paddingVertical: 8, flexWrap: 'wrap', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontFamily: fonts.bold, color: mineColors.text, fontSize: 12, lineHeight: 17 },
});
