import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type ThemeMode = 'light' | 'dark';

export type AppPalette = {
  /** Sayfanın en alttaki zemini. */
  page: string;
  /** Kartlar, menü çubuğu ve diyaloglar. */
  surface: string;
  /** Anasayfadaki büyük karşılama alanı. */
  hero: string;
  line: string;
  /** Kartların alt kenarındaki kalın "basılabilir" çizgi. */
  depth: string;
  /** İlerleme çubuğu zemini, rozetler ve ikincil düğme zeminleri. */
  track: string;
  secondary: string;
  /** Seçili veya önerilen satırın zemini. */
  selected: string;
  row: string;
  backdrop: string;
  accent: string;
  accentDepth: string;
  /** Açık veya koyu zemin üstünde vurgu rengindeki yazı. */
  accentInk: string;
  /** Vurgu renginin üstündeki yazı. */
  onAccent: string;
  /** Karartılmış afiş resmi üstünde öne çıkan ana düğme: zemin, alt kenar ve yazı. */
  heroButton: string;
  heroButtonDepth: string;
  onHeroButton: string;
  focus: string;
  ink: string;
  muted: string;
  /** İlerleme ve başarı. */
  success: string;
  /** Hata mesajı: yazı, zemin ve kenar. */
  danger: string;
  dangerSoft: string;
  dangerLine: string;
  /** Puan rozetleri: zemin ve yazı. */
  highlightSoft: string;
  highlightInk: string;
  /** Seçili sekmenin sayı rozetinin zemini. */
  tabCountActive: string;
  /** Şeritler ve "Yeni" gibi dikkat çeken etiketler: zemin ve yazı. */
  ribbon: string;
  onRibbon: string;
  /** Sayfa sonundaki koyu alt bilgi alanı. */
  footer: string;
  footerLine: string;
  footerInk: string;
  footerMuted: string;
  tints: { sky: string; mint: string; peach: string; butter: string; neutral: string };
  tileFrame: string;
  tileFrameLine: string;
  shadowOpacity: number;
  statusBar: 'light' | 'dark';
};

/** Orman: aydınlık tema. Yosun yeşili zemin, orman yeşili ve kehribar. */
const orman: AppPalette = {
  page: '#F3F6EC',
  surface: '#FFFFFF',
  hero: '#2D6A3E',
  line: '#D8E2CF',
  depth: '#C3D1B8',
  track: '#DCEBD5',
  secondary: '#DCEBD5',
  selected: '#DCEBD5',
  row: '#F3F6EC',
  backdrop: 'rgba(30, 42, 32, 0.55)',
  accent: '#2D6A3E',
  accentDepth: '#1F4D2C',
  accentInk: '#245A33',
  onAccent: '#FFFFFF',
  heroButton: '#F4B23E',
  heroButtonDepth: '#B7791F',
  onHeroButton: '#1E2A20',
  focus: '#2D6A3E',
  ink: '#1E2A20',
  muted: '#4D5C4F',
  success: '#10B981',
  danger: '#9E342E',
  dangerSoft: '#FFF0EF',
  dangerLine: '#F2C9C6',
  highlightSoft: '#FCEBC8',
  highlightInk: '#7A4B00',
  tabCountActive: 'rgba(255, 255, 255, 0.22)',
  ribbon: '#F4B23E',
  onRibbon: '#1E2A20',
  footer: '#1E2A20',
  footerLine: 'rgba(243, 246, 236, 0.12)',
  footerInk: '#F3F6EC',
  footerMuted: '#C9D6C2',
  tints: { sky: '#D3ECE6', mint: '#E1EFD8', peach: '#FBE1CC', butter: '#F8EEC3', neutral: '#E8EEDF' },
  tileFrame: 'rgba(255, 255, 255, 0.5)',
  tileFrameLine: 'rgba(30, 42, 32, 0.08)',
  shadowOpacity: 0.35,
  statusBar: 'dark',
};

/** Gece kodcusu: karanlık tema. Camgöbeği, fıstık yeşili, fuşya. */
const geceKodcusu: AppPalette = {
  page: '#0F172A',
  surface: '#1E293B',
  hero: '#111A2E',
  line: '#334155',
  depth: '#020617',
  track: '#334155',
  secondary: '#273449',
  selected: 'rgba(34, 211, 238, 0.12)',
  row: 'rgba(255, 255, 255, 0.03)',
  backdrop: 'rgba(2, 6, 23, 0.78)',
  accent: '#22D3EE',
  accentDepth: '#0E7490',
  accentInk: '#22D3EE',
  onAccent: '#0F172A',
  heroButton: '#22D3EE',
  heroButtonDepth: '#0E7490',
  onHeroButton: '#0F172A',
  focus: '#22D3EE',
  ink: '#F1F5F9',
  muted: '#94A3B8',
  success: '#A3E635',
  danger: '#FCA5A5',
  dangerSoft: 'rgba(248, 113, 113, 0.12)',
  dangerLine: 'rgba(248, 113, 113, 0.4)',
  highlightSoft: 'rgba(232, 121, 249, 0.16)',
  highlightInk: '#F0ABFC',
  tabCountActive: 'rgba(15, 23, 42, 0.18)',
  ribbon: '#E879F9',
  onRibbon: '#2E0636',
  footer: '#020617',
  footerLine: 'rgba(255, 255, 255, 0.08)',
  footerInk: '#F1F5F9',
  footerMuted: '#94A3B8',
  tints: { sky: '#1E3A5F', mint: '#123B36', peach: '#3B1F3F', butter: '#3A3317', neutral: '#243247' },
  tileFrame: 'rgba(255, 255, 255, 0.05)',
  tileFrameLine: 'rgba(255, 255, 255, 0.08)',
  shadowOpacity: 0.6,
  statusBar: 'light',
};

export const palettes: Record<ThemeMode, AppPalette> = { light: orman, dark: geceKodcusu };

type ThemeContextValue = {
  mode: ThemeMode;
  palette: AppPalette;
  toggleMode: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

/** Uygulama her açıldığında aydınlık temayla başlar; seçim yalnızca o oturum boyunca geçerlidir. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('light');
  const value = useMemo<ThemeContextValue>(() => ({
    mode,
    palette: palettes[mode],
    toggleMode: () => setMode((current) => (current === 'light' ? 'dark' : 'light')),
  }), [mode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useAppTheme, ThemeProvider içinde kullanılmalı.');
  return value;
}

/** Ortak parçalar için: ThemeProvider dışında da çalışır, o zaman aydınlık temayı döndürür. */
export function useThemePalette(): AppPalette {
  return useContext(ThemeContext)?.palette ?? palettes.light;
}
