import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Pressable, StyleSheet, View } from 'react-native';
import { Copy } from './ui';
import { colors, fonts } from '../theme';

const beachHeroImage = require('../../assets/sahil-kapibara.png');

const greetings = [
  'Merhaba! Bir satır kodla ne değişir, birlikte bakalım mı?',
  'Pusulam hazır. Sen de ilk oyununu seçmeye hazır mısın?',
  'Hata yapmaktan çekinme, her deneme yeni bir keşiftir!',
];

export function BeachCapybaraScene({
  width,
  compact = false,
}: {
  width: number;
  compact?: boolean;
}) {
  const [reduceMotion, setReduceMotion] = useState(true);
  const [greetingIndex, setGreetingIndex] = useState(0);
  const [showBubble, setShowBubble] = useState(false);

  const [settle] = useState(() => new Animated.Value(0));
  const [breath] = useState(() => new Animated.Value(0));
  const [nod] = useState(() => new Animated.Value(0));

  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (active) setReduceMotion(reduced);
      })
      .catch(() => {
        if (active) setReduceMotion(false);
      });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      settle.setValue(1);
      breath.setValue(0);
      return;
    }

    settle.setValue(0);
    Animated.timing(settle, {
      toValue: 1,
      duration: 950,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reduceMotion, settle, breath]);

  function handleWave() {
    setShowBubble(true);
    setGreetingIndex((current) => (current + 1) % greetings.length);

    if (reduceMotion) return;
    nod.setValue(0);
    Animated.sequence([
      Animated.timing(nod, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(nod, {
        toValue: 0,
        duration: 240,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }

  const translateY = Animated.add(
    settle.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }),
    Animated.add(
      breath.interpolate({ inputRange: [0, 1], outputRange: [0, -3.5] }),
      nod.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }),
    ),
  );

  const scale = breath.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.012],
  });

  const frameHeight = compact ? Math.round(width * 0.62) : Math.round(width * 0.64);

  return (
    <View style={[styles.wrap, { width }]}>
      {showBubble && (
        <View style={styles.bubble}>
          <Copy style={styles.bubbleText}>{greetings[greetingIndex]}</Copy>
        </View>
      )}
      <Pressable
        onPress={handleWave}
        accessibilityRole="button"
        accessibilityLabel="Sahilde elinde ahşap pusula tutan sevimli kapibara. Selamlamak için dokun."
        style={[styles.frame, { width, height: frameHeight }]}
      >
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ translateY }, { scale }] },
          ]}
        >
          <Image
            source={beachHeroImage}
            resizeMode="cover"
            style={[styles.image, compact && styles.compactImage]}
            accessible={false}
          />
        </Animated.View>
      </Pressable>
      <Copy style={styles.caption}>Kapibara dostuna selam vermek için dokun</Copy>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 10,
  },
  frame: {
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: colors.sky,
    borderWidth: 1,
    borderColor: colors.line,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  compactImage: {
    transform: [{ scale: 1.06 }],
  },
  bubble: {
    alignSelf: 'flex-end',
    maxWidth: 320,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleText: {
    fontFamily: fonts.bold,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
    fontFamily: fonts.bold,
  },
});
