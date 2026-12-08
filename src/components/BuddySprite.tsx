import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

const atlas = require('../../assets/lesson-mascots/buddy-pixel.webp');
const strawHat = require('../../assets/lesson-classroom/sahil-hasir-sapka.webp');
const hatPositions = [[.245, -.035], [.226, .075], [.205, -.055], [.245, -.035], [.245, -.035], [.245, -.035]] as const;
const frames = {
  greet: [[160, 3], [270, 4], [430, 5], [560, 4], [700, 5], [830, 3], [960, 0]],
  nod: [[240, 1], [380, 0], [480, 2], [640, 0]],
} as const;

type Motion = keyof typeof frames;

export function BuddySprite({ size, motion, cue = 0, label, wearHat = false }: {
  size: number; motion?: Motion; cue?: number; label?: string; wearHat?: boolean;
}) {
  const [pose, setPose] = useState<{ motion: Motion; cue: number; frame: number }>();
  const frame = motion && pose?.motion === motion && pose.cue === cue ? pose.frame : 0;

  useEffect(() => {
    if (!motion) return;
    const timers = frames[motion].map(([at, next]) => setTimeout(() => {
      setPose({ motion, cue, frame: next });
    }, at));
    return () => timers.forEach(clearTimeout);
  }, [motion, cue]);

  const [hatLeft, hatTop] = hatPositions[frame];
  return <View style={{ width: size, height: size }} pointerEvents="none"
    accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label}
    testID="buddy-pixel-sprite">
    <View style={s.tile}>
      <Image source={atlas} contentFit="fill" accessible={false} cachePolicy="memory"
      testID={`buddy-pixel-frame-${frame}`} style={{
        position: 'absolute', width: size * 3, height: size * 2,
        left: -(frame % 3) * size, top: -Math.floor(frame / 3) * size,
      }} />
    </View>
    {wearHat && <Image source={strawHat} accessible={false} contentFit="fill"
      style={{ position: 'absolute', width: size * .485, height: size * .245,
        left: size * hatLeft, top: size * hatTop }} testID="buddy-straw-hat" />}
  </View>;
}

const s = StyleSheet.create({ tile: { ...StyleSheet.absoluteFill, overflow: 'hidden' } });
