import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { DanceCommand } from '../data/dance';

const images = {
  idle: require('../../assets/dance/xbot-idle.webp'),
  giris: require('../../assets/dance/xbot-intro.webp'),
  ayak_oyunu: require('../../assets/dance/xbot-footwork.webp'),
  final_pozu: require('../../assets/dance/xbot-finish.webp'),
};

export const danceFrames = 28;

export function DanceStage({ command, frame }: { command?: DanceCommand; frame: number }) {
  const clip = command ?? 'idle';
  const index = command ? frame : 0;
  const [size, setSize] = useState(0);
  return (
    <View style={styles.stage} accessible accessibilityRole="image" accessibilityLabel="X Bot’un dans sahnesi">
      <Image source={require('../../assets/dance/stage.webp')} contentFit="fill" style={StyleSheet.absoluteFill} />
      <Image source={require('../../assets/dance/shadow.webp')} contentFit="fill" style={styles.shadow} />
      <View style={styles.sprite} testID={'dance-clip-' + clip} accessible={false}
        onLayout={({ nativeEvent }) => setSize(nativeEvent.layout.width)}>
        {Object.entries(images).map(([name, source]) => (
          <Image key={name} source={source} contentFit="fill" accessibilityIgnoresInvertColors
            style={{
              position: 'absolute',
              opacity: name === clip ? 1 : 0,
              width: name === 'idle' ? '100%' : '400%',
              height: name === 'idle' ? '100%' : '700%',
              transform: name !== 'idle' && name === clip ? [
                { translateX: -(index % 4) * size }, { translateY: -Math.floor(index / 4) * size },
              ] : undefined,
            }}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { width: '100%', aspectRatio: 1060 / 640, backgroundColor: '#172f42', overflow: 'hidden' },
  sprite: { position: 'absolute', width: '59%', left: '20.5%', bottom: '5%', aspectRatio: 1, overflow: 'hidden' },
  shadow: { position: 'absolute', bottom: '9%', left: '38%', width: '24%', height: '11%' },
});
