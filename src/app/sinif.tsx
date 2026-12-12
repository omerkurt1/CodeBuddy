import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import jsQR from 'jsqr';
import QRCode from 'qrcode';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Image, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SiteFooter } from '../components/SiteFooter';
import { SiteHeader, usePagePad } from '../components/SiteHeader';
import { Action, Copy, ErrorMessage } from '../components/ui';
import { formatClassQrPayload, parseClassQrPayload } from '../data/security';
import { DEMO_CLASSES } from '../data/storage';
import { useSession } from '../SessionProvider';
import { fonts } from '../theme';
import { useAppTheme, type AppPalette } from '../ThemeProvider';

/** Sayfanın renk adlarını aktif temaya bağlar. */
function classPalette(t: AppPalette) {
  return {
    ground: t.page,
    card: t.surface,
    line: t.line,
    depth: t.depth,
    surfaceInner: t.secondary,
    inputBg: t.page,
    accent: t.accent,
    accentDepth: t.accentDepth,
    accentInk: t.accentInk,
    onAccent: t.onAccent,
    groundInk: t.ink,
    groundMuted: t.muted,
    cardInk: t.ink,
    cardMuted: t.muted,
    focus: t.focus,
    success: t.selected,
    successInk: t.accentInk,
  };
}

type ClassPalette = ReturnType<typeof classPalette>;

export default function JoinClassScreen() {
  const { width } = useWindowDimensions();
  const pad = usePagePad();
  const { palette: theme } = useAppTheme();
  const p = useMemo(() => classPalette(theme), [theme]);
  const s = useMemo(() => makeStyles(p), [p]);
  const { session, joinClass, createClass, leaveClass } = useSession();
  const [codeInput, setCodeInput] = useState('');
  const [newClassName, setNewClassName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [qrState, setQrState] = useState<{ code: string; url: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const qrDataUrl = session.class_code && qrState?.code === session.class_code ? qrState.url : '';

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    setScanning(false);
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  useEffect(() => {
    let active = true;
    const code = session.class_code;
    if (!code) return;
    const payload = formatClassQrPayload(code);
    void QRCode.toDataURL(payload, {
      width: 196,
      margin: 1,
      color: { dark: '#1E2A20', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setQrState({ code, url });
    }).catch(() => {});
    return () => { active = false; };
  }, [session.class_code]);

  const handleJoin = useCallback(async (raw: string) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const joined = await joinClass(raw);
      stopCamera();
      setCodeInput('');
      setNotice(`${joined.name} (${joined.code}) sınıfına katıldın!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sınıfa katılınamadı.');
    } finally {
      setBusy(false);
    }
  }, [busy, joinClass, stopCamera]);

  const handleCreate = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const created = await createClass(newClassName);
      stopCamera();
      setNewClassName('');
      setNotice(`${created.name} sınıfı oluşturuldu. Kodun: ${created.code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sınıf oluşturulamadı.');
    } finally {
      setBusy(false);
    }
  }, [busy, createClass, newClassName, stopCamera]);

  // Web live camera QR scanning via getUserMedia + jsQR
  useEffect(() => {
    if (!scanning || Platform.OS !== 'web') return;
    let cancelled = false;
    let rafId = 0;

    async function startScanner() {
      setError('');
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Bu tarayıcıda kamera QR okuyucu desteklenmiyor. QR görseli yükleyebilir veya kodu yazabilirsin.');
        setScanning(false);
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        const scanFrame = () => {
          if (cancelled || !videoRef.current || !ctx) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
            canvas.width = v.videoWidth;
            canvas.height = v.videoHeight;
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (decoded?.data) {
              const code = parseClassQrPayload(decoded.data);
              if (code) {
                void handleJoin(decoded.data);
                return;
              }
              setError('Bu QR kod geçerli bir CodeBuddy sınıfına ait değil.');
            }
          }
          rafId = requestAnimationFrame(scanFrame);
        };
        rafId = requestAnimationFrame(scanFrame);
      } catch {
        if (!cancelled) {
          setError('Kamera izni verilmedi veya kamera bulunamadı. QR görseli yükleyebilir ya da sınıf kodunu yazabilirsin.');
          setScanning(false);
        }
      }
    }

    void startScanner();
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) track.stop();
        streamRef.current = null;
      }
    };
  }, [scanning, handleJoin]);

  function handleQrImageSelected(ev: React.ChangeEvent<HTMLInputElement>) {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    if (!file) return;
    setError('');
    setNotice('');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setError('QR görseli okunamadı.');
          return;
        }
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const decoded = jsQR(data.data, data.width, data.height);
        if (!decoded?.data) {
          setError('Görselde geçerli bir QR kod bulunamadı.');
          return;
        }
        const safeCode = parseClassQrPayload(decoded.data);
        if (!safeCode) {
          setError('Bu QR kod güvenli veya geçerli bir CodeBuddy sınıf kodu içermiyor.');
          return;
        }
        void handleJoin(safeCode);
      };
      img.onerror = () => setError('Görsel yüklenemedi.');
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  return (
    <SafeAreaView style={s.page}>
      <StatusBar style={theme.statusBar} />
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" stickyHeaderIndices={[0]}>
        <SiteHeader current="sinif" />
        <View style={[s.container, { paddingHorizontal: pad }]}>
          <View style={[s.eyebrow, { backgroundColor: theme.ribbon }]}>
            <Feather name="users" size={13} color={theme.onRibbon} />
            <Copy style={[s.eyebrowText, { color: theme.onRibbon }]}>Sınıf yarışı</Copy>
          </View>

          <Copy accessibilityRole="header" style={s.title}>Sınıfına Katıl</Copy>
          <Copy style={s.subtitle}>
            Öğretmeninin paylaştığı QR kodu okut ya da sınıf kodunu yaz, sınıf sıralamasında arkadaşlarınla yarış.
          </Copy>

          <View style={s.privacyBanner} testID="offline-class-banner">
            <Feather name="shield" size={18} color={p.cardInk} />
            <View style={s.privacyBody}>
              <Copy style={s.privacyTitle}>Çevrimdışı Demo Sınıfı ve Gizlilik Modu</Copy>
              <Copy style={s.privacyCopy}>
                Sınıf kodları, QR kodları ve demo arkadaş listeleri cihazında yerel SQLite veritabanında çalışır. Dış sunucuya kişisel veri gönderilmez; çoklu cihaz senkronizasyonu Faz 2 yol haritasındadır.
              </Copy>
            </View>
          </View>

          {!!error && <ErrorMessage message={error} />}
          {!!notice && (
            <View style={s.noticeBox} accessibilityLiveRegion="polite">
              <Feather name="check-circle" size={18} color={p.successInk} />
              <Copy style={s.noticeText}>{notice}</Copy>
            </View>
          )}

          {session.auth_mode !== 'member' ? (
            <View style={s.card}>
              <Copy accessibilityRole="header" style={s.cardTitle}>Önce oyuncu hesabını aç</Copy>
              <Copy style={s.cardCopy}>
                Sınıfına katılmak ve puanlarının sıralamada görünmesi için sadece bir takma ad ve şifreyle hesap oluşturman yeterli. E-posta veya gerçek ad gerekmez.
              </Copy>
              <Action
                accessibilityLabel="Giriş Yap veya Hesap Oluştur"
                focusColor={p.focus}
                onPress={() => router.push('/giris')}
                style={s.primaryBtn}
              >
                <Feather name="log-in" size={18} color={p.onAccent} />
                <Copy style={s.primaryText}>Giriş Yap / Hesap Oluştur</Copy>
              </Action>
            </View>
          ) : (
            <View style={s.sections}>
              {session.class_code && (
                <View style={s.card}>
                  <View style={s.activeHead}>
                    <View style={s.activeTitles}>
                      <Copy style={s.activeBadge}>
                        {DEMO_CLASSES.some((c) => c.code === session.class_code) ? 'Aktif sınıfın (Yerel Demo)' : 'Aktif sınıfın (Yerel)'}
                      </Copy>
                      <Copy accessibilityRole="header" style={s.cardTitle}>{session.class_name}</Copy>
                      <Copy style={s.codeBig}>Sınıf Kodu: {session.class_code}</Copy>
                    </View>
                    {!!qrDataUrl && (
                      <View style={s.qrBox}>
                        <Image source={{ uri: qrDataUrl }} style={s.qrImg} accessibilityLabel={`${session.class_code} sınıfı QR kodu`} />
                      </View>
                    )}
                  </View>

                  <View style={s.rowActions}>
                    <Action
                      accessibilityLabel="Sıralamayı Gör"
                      focusColor={p.focus}
                      onPress={() => router.replace({ pathname: '/oyunlar', params: { sekme: 'siralama' } })}
                      style={s.primaryBtn}
                    >
                      <Feather name="award" size={18} color={p.onAccent} />
                      <Copy style={s.primaryText}>Sıralamayı Gör</Copy>
                    </Action>
                    <Action
                      accessibilityLabel="Sınıftan Ayrıl"
                      focusColor={p.focus}
                      onPress={() => { void leaveClass(); setNotice(''); }}
                      style={s.secondaryBtn}
                    >
                      <Copy style={s.secondaryText}>Sınıftan Ayrıl</Copy>
                    </Action>
                  </View>
                </View>
              )}

              {/* 1. QR Kod Okut */}
              <View style={s.card}>
                <Copy accessibilityRole="header" style={s.cardTitle}>QR Kod Okut</Copy>
                <Copy style={s.cardCopy}>
                  Kameranı sınıf QR koduna tutabilir ya da elindeki QR görselini seçebilirsin.
                </Copy>

                {Platform.OS === 'web' ? (
                  <>
                    <View style={s.rowActions}>
                      <Action
                        accessibilityLabel={scanning ? 'Kamerayı Durdur' : 'Kamera ile QR Okut'}
                        focusColor={p.focus}
                        onPress={() => (scanning ? stopCamera() : setScanning(true))}
                        style={s.primaryBtn}
                      >
                        <Feather name={scanning ? 'video-off' : 'camera'} size={18} color={p.onAccent} />
                        <Copy style={s.primaryText}>{scanning ? 'Kamerayı Durdur' : 'Kamera ile QR Okut'}</Copy>
                      </Action>

                      <Action
                        accessibilityLabel="QR Görseli Yükle"
                        focusColor={p.focus}
                        onPress={() => fileInputRef.current?.click()}
                        style={s.secondaryBtn}
                      >
                        <Feather name="upload" size={17} color={p.cardInk} />
                        <Copy style={s.secondaryText}>QR Görseli Yükle</Copy>
                      </Action>
                    </View>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQrImageSelected}
                      style={{ display: 'none' }}
                    />

                    {scanning && (
                      <View style={s.videoFrame}>
                        <video ref={videoRef} playsInline muted style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 12 }} />
                      </View>
                    )}
                  </>
                ) : (
                  <Copy style={s.cardCopy}>Kamera QR tarama Web sürümünde aktiftir; aşağıdan sınıf kodunu yazabilirsin.</Copy>
                )}
              </View>

              {/* 2. Sınıf Kodunu Yaz */}
              <View style={s.card}>
                <Copy accessibilityRole="header" style={s.cardTitle}>Sınıf Kodunu Yaz</Copy>
                <Copy style={s.cardCopy}>
                  Harf ve rakamlardan oluşan sınıf kodunu yazarak doğrudan katıl.
                </Copy>

                <View style={s.codeRow}>
                  <TextInput
                    accessibilityLabel="Sınıf kodu"
                    value={codeInput}
                    onChangeText={(text) => setCodeInput(text.toUpperCase())}
                    placeholder="Örn: ORMAN5"
                    placeholderTextColor={p.groundMuted}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={24}
                    style={s.input}
                  />
                  <Action
                    accessibilityLabel="Sınıfa Katıl"
                    focusColor={p.focus}
                    disabled={busy || !codeInput.trim()}
                    onPress={() => { void handleJoin(codeInput); }}
                    style={s.primaryBtn}
                  >
                    <Copy style={s.primaryText}>Katıl</Copy>
                  </Action>
                </View>

                <View style={s.demoWrap}>
                  <Copy style={s.demoLabel}>Hazır deneme sınıfları:</Copy>
                  <View style={s.demoRow}>
                    {DEMO_CLASSES.map((cls) => (
                      <Action
                        key={cls.code}
                        accessibilityLabel={`${cls.name} (${cls.code}) sınıfına katıl`}
                        focusColor={p.focus}
                        disabled={busy}
                        onPress={() => { void handleJoin(cls.code); }}
                        style={s.demoChip}
                      >
                        <Copy style={s.demoCode}>{cls.code}</Copy>
                        <Copy style={s.demoName}>{cls.name}</Copy>
                      </Action>
                    ))}
                  </View>
                </View>
              </View>

              {/* 3. Yeni Sınıf Oluştur */}
              <View style={s.card}>
                <Copy accessibilityRole="header" style={s.cardTitle}>Yeni Sınıf Oluştur</Copy>
                <Copy style={s.cardCopy}>
                  Kendi grubun veya sınıfın için yeni bir oda ve paylaşılabilir QR kod oluştur.
                </Copy>
                <View style={s.codeRow}>
                  <TextInput
                    accessibilityLabel="Yeni sınıf adı"
                    value={newClassName}
                    onChangeText={setNewClassName}
                    placeholder="Örn: 5-C Kapibara"
                    placeholderTextColor={p.groundMuted}
                    maxLength={32}
                    style={s.input}
                  />
                  <Action
                    accessibilityLabel="Sınıf Oluştur"
                    focusColor={p.focus}
                    disabled={busy || !newClassName.trim()}
                    onPress={() => { void handleCreate(); }}
                    style={s.secondaryBtn}
                  >
                    <Feather name="plus" size={17} color={p.cardInk} />
                    <Copy style={s.secondaryText}>Oluştur</Copy>
                  </Action>
                </View>
              </View>
            </View>
          )}
        </View>
        <SiteFooter pad={pad} width={width} />
      </ScrollView>
    </SafeAreaView>
  );
}

const makeStyles = (p: ClassPalette) => StyleSheet.create({
  page: { flex: 1, backgroundColor: p.ground },
  scroll: { flexGrow: 1 },
  container: { flex: 1, width: '100%', maxWidth: 760, alignSelf: 'center', gap: 14, paddingTop: 40, paddingBottom: 56 },
  eyebrow: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  eyebrowText: { fontFamily: fonts.black, fontSize: 12, letterSpacing: 0.3 },
  title: { fontFamily: fonts.black, fontSize: 40, lineHeight: 46, letterSpacing: -1, color: p.groundInk },
  subtitle: { fontSize: 17, lineHeight: 26, color: p.groundMuted, marginBottom: 6 },
  noticeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: p.success,
    borderWidth: 1.5,
    borderColor: p.line,
  },
  noticeText: { flex: 1, fontFamily: fonts.extraBold, fontSize: 14, color: p.successInk },
  sections: { gap: 14 },
  card: {
    padding: 22,
    borderRadius: 22,
    backgroundColor: p.card,
    borderWidth: 1.5,
    borderColor: p.line,
    borderBottomWidth: 5,
    borderBottomColor: p.depth,
    gap: 12,
  },
  cardTitle: { fontFamily: fonts.black, fontSize: 20, lineHeight: 25, color: p.cardInk },
  cardCopy: { fontSize: 14, lineHeight: 20, color: p.cardMuted },
  activeHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 14 },
  activeTitles: { flex: 1, minWidth: 180, gap: 4 },
  activeBadge: { fontFamily: fonts.extraBold, fontSize: 12, color: p.accentInk },
  codeBig: { fontFamily: fonts.black, fontSize: 16, color: p.cardInk },
  qrBox: { padding: 8, borderRadius: 14, backgroundColor: '#FFFFFF' },
  qrImg: { width: 128, height: 128 },
  rowActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: p.accent,
    borderWidth: 1.5,
    borderColor: p.accent,
    borderBottomWidth: 4,
    borderBottomColor: p.accentDepth,
  },
  primaryText: { fontFamily: fonts.black, fontSize: 14, color: p.onAccent },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 48,
    paddingHorizontal: 15,
    borderRadius: 14,
    backgroundColor: p.surfaceInner,
    borderWidth: 1.5,
    borderColor: p.line,
    borderBottomWidth: 4,
    borderBottomColor: p.depth,
  },
  secondaryText: { fontFamily: fonts.extraBold, fontSize: 14, color: p.cardInk },
  videoFrame: { marginTop: 4, borderRadius: 14, overflow: 'hidden', borderWidth: 1.5, borderColor: p.line },
  codeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  input: {
    flex: 1,
    minWidth: 180,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: p.line,
    backgroundColor: p.inputBg,
    paddingHorizontal: 14,
    color: p.cardInk,
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  demoWrap: { gap: 8, marginTop: 2 },
  demoLabel: { fontFamily: fonts.bold, fontSize: 13, color: p.cardMuted },
  demoRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  demoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 42,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: p.surfaceInner,
    borderWidth: 1.5,
    borderColor: p.line,
  },
  demoCode: { fontFamily: fonts.black, fontSize: 13, color: p.accentInk },
  demoName: { fontFamily: fonts.bold, fontSize: 13, color: p.cardInk },
  privacyBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 13,
    borderRadius: 16,
    backgroundColor: p.surfaceInner,
    borderWidth: 1.5,
    borderColor: p.line,
  },
  privacyBody: { flex: 1, gap: 2 },
  privacyTitle: { fontFamily: fonts.extraBold, fontSize: 13.5, color: p.cardInk },
  privacyCopy: { fontSize: 13, lineHeight: 19, color: p.cardMuted },
});
