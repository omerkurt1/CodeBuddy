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
            Giriş ekranındaki Maceraya Başla düğmesiyle ister misafir olarak hemen oyunlara geçebilir, ister kendi oyuncu hesabını oluşturabilirsin.
          </Copy>
          <Copy accessibilityRole="header" style={styles.subtitle}>Oyunlar ve Öğrenme Rotası nasıl çalışır?</Copy>
          <Copy style={styles.text}>
            8-12 yaş için hazırlanan 17 etkileşimli Python oyunu, 7 adımlı Öğrenme Rotası ve 4 kademeli soru sistemi (Oku ve Tahmin Et, Boşluğu Doldur, Hatayı Bul, Kendin Yaz) seni bekliyor. Tüm Arşiv sekmesindeki JavaScript ve C örnekleri ise Faz 2 önizlemesidir.
          </Copy>
          <Copy accessibilityRole="header" style={styles.subtitle}>Beceri Karnem ve Türkçe Okunuş</Copy>
          <Copy style={styles.text}>
            Kod kartlarındaki Türkçe Okunuş düğmesiyle her satırın Türkçe anlamını açabilir, Öğrenme Rotası sekmesindeki Beceri Karnem panelinden 5 temel kavramdaki seviyeni izleyebilirsin.
          </Copy>
          <Copy accessibilityRole="header" style={styles.subtitle}>Gizlilik ve çevrimdışı kayıt</Copy>
          <Copy style={styles.text}>
            İlerlemen, puanların ve demo sınıf kayıtların cihazında yerel SQLite veritabanında (PBKDF2 şifre korumasıyla) saklanır; dış sunuculara kişisel veri gönderilmez. Misafirken kazandığın ilerleme hesap oluşturduğunda aktarılır.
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
