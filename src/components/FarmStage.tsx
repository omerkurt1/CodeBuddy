import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import layout from '../../assets/farm/layout.json';
import { farmStepMs, type FarmCommand } from '../data/farm';

const animals = [
  { name: 'hen', image: require('../../assets/farm/hen.webp'), command: 'tavuklara_yem_ver', move: [2.1, 0.9] },
  { name: 'chick', image: require('../../assets/farm/chick.webp'), command: 'tavuklara_yem_ver', move: [-3.3, 0.4] },
  { name: 'sheep', image: require('../../assets/farm/sheep.webp'), command: 'koyunu_agila_al', move: [2.4, -4.6] },
  { name: 'cow', image: require('../../assets/farm/cow.webp'), command: 'inegi_yemlige_gotur', move: [-2.0, 2.2] },
  { name: 'duck', image: require('../../assets/farm/duck.webp'), command: 'ordegi_golete_gotur', move: [2.35, -9.1] },
] as const;

function Animal({ animal, active, done, reduced, width }: {
  animal: typeof animals[number]; active: boolean; done: boolean; reduced: boolean; width: number;
}) {
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    if (!active || reduced) return;
    const start = Date.now();
    const timer = setInterval(() => setFrame(Math.min(10, Math.floor((Date.now() - start) * 11 / farmStepMs))), farmStepMs / 11);
    return () => clearInterval(timer);
  }, [active, reduced]);

  const [left, top, w, h] = layout[animal.name];
  const startTop = animal.name === 'duck' ? top + 5.2 : top;
  const progress = done || (reduced && active) ? 1 : active ? frame / 10 : 0;
  const index = active && !reduced ? frame : 0;
  return (
    <View testID={'farm-' + animal.name} style={[styles.crop, {
      width: `${w}%`, height: `${h}%`, left: `${left}%`, top: `${startTop}%`,
      transform: [
        { translateX: animal.move[0] * width * progress / 100 },
        { translateY: animal.move[1] * width * (750 / 1200) * progress / 100 },
      ],
    }]}>
      <Image accessible={false} source={animal.image} contentFit="fill" style={{
        position: 'absolute', width: '400%', height: '300%',
        transform: [
          { translateX: -(index % 4) * w * width / 100 },
          { translateY: -Math.floor(index / 4) * h * width * (750 / 1200) / 100 },
        ],
      }} />
    </View>
  );
}

export function FarmStage({ active, done, reduced, feedCount = 0 }: {
  active?: FarmCommand; done: readonly FarmCommand[]; reduced: boolean; feedCount?: number;
}) {
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.stage} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessible accessibilityRole="image" accessibilityLabel="Çiftlikte tavuk, civciv, koyun, inek ve ördek">
      <Image accessible={false} source={require('../../assets/farm/yard.webp')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <View style={styles.feed} testID="farm-feed" accessible={false}>
        {Array.from({ length: Math.min(12, Math.max(0, feedCount)) }, (_, index) =>
          <View key={index} style={styles.grain} testID="farm-grain" />)}
      </View>
      {animals.map((animal) => (
        <Animal key={animal.name + (active === animal.command ? '-active' : '')} animal={animal}
          width={width} active={active === animal.command} done={done.includes(animal.command)} reduced={reduced} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 1200 / 750, backgroundColor: '#B9E4F1', overflow: 'hidden' },
  crop: { position: 'absolute', overflow: 'hidden' },
  feed: { position: 'absolute', left: '17%', top: '58%', width: '12%', flexDirection: 'row', flexWrap: 'wrap', gap: 2 },
  grain: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#F6D451', borderWidth: 1, borderColor: '#94732A' },
});
