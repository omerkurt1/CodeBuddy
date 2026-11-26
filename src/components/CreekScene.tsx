import Feather from '@expo/vector-icons/Feather';
import { Asset } from 'expo-asset';
import { Image as SceneImage } from 'expo-image';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AccessibilityInfo, AppState, Image, Platform, StyleSheet, View } from 'react-native';
import { Action } from './ui';

const poster = require('../../assets/dere-ilk-kare.webp');
const opening = require('../../assets/dere-acilis.webp');
const description = 'Kapibara sarı dön tuşuna basıyor. Ahşap çark hızlanıp su sıçratırken kapibara başını çeviriyor ve patisini kaldırıyor.';

export function CreekScene({ width }: { width: number }) {
  const [allowMotion, setAllowMotion] = useState(false);
  const [focused, setFocused] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [take, setTake] = useState(0);
  const [failed, setFailed] = useState(false);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));

  useEffect(() => {
    let acceptInitialPreference = true;
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => {
      acceptInitialPreference = false;
      setAllowMotion(!reduced);
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (acceptInitialPreference) setAllowMotion(!reduced);
    }).catch(() => {});
    const visibility = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => {
      acceptInitialPreference = false;
      preference.remove();
      visibility.remove();
    };
  }, []);

  const playing = focused && foreground && allowMotion && !failed;
  const uri = Asset.fromModule(opening).uri;
  // Browsers share the playback clock for images with the same resource URL.
  const clip = Platform.OS === 'web' && take > 0
    ? { uri: uri + (uri.includes('?') ? '&' : '?') + 'play=' + take }
    : opening;
  return (
    <View style={{ width, height: width * 464 / 720 }}>
      <View accessible accessibilityRole="image" accessibilityLabel={description} style={StyleSheet.absoluteFill}>
        <SceneImage key={Platform.OS === 'web' || !playing ? 'scene' : take} source={playing ? clip : poster}
          placeholder={playing ? poster : undefined} placeholderContentFit="contain" contentFit="contain" transition={0}
          accessible={false} useAppleWebpCodec={false} priority="high"
          style={StyleSheet.absoluteFill} onError={() => setFailed(true)} />
      </View>
      {allowMotion && (
        <Action accessibilityLabel="Çarkı yeniden döndür" style={styles.replay}
          onPress={() => { setFailed(false); setTake(n => n + 1); }}>
          <Feather name="rotate-cw" size={19} color="#17483E" />
        </Action>
      )}
    </View>
  );
}

export function RiverBackdrop() {
  return <Image source={require('../../assets/dere.jpg')} accessible={false} resizeMode="cover"
    style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]} />;
}

const styles = StyleSheet.create({
  replay: { position: 'absolute', bottom: 0, right: 0, borderRadius: 24, minWidth: 48,
    alignItems: 'center', backgroundColor: '#FFF2D9', borderWidth: 1, borderColor: '#C6BC9D' },
});
