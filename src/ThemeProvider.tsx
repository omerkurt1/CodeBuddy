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
  focus: string;
  ink: string;
  muted: string;
  /** İlerleme ve başarı. */
  success: string;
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

/** Merak: aydınlık tema. Çivit mavisi, kehribar, zümrüt yeşili. */
const merak: AppPalette = {
  page: '#F8FAFC',
  surface: '#FFFFFF',
  hero: '#EEF2FF',
  line: '#E2E8F0',
  depth: '#CBD5E1',
  track: '#E0E7FF',
  secondary: '#EEF2FF',
  selected: '#EEF2FF',
  row: '#F8FAFC',
  backdrop: 'rgba(15, 23, 42, 0.55)',
  accent: '#4F46E5',
  accentDepth: '#3730A3',
  accentInk: '#4338CA',
  onAccent: '#FFFFFF',
  focus: '#4F46E5',
  ink: '#0F172A',
  muted: '#475569',
  success: '#10B981',
  highlightSoft: '#FEF3C7',
  highlightInk: '#92400E',
  tabCountActive: 'rgba(255, 255, 255, 0.22)',
  ribbon: '#FBBF24',
  onRibbon: '#451A03',
  footer: '#1E1B4B',
  footerLine: 'rgba(255, 255, 255, 0.12)',
  footerInk: '#FFFFFF',
  footerMuted: '#C7D2FE',
  tints: { sky: '#E0E7FF', mint: '#D1FAE5', peach: '#FCE7F3', butter: '#FEF3C7', neutral: '#F1F5F9' },
  tileFrame: 'rgba(255, 255, 255, 0.5)',
  tileFrameLine: 'rgba(15, 23, 42, 0.06)',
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
  focus: '#22D3EE',
  ink: '#F1F5F9',
  muted: '#94A3B8',
  success: '#A3E635',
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

export const palettes: Record<ThemeMode, AppPalette> = { light: merak, dark: geceKodcusu };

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
