import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy, Wordmark } from '../components/ui';
import { colors, fonts } from '../theme';

export default function HelpScreen() {
  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.container}>
          <View style={styles.header}>
            <Action
              accessibilityLabel="Önceki ekrana dön"
              onPress={() => router.canGoBack() ? router.back() : router.replace('/')}
              style={styles.back}
            >
              <Feather name="arrow-left" size={22} color={colors.ink} />
            </Action>
            <Wordmark small />
          </View>
          <Copy accessibilityRole="header" style={styles.title}>Merak ederek başla.</Copy>
          <Copy style={styles.text}>
            Giriş ekranındaki Maceraya Başla düğmesiyle ister misafir olarak hemen oyunlara geçebilir, ister kendi hesabını oluşturabilirsin.
          </Copy>
          <Copy accessibilityRole="header" style={styles.subtitle}>Oyun örnekleri nasıl çalışır?</Copy>
          <Copy style={styles.text}>
            Oyun kütüphanesinde Python, JavaScript ve C dillerine göre ayrılmış başlangıç örnekleri var. Bir kartı açıp 1. seviye sorusunu hemen deneyebilirsin.
          </Copy>
          <Copy accessibilityRole="header" style={styles.subtitle}>İlerlemen cihazında kalır.</Copy>
          <Copy style={styles.text}>
            Misafirken tamamladığın demo oyunlar, daha sonra Üye Ol seçeneğini kullandığında hesabına aktarılır.
          </Copy>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.sand },
  scroll: { paddingHorizontal: 24, paddingBottom: 40 },
  container: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  header: { minHeight: 84, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { width: 48, alignItems: 'flex-start' },
  title: { fontFamily: fonts.black, fontSize: 34, lineHeight: 43, marginTop: 20, marginBottom: 14, color: colors.ink },
  subtitle: { fontFamily: fonts.extraBold, fontSize: 22, lineHeight: 30, marginTop: 28, marginBottom: 10, color: colors.ink },
  text: { color: colors.muted, fontSize: 17, lineHeight: 28 },
});
