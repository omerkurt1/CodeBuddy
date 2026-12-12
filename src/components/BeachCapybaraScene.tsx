import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { BuddySprite } from './BuddySprite';
import { useReducedLessonMotion } from './LessonIntro';
import { Action, Copy } from './ui';
import { fonts } from '../theme';
import { useThemePalette } from '../ThemeProvider';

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
  const p = useThemePalette();
  const [greeting, setGreeting] = useState(-1);
  const height = Math.round(width * (compact ? .62 : .64));
  const message = greeting < 0 ? undefined : greetings[greeting % greetings.length];

  const small = width < 420;
  return <View style={[styles.wrap, { width }]}>
    <Action onPress={() => setGreeting((previous) => previous + 1)}
      accessibilityLabel="Buddy’ye selam ver" focusColor={p.focus} style={[styles.frame, { width, height, backgroundColor: p.tints.sky, borderColor: p.line, borderBottomColor: p.depth }]}>
      <Image source={beach} contentFit="cover" style={StyleSheet.absoluteFill} accessible={false} priority="high" />
      <View pointerEvents="none" style={styles.buddy}>
        <BuddySprite size={Math.round(height * .93)} motion={!reduced && message ? 'greet' : undefined} cue={greeting} />
      </View>
      {/* Balon sahnenin içinde, Buddy’nin başının sağında durur; açılınca sayfa kaymaz. */}
      {!!message && <View pointerEvents="none" accessibilityLiveRegion="polite"
        style={[styles.bubble, { width: Math.round(width * .32), backgroundColor: p.surface, borderColor: p.line }]}>
        <View style={[styles.tail, { backgroundColor: p.surface, borderColor: p.line }]} />
        <Copy style={[styles.bubbleText, small && styles.bubbleTextSmall, { color: p.ink }]}>{message}</Copy>
      </View>}
    </Action>
    <Copy style={[styles.caption, { color: p.muted }]}>Buddy’ye selam vermek için dokun</Copy>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 10 },
  frame: { borderRadius: 22, overflow: 'hidden', borderWidth: 1.5, borderBottomWidth: 5 },
  buddy: { position: 'absolute', bottom: '5%', right: '29%' },
  bubble: { position: 'absolute', top: '12%', right: '4%', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 9,
    boxShadow: '0 6px 16px rgba(30, 42, 32, 0.18)' },
  tail: { position: 'absolute', left: -7, top: 18, width: 12, height: 12, borderLeftWidth: 1.5, borderBottomWidth: 1.5,
    transform: [{ rotate: '45deg' }] },
  bubbleText: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  bubbleTextSmall: { fontSize: 12, lineHeight: 16 },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: fonts.bold },
});
