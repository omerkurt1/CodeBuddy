import { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useAssets } from 'expo-asset';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Nunito_400Regular } from '@expo-google-fonts/nunito/400Regular';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { LocalSessionProvider } from '../components/LocalSessionProvider';
import { Copy, LoadingScreen, PrimaryButton, Wordmark } from '../components/ui';
import { colors, fonts } from '../theme';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View style={styles.error}>
      <Wordmark />
      <Copy style={styles.errorTitle}>Bir şeyler yolunda gitmedi.</Copy>
      <Copy style={styles.errorCopy}>Uygulama veya cihaz kaydı açılamadı. Tekrar deneyebilirsin.</Copy>
      <PrimaryButton label="Tekrar dene" onPress={() => { void retry(); }} />
    </View>
  );
}

export default function RootLayout() {
  const [artwork, artworkError] = useAssets([
    require('../../assets/lesson-mascots/buddy-pixel-beach.webp'),
    require('../../assets/lesson-mascots/buddy-pixel.webp'),
    require('../../assets/oyun-pusula.png'),
    require('../../assets/oyun-dalga.png'),
    require('../../assets/oyun-kale.png'),
    require('../../assets/oyun-fener.png'),
    require('../../assets/oyun-hazine.png'),
  ]);
  const [loaded, error] = useFonts({
    Nunito_400Regular,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => subscription.remove();
  }, []);

  if (error) throw error;
  if (artworkError) throw artworkError;
  if (!loaded || !artwork) return <LoadingScreen />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <LocalSessionProvider>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.sand },
            animation: reduceMotion ? 'none' : 'fade',
          }}
        >
          <Stack.Screen name="index" options={{ title: 'CodeBuddy — Hoş geldin' }} />
          <Stack.Screen name="giris" options={{ title: 'CodeBuddy — Giriş Yap' }} />
          <Stack.Screen name="karsilama" options={{ title: 'CodeBuddy — Başlangıç Seçimi' }} />
          <Stack.Screen name="sinif" options={{ title: 'CodeBuddy — Sınıfına Katıl' }} />
          <Stack.Screen name="oyunlar" options={{ title: 'CodeBuddy — Demo Oyunlar' }} />
          <Stack.Screen name="oyun/[id]" options={{ title: 'CodeBuddy — Oyun Örneği' }} />
          <Stack.Screen name="hazine-avcisi" options={{ title: 'CodeBuddy | Hazine Avcısı' }} />
          <Stack.Screen name="kod-mutfagi" options={{ title: 'CodeBuddy | Kod Mutfağı' }} />
          <Stack.Screen name="dans-kombosu" options={{ title: 'CodeBuddy | Dans Kombosu' }} />
          <Stack.Screen name="sera-nobeti" options={{ title: 'CodeBuddy | Sera Nöbeti' }} />
          <Stack.Screen name="oda-atolyesi" options={{ title: 'CodeBuddy | Oda Atölyesi' }} />
          <Stack.Screen name="ray-kosusu" options={{ title: 'CodeBuddy | Ray Koşusu' }} />
          <Stack.Screen name="cek-birak-golf" options={{ title: 'CodeBuddy | Çek Bırak Golf' }} />
          <Stack.Screen name="drag-yarisi" options={{ title: 'CodeBuddy | Drag Yarışı' }} />
          <Stack.Screen name="iz-arenasi" options={{ title: 'CodeBuddy | İz Arenası' }} />
          <Stack.Screen name="stil-atolyesi" options={{ title: "CodeBuddy | Stil Atölyesi" }} />
          <Stack.Screen name="cizgi-arenasi" options={{ title: "CodeBuddy | Çizgi Arenası" }} />
          <Stack.Screen name="bulut-parkuru" options={{ title: 'CodeBuddy | Bulut Parkuru' }} />
          <Stack.Screen name="iki-kisilik-dart" options={{ title: 'CodeBuddy | İki Kişilik Dart' }} />
          <Stack.Screen name="basket-atma" options={{ title: 'CodeBuddy | Basket Atma' }} />
          <Stack.Screen name="mahalle-kargo" options={{ title: 'CodeBuddy | Mahalle Kargo' }} />
          <Stack.Screen name="kalkis-izni" options={{ title: 'CodeBuddy | Kalkış İzni' }} />
          <Stack.Screen name="hayvan-ciftligi" options={{ title: 'CodeBuddy | Hayvan Çiftliği' }} />
          <Stack.Screen name="python-dersi/[id]" options={{ title: 'CodeBuddy | Python dersi' }} />
          <Stack.Screen name="yardim" options={{ title: 'CodeBuddy — Nasıl keşfederim?' }} />
        </Stack>
      </LocalSessionProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  error: { flex: 1, backgroundColor: colors.sand, padding: 28, justifyContent: 'center', alignItems: 'center', gap: 20 },
  errorTitle: { fontFamily: fonts.extraBold, fontSize: 24, textAlign: 'center' },
  errorCopy: { maxWidth: 380, textAlign: 'center', color: colors.muted },
});
