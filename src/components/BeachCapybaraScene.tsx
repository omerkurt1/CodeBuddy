import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { BuddySprite } from './BuddySprite';
import { useReducedLessonMotion } from './LessonIntro';
import { Action, Copy } from './ui';
import { colors, fonts } from '../theme';

const beach = require('../../assets/lesson-mascots/buddy-pixel-beach.webp');

const greetings = [
  'Merhaba! Bir satır kodla ne değişir, birlikte bakalım mı?',
  'Macera için hazırsan ilk oyununu seçelim.',
  'Her deneme yeni bir keşif!',
];

export function BeachCapybaraScene({ width, compact = false }: {
  width: number; compact?: boolean;
}) {
  const reduced = useReducedLessonMotion();
  const [greeting, setGreeting] = useState(-1);
  const height = Math.round(width * (compact ? .62 : .64));
  const message = greeting < 0 ? undefined : greetings[greeting % greetings.length];

  return <View style={[styles.wrap, { width }]}>
    {!!message && <View style={styles.bubble} accessibilityLiveRegion="polite">
      <Copy style={styles.bubbleText}>{message}</Copy>
    </View>}
    <Action onPress={() => setGreeting((previous) => previous + 1)}
      accessibilityLabel="Buddy’ye selam ver" style={[styles.frame, { width, height }]}>
      <Image source={beach} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} priority="high" />
      <View pointerEvents="none" style={styles.buddy}>
        <BuddySprite size={Math.round(height * .93)} motion={!reduced && message ? 'greet' : undefined} cue={greeting} />
      </View>
    </Action>
    <Copy style={styles.caption}>Buddy’ye selam vermek için dokun</Copy>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  frame: { borderRadius: 20, overflow: 'hidden', backgroundColor: colors.sky, borderWidth: 1, borderColor: colors.line },
  buddy: { position: 'absolute', bottom: '5%', right: '7%' },
  bubble: { alignSelf: 'flex-end', maxWidth: 320, backgroundColor: colors.white, borderWidth: 1,
    borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20, color: colors.ink },
  caption: { fontSize: 13, lineHeight: 18, color: colors.muted, fontFamily: fonts.bold },
});
