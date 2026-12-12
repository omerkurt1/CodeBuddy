import Feather from '@expo/vector-icons/Feather';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader, usePagePad } from '../components/SiteHeader';
import { Copy } from '../components/ui';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';

const topics = [
  {
    icon: 'play-circle',
    title: 'Nasıl başlarım?',
    text: 'Giriş ekranındaki Maceraya Başla düğmesiyle ister misafir olarak hemen oyunlara geçebilir, ister kendi oyuncu hesabını oluşturabilirsin.',
  },
  {
    icon: 'map',
    title: 'Oyunlar ve dersler nasıl çalışır?',
    text: '8-12 yaş için hazırlanan 15 etkileşimli Python oyunu, adım adım dersler ve 4 kademeli soru sistemi (Oku ve Tahmin Et, Boşluğu Doldur, Hatayı Bul, Kendin Yaz) seni bekliyor.',
  },
  {
    icon: 'bar-chart-2',
    title: 'Beceri Karnem ve Türkçe Okunuş',
    text: 'Kod kartlarındaki Türkçe Okunuş düğmesiyle her satırın Türkçe anlamını açabilir, Dersler sekmesindeki Beceri Karnem panelinden 5 temel kavramdaki seviyeni izleyebilirsin.',
  },
  {
    icon: 'shield',
    title: 'Gizlilik ve çevrimdışı kayıt',
    text: 'İlerlemen, puanların ve demo sınıf kayıtların cihazında yerel SQLite veritabanında (PBKDF2 şifre korumasıyla) saklanır; dış sunuculara kişisel veri gönderilmez. Misafirken kazandığın ilerleme hesap oluşturduğunda aktarılır.',
  },
] as const;

export default function HelpScreen() {
  const { width } = useWindowDimensions();
  const pad = usePagePad();
  const { palette: p } = useAppTheme();
  const wide = width >= 900;

  return (
    <SafeAreaView style={[styles.page, { backgroundColor: p.page }]}>
      <StatusBar style={p.statusBar} />
      <ScrollView contentContainerStyle={styles.scroll} stickyHeaderIndices={[0]}>
        <SiteHeader current="yardim" />

        <View style={[styles.main, { paddingHorizontal: pad }]}>
          <View style={styles.intro}>
            <View style={[styles.eyebrow, { backgroundColor: p.ribbon }]}>
              <Feather name="help-circle" size={13} color={p.onRibbon} />
              <Copy style={[styles.eyebrowText, { color: p.onRibbon }]}>Yardım merkezi</Copy>
            </View>
            <Copy accessibilityRole="header" style={[styles.title, wide && styles.titleWide, { color: p.ink }]}>
              Merak ederek başla.
            </Copy>
            <Copy style={[styles.lead, { color: p.muted }]}>
              CodeBuddy’yi nasıl kullanacağını, ilerlemenin nerede saklandığını ve dersleri burada bulabilirsin.
            </Copy>
          </View>

          <View style={styles.grid}>
            {topics.map((topic) => (
              <View
                key={topic.title}
                style={[styles.card, wide && styles.cardWide, { backgroundColor: p.surface, borderColor: p.line, borderBottomColor: p.depth }]}
              >
                <View style={[styles.icon, { backgroundColor: p.track }]}>
                  <Feather name={topic.icon} size={22} color={p.accentInk} />
                </View>
                <Copy accessibilityRole="header" style={[styles.cardTitle, { color: p.ink }]}>{topic.title}</Copy>
                <Copy style={[styles.cardText, { color: p.muted }]}>{topic.text}</Copy>
              </View>
            ))}
          </View>
        </View>

        <SiteFooter pad={pad} width={width} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  scroll: { flexGrow: 1 },
  main: { flex: 1, width: '100%', maxWidth: 1100, alignSelf: 'center', paddingTop: 44, paddingBottom: 56, gap: 32 },
  intro: { gap: 12, alignItems: 'flex-start', maxWidth: 640 },
  eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  eyebrowText: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 0.3 },
  title: { fontFamily: fonts.black, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  titleWide: { fontSize: 44, lineHeight: 50, letterSpacing: -1.1 },
  lead: { fontSize: 17, lineHeight: 27 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  card: { width: '100%', padding: 22, borderRadius: 22, borderWidth: 1.5, borderBottomWidth: 5, gap: 10 },
  cardWide: { width: '48.6%' },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  cardTitle: { fontFamily: fonts.black, fontSize: 20, lineHeight: 26 },
  cardText: { fontSize: 16, lineHeight: 26 },
});
