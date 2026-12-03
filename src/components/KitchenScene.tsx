import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { ingredientDrops, kitchenCounters, kitchenDishes, kitchenPanda, pizzaBox } from '../data/kitchenArt';
import type { KitchenCommand, KitchenLevel } from '../data/kitchen';

type Props = {
  level: KitchenLevel;
  stage: number;
  command?: KitchenCommand;
  reduced: boolean;
  served: boolean;
  portions?: number;
};

const native = Platform.OS !== 'web';
export const kitchenMotion = 640;

export function KitchenScene({ level, stage, command, reduced, served, portions }: Props) {
  const [motion] = useState(() => new Animated.Value(1));
  const [pose, setPose] = useState({ key: '', frame: 0 });
  const drop = command === 'peynir_ekle' || command === 'sucuk_ekle' || command === 'somon_ekle'
    ? ingredientDrops[command]
    : undefined;
  const clip = served ? 'yes' : command === 'dilimle' ? 'chop' : command ? 'work' : 'idle';
  const frames = kitchenPanda[clip];

  useEffect(() => {
    if (!command || reduced) {
      motion.setValue(1);
      return;
    }
    motion.setValue(0);
    const animation = Animated.timing(motion, {
      toValue: 1, duration: kitchenMotion - 50, easing: Easing.out(Easing.cubic), useNativeDriver: native,
    });
    animation.start();
    return () => animation.stop();
  }, [command, motion, reduced, stage]);

  const poseKey = level + ':' + stage + ':' + clip;

  useEffect(() => {
    if (level !== 'sushi' || reduced || frames.length < 2) return;
    const timers = frames.slice(1).map((_, index) => setTimeout(() => setPose({ key: poseKey, frame: index + 1 }), (kitchenMotion / frames.length) * (index + 1)));
    return () => { timers.forEach(clearTimeout); };
  }, [frames, level, poseKey, reduced]);

  const dish = portions ? require('../../assets/kitchen/sushi-plate.webp')
    : level === 'pizza' && served ? pizzaBox : kitchenDishes[level][stage];
  const folding = command === 'rulo_yap' || command === 'kutula';
  const rising = command === 'pisir';
  const dropOpacity = motion.interpolate({ inputRange: [0, .12, .53, .74, 1], outputRange: [0, 1, 1, 0, 0] });
  const dropTravel = motion.interpolate({ inputRange: [0, .62, 1], outputRange: [-68, 7, 7] });
  const opacity = motion.interpolate({ inputRange: [0, drop ? .55 : .22, drop ? .76 : .48, 1], outputRange: [0, 0, 1, 1] });
  const travel = motion.interpolate({ inputRange: [0, 1], outputRange: [folding ? -12 : 8, 0] });
  const scale = motion.interpolate({ inputRange: [0, .62, 1], outputRange: [rising ? .87 : .97, 1.017, 1] });

  return (
    <View style={styles.scene} accessible accessibilityRole="image"
      accessibilityLabel={level === 'pizza' ? 'Pizza hazırlık tezgâhı' : 'Panda ve sushi hazırlık tezgâhı'}>
      <Image source={kitchenCounters[level]} contentFit="fill" style={styles.background} />
      {level === 'sushi' && (
        <Image source={frames[pose.key === poseKey && !reduced ? pose.frame : 0]} style={styles.panda} contentFit="contain" accessible={false} />
      )}
      {command && stage > 0 && !reduced && (
        <Animated.View style={[styles.dish, { opacity: Animated.subtract(1, opacity) }]}>
          <Image source={kitchenDishes[level][stage - 1]} contentFit="contain" style={styles.dishImage} accessible={false} />
        </Animated.View>
      )}
      <Animated.View style={[styles.dish, {
        transform: [{ translateY: travel }, { scale }],
        opacity,
      }]}>
        <Image source={dish} contentFit="contain" style={styles.dishImage} accessible={false} testID="kitchen-dish" />
        {!!portions && (
          <View style={styles.portions}>
            {Array.from({ length: Math.min(portions, 12) }, (_, index) => (
              <Image key={index} source={require('../../assets/kitchen/sushi-slice.webp')} contentFit="contain"
                style={[styles.slice, portions > 6 && styles.smallSlice]} accessible={false} testID="sushi-portion" />
            ))}
          </View>
        )}
      </Animated.View>
      {!!drop && !reduced && (
        <Animated.View pointerEvents="none" style={[styles.drop, { opacity: dropOpacity, transform: [{ translateY: dropTravel }] }]}>
          <Image source={drop} style={styles.dishImage} contentFit="contain" accessible={false} />
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', aspectRatio: 1040 / 690, backgroundColor: '#172D36', overflow: 'hidden' },
  background: { width: '100%', height: '100%' },
  dish: { position: 'absolute', top: '31%', width: '48%', height: '52%', left: '26%' },
  dishImage: { width: '100%', height: '100%' },
  panda: { position: 'absolute', right: '6%', top: '1%', width: '34%', height: '50%' },
  drop: { position: 'absolute', top: '46%', left: '43%', width: '14%', height: '17%' },
  portions: { position: 'absolute', top: '18%', bottom: '21%', left: '18%', right: '18%',
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignContent: 'center' },
  slice: { width: '32%', height: '48%' },
  smallSlice: { width: '24%', height: '32%' },
});
