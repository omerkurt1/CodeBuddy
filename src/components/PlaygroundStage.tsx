import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type DimensionValue } from 'react-native';
import { lanes, type Lane, type RailFrame, type RoomFrame } from '../data/playground';
import { fonts } from '../theme';
import { Copy } from './ui';

const roomSlots: [number, number][] = require('../../assets/playground/room-slots.json');
const propsArt = {
  koltuk: require('../../assets/playground/chair.webp'),
  lamba: require('../../assets/playground/lamp.webp'),
  dolap: require('../../assets/playground/books.webp'),
};
export const roomScene = { background: require('../../assets/playground/room.webp'), actor: propsArt.koltuk };
export const railScene = {
  background: require('../../assets/playground/rails.webp'),
  actor: require('../../assets/playground/runner.webp'),
};
const train = require('../../assets/playground/train.webp');
const barrier = require('../../assets/playground/barrier.webp');
const star = require('../../assets/playground/star.webp');
const sprint = [
  require('../../assets/playground/run-0.webp'), require('../../assets/playground/run-1.webp'),
  require('../../assets/playground/run-2.webp'), require('../../assets/playground/run-3.webp'),
  require('../../assets/playground/run-4.webp'), require('../../assets/playground/run-5.webp'),
  require('../../assets/playground/run-6.webp'), require('../../assets/playground/run-7.webp'),
];
const jump = [
  require('../../assets/playground/jump-0.webp'), require('../../assets/playground/jump-1.webp'),
  require('../../assets/playground/jump-2.webp'), require('../../assets/playground/jump-3.webp'),
];
const pct = (value: number): DimensionValue => `${value}%`;
const nativeMotion = Platform.OS !== 'web';

function Piece({ frame, index, reduced }: { frame: RoomFrame; index: number; reduced: boolean }) {
  const [motion] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      motion.setValue(1);
      return;
    }
    const animation = Animated.timing(motion, { toValue: 1, duration: 430, easing: Easing.out(Easing.cubic), useNativeDriver: nativeMotion });
    animation.start();
    return () => animation.stop();
  }, [motion, reduced]);
  const [x, y] = roomSlots[index];
  return (
    <Animated.View style={[
      styles.piece, { left: pct(x - 13.15), top: pct(y - 32) },
      { transform: [{ translateY: motion.interpolate({ inputRange: [0, 1], outputRange: [-42, 0] }) }] },
    ]}>
      <Image source={propsArt[frame.item]} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
    </Animated.View>
  );
}

export function RoomStage({ frames, reduced }: { frames: readonly RoomFrame[]; reduced: boolean }) {
  return (
    <View style={[styles.stage, styles.room]} accessibilityLabel={`Odada ${frames.length} eşya var`}>
      <Image testID="playground-background" source={roomScene.background} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
      {frames.map((frame, index) => <Piece key={index} frame={frame} index={index} reduced={reduced} />)}
      {roomSlots.map(([x, y], index) => (
        <View key={index} style={[styles.slot, { left: pct(x - 2.75), top: pct(y + 3) },
          frames[index] && (frames[index].correct ? styles.correctSlot : styles.wrongSlot)]}>
          <Copy style={styles.slotNumber}>{index + 1}</Copy>
        </View>
      ))}
    </View>
  );
}

const playerX: Record<Lane, number> = { sol: 21, orta: 50, sag: 79 };
const distanceX: Record<Lane, number> = { sol: 34, orta: 50, sag: 66 };

export function RailStage({ frame, previous, upcoming, reduced, duration, victory }: {
  frame?: RailFrame; previous?: RailFrame; upcoming?: RailFrame['obstacle']; reduced: boolean; duration: number; victory: boolean;
}) {
  const [motion] = useState(() => new Animated.Value(0));
  const [sprite, setSprite] = useState(0);
  const from = frame?.from ?? previous?.lane ?? 'orta';
  const lane = frame?.lane ?? from;
  const obstacle = frame?.obstacle ?? upcoming;
  useEffect(() => {
    motion.setValue(frame && reduced ? 1 : 0);
    if (!frame || reduced) return;
    const movement = Animated.timing(motion, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: false });
    movement.start();
    const loop = setInterval(() => setSprite((value) => value + 1), 78);
    return () => { movement.stop(); clearInterval(loop); };
  }, [duration, frame, motion, reduced]);
  const moving = !!frame && !reduced;
  const actor = victory ? railScene.actor
    : frame?.jump && moving ? jump[sprite % jump.length] : sprint[moving ? sprite % sprint.length : 0];
  const obstacles = obstacle?.kind === 'vagon' ? lanes.filter((track) => track !== obstacle.open) : [from];
  return (
    <View style={[styles.stage, styles.rail]}>
      <Image testID="playground-background" source={railScene.background} style={StyleSheet.absoluteFill} contentFit="fill" accessible={false} />
      {obstacle && obstacles.map((track) => (
        <Animated.View key={track} style={[
          styles.railObject, {
            left: moving ? motion.interpolate({ inputRange: [0, 1], outputRange: [`${distanceX[track] - 12}%`, `${playerX[track] - 12}%`] }) : pct(distanceX[track] - 12),
            top: moving ? motion.interpolate({ inputRange: [0, 1], outputRange: ['27%', '51%'] }) : '27%',
            transform: [{ scale: moving ? motion.interpolate({ inputRange: [0, 1], outputRange: [.65, 1.3] }) : .75 }],
          },
        ]}>
          <Image source={obstacle.kind === 'vagon' ? train : barrier} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
        </Animated.View>
      ))}
      {(frame?.correct || victory) && <Animated.View style={[styles.star, victory && styles.victoryStar, { left: pct(playerX[lane] - 6), opacity: moving ? motion.interpolate({
        inputRange: [0, .45, .75, 1], outputRange: [0, 0, 1, 0],
      }) : 1 }]}>
        <Image source={star} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
      </Animated.View>}
      <Animated.View style={[styles.player, {
        left: moving ? motion.interpolate({ inputRange: [0, .68, 1], outputRange: [`${playerX[from] - 16}%`, `${playerX[lane] - 16}%`, `${playerX[lane] - 16}%`] }) : pct(playerX[lane] - 16),
        top: moving && frame.jump ? motion.interpolate({ inputRange: [0, .48, 1], outputRange: ['40%', '21%', '40%'] }) : '40%',
      }]}>
        <Image testID="rail-actor" source={actor} style={StyleSheet.absoluteFill} contentFit="contain" accessible={false} />
      </Animated.View>
      {lanes.map((track, index) => <View key={track} style={[styles.track, { left: pct(playerX[track] - 3) }]}>
        <Copy style={styles.trackText}>{index + 1}</Copy>
      </View>)}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 1.6, overflow: 'hidden', borderRadius: 14 },
  room: { backgroundColor: '#C0CDEB' },
  rail: { backgroundColor: '#A6C7EE' },
  slot: { position: 'absolute', width: '5.5%', aspectRatio: 1, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#E2EBFF' },
  correctSlot: { backgroundColor: '#DBF9D7' },
  wrongSlot: { backgroundColor: '#FFDDD9' },
  slotNumber: { color: '#26396C', fontFamily: fonts.black, fontSize: 12 },
  piece: { position: 'absolute', width: '26.3%', aspectRatio: 1 },
  railObject: { position: 'absolute', width: '24%', aspectRatio: 1 },
  player: { position: 'absolute', width: '32%', aspectRatio: 1 },
  star: { position: 'absolute', width: '12%', aspectRatio: 1, top: '43%' },
  victoryStar: { top: '27%', transform: [{ scale: 1.45 }] },
  track: { position: 'absolute', bottom: '3%', width: '6%', borderRadius: 12, backgroundColor: '#183B66', alignItems: 'center' },
  trackText: { color: '#FFFFFF', fontFamily: fonts.black, fontSize: 12 },
});
