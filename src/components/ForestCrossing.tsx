import { Asset } from 'expo-asset';
import { Image, type ImageSource } from 'expo-image';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

export const forestArt = require('../../assets/orman-kopru.jpg');
const waiting = require('../../assets/orman-bekleyis.webp');
const journey = require('../../assets/orman-gecisi.webp');
const cuddle = require('../../assets/orman-kucak.webp');
const duration = 4500;

function playbackSource(): number | ImageSource {
  if (Platform.OS !== 'web') return journey;
  const uri = Asset.fromModule(journey).uri;
  return { uri: uri + (uri.includes('?') ? '&' : '?') + 'gecis=' + Date.now() };
}

function CrossingClip({ animate, onDone, style }: {
  animate: boolean; onDone: () => void; style: ReturnType<typeof frame>;
}) {
  const [source] = useState(playbackSource);
  const [displayed, setDisplayed] = useState(false);
  useEffect(() => {
    const timer = setTimeout(onDone, animate ? (displayed ? duration : 8000) : 650);
    return () => clearTimeout(timer);
  }, [animate, displayed, onDone]);

  return <Image source={animate ? source : cuddle} placeholder={waiting}
    placeholderContentFit="fill" contentFit="fill" transition={0}
    priority="high" accessible={false} useAppleWebpCodec={false}
    style={style} onDisplay={() => setDisplayed(true)} onError={onDone} testID="orman-gecis-animasyonu" />;
}

// This rectangle is the transparent render's camera crop in the original background.
function frame(width: number, height: number) {
  return { position: 'absolute' as const, left: width * 0.185, top: height * 0.19,
    width: width * 0.805, height: height * 0.76 };
}

export function ForestCrossing({ width, height, crossing, animate, onDone }: {
  width: number; height: number; crossing: boolean; animate: boolean; onDone: () => void;
}) {
  const characterFrame = frame(width, height);
  return (
    <View style={StyleSheet.absoluteFill} accessibilityRole="image" accessible
      accessibilityLabel={crossing
        ? 'Yavru kapibara ok taşlarından atlayıp annesine sarılıyor.'
        : 'Anne kapibara dereyi geçen ok taşlarının sonunda yavrusunu bekliyor.'}>
      <Image source={forestArt} contentFit="fill" style={StyleSheet.absoluteFill} priority="high" accessible={false} />
      {crossing ? <CrossingClip animate={animate} onDone={onDone} style={characterFrame} /> :
        <Image source={waiting} contentFit="fill" style={characterFrame} priority="high" accessible={false} testID="orman-bekleyis" />}
    </View>
  );
}
