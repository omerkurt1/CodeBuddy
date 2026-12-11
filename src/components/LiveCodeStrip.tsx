import { useEffect, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import type { SkillLevel } from '../data/questionBank';
import { fonts } from '../theme';
import { Copy } from './ui';

export type LiveCodeEntry = {
  id: number;
  code: string;
  comment?: string;
  tag?: string;
};

const KEYWORDS = new Set(['if', 'else', 'for', 'in', 'and', 'or', 'def', 'return', 'True', 'False']);

const colors = {
  chipBg: 'rgba(14, 22, 29, 0.44)',
  chipBorder: 'rgba(255, 255, 255, 0.08)',
  chipLatestBorder: 'rgba(255, 208, 82, 0.34)',
  pillBg: 'rgba(255, 208, 82, 0.16)',
  pillText: '#FFD052',
  codeText: '#F4F9FC',
  keyword: '#FFAB70',
  string: '#86E3CE',
  number: '#FFD052',
  comment: '#B6CAD6',
  shadow: 'rgba(0, 0, 0, 0.72)',
} as const;

const monoFont = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'Consolas, Monaco, monospace',
});

export function HighlightedPython({
  code,
  comment,
  compact,
  singleLine = true,
}: {
  code: string;
  comment?: string;
  compact?: boolean;
  singleLine?: boolean;
}) {
  const parts = code.split(/(#[^\n]*|"[^"]*"|'[^']*'|\b\d+(?:\.\d+)?\b|\b(?:if|else|for|in|and|or|def|return|True|False)\b)/g);

  return (
    <Text
      numberOfLines={singleLine ? 1 : undefined}
      ellipsizeMode={singleLine ? 'tail' : undefined}
      style={[s.codeLine, compact && s.codeLineCompact]}
    >
      {parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('#')) {
          return <Text key={idx} style={s.tokComment}>{part}</Text>;
        }
        if (part.startsWith('"') || part.startsWith("'")) {
          return <Text key={idx} style={s.tokString}>{part}</Text>;
        }
        if (/^\d+(?:\.\d+)?$/.test(part)) {
          return <Text key={idx} style={s.tokNumber}>{part}</Text>;
        }
        if (KEYWORDS.has(part)) {
          return <Text key={idx} style={s.tokKeyword}>{part}</Text>;
        }
        return <Text key={idx}>{part}</Text>;
      })}
      {comment ? <Text style={s.tokComment}>{`  # ${comment}`}</Text> : null}
    </Text>
  );
}

function FloatingCodeLine({
  item,
  isLatest,
  level,
  targetOpacity,
  compact,
}: {
  item: LiveCodeEntry;
  isLatest: boolean;
  level: SkillLevel;
  targetOpacity: number;
  compact?: boolean;
}) {
  const [slideY] = useState(() => new Animated.Value(12));
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(slideY, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }),
      Animated.timing(fade, {
        toValue: targetOpacity,
        duration: 280,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [slideY, fade, targetOpacity]);

  return (
    <Animated.View
      style={[
        s.chip,
        compact && s.chipCompact,
        isLatest && s.chipLatest,
        { opacity: fade, transform: [{ translateY: slideY }] },
      ]}
    >
      {isLatest && (
        <View style={s.pill}>
          <Copy style={s.pillText}>{`PY · Lv.${level}`}</Copy>
        </View>
      )}
      <View style={s.codeWrap}>
        <HighlightedPython code={item.code} comment={item.comment} compact={compact} />
      </View>
    </Animated.View>
  );
}

export function LiveCodeStrip({
  entries,
  level,
  compact,
  rightOffset = 10,
}: {
  entries: readonly LiveCodeEntry[];
  level: SkillLevel;
  compact?: boolean;
  rightOffset?: number;
  activeConcept?: string;
}) {
  if (entries.length === 0) return null;

  const visible = entries.slice(-3);
  const ageOpacities = [1, 0.76, 0.48];

  return (
    <View style={[s.overlayWrap, { right: rightOffset }]} pointerEvents="none" testID="live-code-strip">
      {visible.map((item, idx) => {
        const age = visible.length - 1 - idx;
        return (
          <FloatingCodeLine
            key={item.id}
            item={item}
            isLatest={age === 0}
            level={level}
            targetOpacity={ageOpacities[age] ?? 0.48}
            compact={compact}
          />
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  overlayWrap: {
    position: 'absolute',
    right: 58,
    bottom: 10,
    maxWidth: '72%',
    alignItems: 'flex-end',
    gap: 4,
    zIndex: 4,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    maxWidth: '100%',
    backgroundColor: colors.chipBg,
    borderWidth: 1,
    borderColor: colors.chipBorder,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  chipCompact: {
    paddingHorizontal: 7,
    paddingVertical: 3,
    gap: 5,
  },
  chipLatest: {
    borderColor: colors.chipLatestBorder,
  },
  pill: {
    backgroundColor: colors.pillBg,
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1.5,
    flexShrink: 0,
  },
  pillText: {
    color: colors.pillText,
    fontFamily: fonts.black,
    fontSize: 10,
    lineHeight: 13,
  },
  codeWrap: {
    flexShrink: 1,
    minWidth: 0,
  },
  codeLine: {
    color: colors.codeText,
    fontFamily: monoFont,
    fontSize: 13,
    lineHeight: 17,
    textShadowColor: colors.shadow,
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  codeLineCompact: {
    fontSize: 12.5,
    lineHeight: 16,
  },
  tokKeyword: { color: colors.keyword, fontWeight: '700' },
  tokString: { color: colors.string },
  tokNumber: { color: colors.number, fontWeight: '700' },
  tokComment: { color: colors.comment },
});
