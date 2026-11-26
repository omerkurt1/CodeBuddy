import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

const atlas = require('../../assets/codebuddy-atlas.png');

export function GameArt({ index, label }: { index: number; label: string }) {
  const [size, setSize] = useState(0);
  const column = index % 3;
  const row = Math.floor(index / 3);

  return (
    <View
      accessibilityLabel={label}
      accessibilityRole="image"
      onLayout={(event) => setSize(event.nativeEvent.layout.width)}
      style={styles.frame}
    >
      {size > 0 && (
        <Image
          source={atlas}
          accessible={false}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            width: size * 3,
            height: size * 2,
            left: -column * size,
            top: -row * size,
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 1, overflow: 'hidden' },
});
