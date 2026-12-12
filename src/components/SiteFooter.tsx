import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, View } from 'react-native';
import { fonts } from '../theme';
import { useAppTheme } from '../ThemeProvider';
import { Action, Copy } from './ui';

/** Alt bilgideki bağlantılar şimdilik bir yere gitmez; sayfalar hazır olunca bağlanacak. */
const columns: { title: string; links: string[] }[] = [
  { title: 'Keşfet', links: ['Tüm oyunlar', 'Dersler', 'Sınıf sıralaması', 'Yeni eklenenler'] },
  { title: 'Veliler ve öğretmenler', links: ['Öğretmen paneli', 'Sınıf oluştur', 'Veli rehberi', 'Müfredat eşleşmesi'] },
  { title: 'Destek', links: ['Yardım merkezi', 'Nasıl oynanır?', 'Sık sorulan sorular', 'Bize ulaşın'] },
  { title: 'Kurumsal', links: ['Hakkımızda', 'Gizlilik politikası', 'Kullanım koşulları', 'Çerez ayarları'] },
];

const socials = [
  ['youtube', 'YouTube'],
  ['instagram', 'Instagram'],
  ['github', 'GitHub'],
] as const;

function doNothing() {}

export function SiteFooter({ pad, width }: { pad: number; width: number }) {
  const { palette } = useAppTheme();
  const wide = width >= 900;
  const columnWidth = wide ? undefined : width >= 520 ? '47%' : '100%';

  return (
    <View
      accessibilityRole="none"
      style={[styles.footer, { backgroundColor: palette.footer, paddingHorizontal: pad }]}
      testID="site-footer"
    >
      <View style={[styles.top, wide && styles.topWide]}>
        <View style={[styles.brand, wide && styles.brandWide]}>
          <View style={styles.brandRow}>
            <View style={[styles.brandBadge, { backgroundColor: palette.accent }]}>
              <Feather name="compass" size={17} color={palette.onAccent} />
            </View>
            <Copy style={[styles.brandName, { color: palette.footerInk }]}>
              Code<Copy style={{ color: palette.ribbon }}>Buddy</Copy>
            </Copy>
          </View>
          <Copy style={[styles.tagline, { color: palette.footerMuted }]}>
            8–12 yaş için oyunlarla Python. Oyna, kodla, sınıfınla birlikte öğren.
          </Copy>
          <View style={styles.socials}>
            {socials.map(([icon, name]) => (
              <Action
                key={icon}
                accessibilityLabel={name}
                focusColor={palette.focus}
                onPress={doNothing}
                effect="button"
                style={[styles.social, { borderColor: palette.footerLine }]}
              >
                <Feather name={icon} size={17} color={palette.footerInk} />
              </Action>
            ))}
          </View>
        </View>

        <View style={styles.columns}>
          {columns.map((column) => (
            <View key={column.title} style={[styles.column, columnWidth !== undefined && { width: columnWidth }]}>
              <Copy accessibilityRole="header" style={[styles.columnTitle, { color: palette.footerInk }]}>
                {column.title}
              </Copy>
              {column.links.map((link) => (
                <Action
                  key={link}
                  accessibilityLabel={link}
                  focusColor={palette.focus}
                  onPress={doNothing}
                  style={styles.link}
                >
                  <Copy style={[styles.linkText, { color: palette.footerMuted }]}>{link}</Copy>
                </Action>
              ))}
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.bottom, { borderTopColor: palette.footerLine }]}>
        <Copy style={[styles.legal, { color: palette.footerMuted }]}>
          © 2026 CodeBuddy. Tüm hakları saklıdır. Kişisel veriler cihazında kalır.
        </Copy>
        <View style={styles.bottomLinks}>
          {['Gizlilik', 'Koşullar', 'Erişilebilirlik'].map((link) => (
            <Action key={link} accessibilityLabel={link} focusColor={palette.focus} onPress={doNothing} style={styles.link}>
              <Copy style={[styles.legal, { color: palette.footerMuted }]}>{link}</Copy>
            </Action>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingTop: 44, paddingBottom: 28, marginTop: 56, gap: 32 },
  top: { gap: 32 },
  topWide: { flexDirection: 'row', justifyContent: 'space-between' },
  brand: { gap: 12, maxWidth: 360 },
  brandWide: { width: '28%' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandBadge: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  brandName: { fontFamily: fonts.black, fontSize: 22 },
  tagline: { fontSize: 14, lineHeight: 21 },
  socials: { flexDirection: 'row', gap: 8, marginTop: 4 },
  social: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  columns: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 26, columnGap: 20 },
  column: { gap: 4, minWidth: 150 },
  columnTitle: { fontFamily: fonts.black, fontSize: 14, letterSpacing: 0.4, marginBottom: 6, textTransform: 'uppercase' },
  link: { minHeight: 30, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { fontFamily: fonts.bold, fontSize: 14 },
  bottom: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingTop: 18,
    borderTopWidth: 1,
  },
  bottomLinks: { flexDirection: 'row', gap: 18 },
  legal: { fontSize: 13, fontFamily: fonts.bold },
});
