import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Action, Copy, ErrorMessage, PrimaryButton, Wordmark } from '../components/ui';
import { useSession } from '../SessionProvider';
import { colors, fonts } from '../theme';

type AccountTab = 'register' | 'login';

export default function OnboardingChoiceScreen() {
  const { continueAsGuest, register, login } = useSession();
  const [tab, setTab] = useState<AccountTab>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'guest' | 'form' | null>(null);
  const [error, setError] = useState('');

  async function handleGuest() {
    if (busy) return;
    setBusy('guest');
    setError('');
    try {
      await continueAsGuest();
      router.replace('/oyunlar');
    } catch {
      setError('Misafir oturumu başlatılamadı. Tekrar deneyebilirsin.');
      setBusy(null);
    }
  }

  async function handleSubmit() {
    if (busy) return;
    setBusy('form');
    setError('');
    try {
      if (tab === 'register') {
        await register(name, email, password);
      } else {
        await login(email, password);
      }
      router.replace('/oyunlar');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'İşlem tamamlanamadı.');
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.page}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.container}>
          <View style={styles.header}>
            <Action
              accessibilityLabel="Giriş sayfasına dön"
              onPress={() => router.replace('/')}
              style={styles.back}
            >
              <Feather name="arrow-left" size={20} color={colors.ink} />
              <Copy style={styles.backLabel}>Geri</Copy>
            </Action>
            <Wordmark small />
          </View>

          <View style={styles.intro}>
            <Copy accessibilityRole="header" style={styles.title}>
              Nasıl devam etmek istersin?
            </Copy>
            <Copy style={styles.subtitle}>
              İstersen hemen misafir olarak dene, istersen ilerlemeni saklamak için hesabını aç.
            </Copy>
          </View>

          {/* 1. Seçenek: Misafir Olarak Devam Et — en sade, tek dokunuşlu yol */}
          <Action
            accessibilityLabel="Misafir Olarak Devam Et"
            disabled={busy !== null}
            onPress={() => { void handleGuest(); }}
            style={styles.guestStrip}
          >
            <View style={styles.guestIconWrap}>
              <Feather name="compass" size={22} color={colors.teal} />
            </View>
            <View style={styles.guestTextWrap}>
              <Copy style={styles.guestTitle}>Misafir Olarak Devam Et</Copy>
              <Copy style={styles.guestNote}>Kayıt gerekmez, örnek oyunları hemen deneyebilirsin.</Copy>
            </View>
            {busy === 'guest' ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Feather name="arrow-right" size={21} color={colors.white} />
            )}
          </Action>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Copy style={styles.dividerLabel}>veya hesabınla ilerle</Copy>
            <View style={styles.dividerLine} />
          </View>

          {/* 2. & 3. Seçenek: Üye Ol ve Üye Girişi — düz, gölgesiz, net ayrılmış geçiş */}
          <View style={styles.accountPanel}>
            <View style={styles.tabRow}>
              <Action
                accessibilityLabel="Üye Ol"
                onPress={() => { setTab('register'); setError(''); }}
                style={[styles.tabButton, tab === 'register' && styles.tabButtonActive]}
              >
                <Feather name="user-plus" size={17} color={tab === 'register' ? colors.teal : colors.muted} />
                <Copy style={[styles.tabLabel, tab === 'register' && styles.tabLabelActive]}>Üye Ol</Copy>
              </Action>
              <Action
                accessibilityLabel="Üye Girişi"
                onPress={() => { setTab('login'); setError(''); }}
                style={[styles.tabButton, tab === 'login' && styles.tabButtonActive]}
              >
                <Feather name="log-in" size={17} color={tab === 'login' ? colors.teal : colors.muted} />
                <Copy style={[styles.tabLabel, tab === 'login' && styles.tabLabelActive]}>Üye Girişi</Copy>
              </Action>
            </View>

            <View style={styles.form}>
              {tab === 'register' && (
                <View style={styles.field}>
                  <Copy style={styles.label}>Adın</Copy>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="Örn: Deniz"
                    placeholderTextColor={colors.muted}
                    autoCapitalize="words"
                    style={styles.input}
                  />
                </View>
              )}

              <View style={styles.field}>
                <Copy style={styles.label}>E-posta</Copy>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="ornek@posta.com"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Copy style={styles.label}>Şifre</Copy>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="En az 4 karakter"
                  placeholderTextColor={colors.muted}
                  secureTextEntry
                  style={styles.input}
                />
              </View>

              {!!error && <ErrorMessage message={error} />}

              <PrimaryButton
                label={tab === 'register' ? 'Üye Ol ve Başla' : 'Giriş Yap'}
                busy={busy === 'form'}
                onPress={() => { void handleSubmit(); }}
              />
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.sand },
  scroll: { flexGrow: 1, paddingHorizontal: 22, paddingBottom: 36 },
  container: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  header: { minHeight: 84, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 12 },
  backLabel: { fontFamily: fonts.bold, fontSize: 16, color: colors.ink },
  intro: { paddingTop: 12, paddingBottom: 24, gap: 8 },
  title: { fontFamily: fonts.black, fontSize: 32, lineHeight: 40, letterSpacing: -0.8, color: colors.ink },
  subtitle: { fontSize: 16, lineHeight: 24, color: colors.muted },
  guestStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.teal,
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  guestIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.sand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestTextWrap: { flex: 1, gap: 2 },
  guestTitle: { fontFamily: fonts.extraBold, fontSize: 17, lineHeight: 23, color: colors.white },
  guestNote: { fontSize: 13, lineHeight: 19, color: colors.sky },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 24,
  },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.sandDeep },
  dividerLabel: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  accountPanel: {
    backgroundColor: colors.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  tabRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: '#FAFBFD',
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 52,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabButtonActive: {
    backgroundColor: colors.white,
    borderBottomColor: colors.teal,
  },
  tabLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.muted },
  tabLabelActive: { fontFamily: fonts.extraBold, color: colors.teal },
  form: { padding: 20, gap: 16 },
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.ink },
  input: {
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.sand,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
  },
});
