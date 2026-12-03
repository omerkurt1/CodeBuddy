import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import layout from '../../assets/greenhouse/layout.json';
import { type GreenhouseFrame, type GreenhouseSnapshot } from '../data/greenhouse';

const cropArt = [
  [
    require('../../assets/greenhouse/tomato-1.webp'),
    require('../../assets/greenhouse/tomato-2.webp'),
    require('../../assets/greenhouse/tomato-3.webp'),
    require('../../assets/greenhouse/tomato-4.webp'),
  ],
  [
    require('../../assets/greenhouse/lettuce-1.webp'),
    require('../../assets/greenhouse/lettuce-2.webp'),
    require('../../assets/greenhouse/lettuce-3.webp'),
    require('../../assets/greenhouse/lettuce-4.webp'),
  ],
  [
    require('../../assets/greenhouse/flower-1.webp'),
    require('../../assets/greenhouse/flower-2.webp'),
    require('../../assets/greenhouse/flower-3.webp'),
    require('../../assets/greenhouse/flower-4.webp'),
  ],
] as const;

const canArt = require('../../assets/greenhouse/can.webp');
const sky = '#BEE9DB';
const rain = '#59D6F7';
const wetSoil = '#422626';
const hotLight = '#FEDA6644';
const coldLight = '#4CA7CC20';
const daybreak = '#FFECC8';
const aspectRatio = 5 / 3;

function Growth({ source, reduced, thirsty }: { source: number; reduced: boolean; thirsty: boolean }) {
  const [progress] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const motion = Animated.timing(progress, {
      toValue: 1, duration: 375, easing: Easing.out(Easing.back(1.35)), useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [source, progress, reduced]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, {
      opacity: thirsty ? .64 : 1,
      transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [.92, 1] }) },
        { rotate: thirsty ? '9deg' : '0deg' }],
    }]}>
      <Image source={source} accessible={false} allowDownscaling={false} testID="sera-plant-art"
        contentFit="fill" transition={reduced ? 0 : 100} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

function Pour({ x, y, reduced }: { x: number; y: number; reduced: boolean }) {
  const [progress] = useState(() => new Animated.Value(reduced ? .45 : 0));
  useEffect(() => {
    if (reduced) return;
    const motion = Animated.timing(progress, {
      toValue: 1, duration: 510, easing: Easing.inOut(Easing.quad), useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [progress, reduced]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={[styles.can, {
        left: `${x - 16}%`, top: `${y - 33}%`,
        transform: [{ rotate: progress.interpolate({ inputRange: [0, .54, 1], outputRange: ['-10deg', '-46deg', '-14deg'] }) }],
      }]}>
        <Image source={canArt} contentFit="contain" accessible={false} style={StyleSheet.absoluteFill} />
      </Animated.View>
      {[0, 1, 2].map((drop) => (
        <Animated.View key={drop} style={[styles.drop, {
          left: `${x - 2 + drop * 1.65}%`, top: `${y - 16 - drop * 1.3}%`,
          opacity: progress.interpolate({ inputRange: [0, .2, .76, 1], outputRange: [0, 1, 1, 0] }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-8 - drop * 3, 19] }) }],
        }]} />
      ))}
    </View>
  );
}

export function GreenhouseStage({ snapshot, frame, step, weather, reduced }: {
  snapshot: GreenhouseSnapshot; frame?: GreenhouseFrame; step: number; weather: string; reduced: boolean;
}) {
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (snapshot.day < 2 || reduced) return;
    light.setValue(.31);
    const transition = Animated.timing(light, { toValue: 0, duration: 550, useNativeDriver: true });
    transition.start();
    return () => transition.stop();
  }, [snapshot.day, light, reduced]);

  return (
    <View style={styles.stage} testID="sera-stage">
      <Image source={require('../../assets/greenhouse/scene.webp')} style={StyleSheet.absoluteFill}
        contentFit="fill" testID="sera-scene-art" accessibilityLabel="Cam çatılı sera ve üç saksı" />
      {snapshot.plants.map((plant, index) => {
        const [x, y] = layout.pots[index];
        return (
          <View key={index} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {plant.moisture >= 2 && plant.present && (
              <View style={[styles.wet, { left: `${x - 5}%`, top: `${y - 3.3}%` }]} />
            )}
            {plant.present && (
              <View style={[styles.plant, {
                left: `${x - layout.width / 2}%`,
                top: `${y - layout.width * layout.anchor * aspectRatio}%`,
                width: `${layout.width}%`,
              }]}>
                <Growth source={cropArt[index][plant.growth - 1]} thirsty={plant.thirsty} reduced={reduced} />
              </View>
            )}
          </View>
        );
      })}
      {weather !== 'Açık' && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: weather === 'Sıcak' ? hotLight : coldLight }]} />}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: daybreak, opacity: light }]} />
      {frame?.action === 'water' && frame.target !== undefined && (
        <Pour key={step} x={layout.pots[frame.target][0]} y={layout.pots[frame.target][1]} reduced={reduced} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio, overflow: 'hidden', backgroundColor: sky },
  plant: { position: 'absolute', aspectRatio: 1 },
  wet: { position: 'absolute', width: '10%', height: '7%', borderRadius: 50, opacity: .35, backgroundColor: wetSoil },
  can: { position: 'absolute', width: '19%', aspectRatio: 1 },
  drop: { position: 'absolute', width: 3, height: 9, borderRadius: 3, backgroundColor: rain },
});
