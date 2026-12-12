import type { ImageSource } from 'expo-image';

/** Kartın arka plan tonu: temanın `tints` renklerinden biri. */
export type GalleryTint = 'sky' | 'mint' | 'peach' | 'butter';

/**
 * Anasayfadaki tüm oyunlar.
 * [rota, ad, oyna etiketi, konu, kart resmi, ton, resim saydam mı]
 * "oyna etiketi" testlerin aradığı asıl düğme adıdır; her oyun için sayfada yalnızca bir kez kullanılır.
 */
export const gallery = [
  ['/stil-atolyesi', 'Stil Atölyesi', 'Stil Atölyesi’ni oyna', 'Python · Listeler', require('../../assets/stil-atolyesi/cover.webp'), 'peach', true],
  ['/mahalle-kargo', 'Mahalle Kargo', 'Mahalle Kargo’yu oyna', 'Python · Döngüler ve koşullar', require('../../assets/cargo/town.webp'), 'mint'],
  ['/sera-nobeti', 'Sera Nöbeti', 'Sera Nöbeti’ni oyna', 'Python · Döngüler ve koşullar', require('../../assets/greenhouse/cover.webp'), 'mint'],
  ['/oda-atolyesi', 'Oda Atölyesi', 'Oda Atölyesi’ni oyna', 'Python · Listeler ve döngüler', require('../../assets/playground/room.webp'), 'sky'],
  ['/ray-kosusu', 'Ray Koşusu', 'Ray Koşusu’nu oyna', 'Python · Karşılaştırma', require('../../assets/playground/rails.webp'), 'sky'],
  ['/cek-birak-golf', 'Çek Bırak Golf', 'Çek Bırak Golf’ü oyna', 'Python · Yüzde hesabı', require('../../assets/golf/gate.webp'), 'mint'],
  ['/drag-yarisi', 'Drag Yarışı', 'Drag Yarışı’nı oyna', 'Python · Değişkenler', require('../../assets/drag-race/player.webp'), 'butter', true],
  ['/iz-arenasi', 'İz Arenası', 'İz Arenası’nı oyna', 'Python · Mantıksal VE', require('../../assets/iz-arena/player.webp'), 'sky', true],
  ['/bulut-parkuru', 'Bulut Parkuru', 'Bulut Parkuru’nu oyna', 'Python · Tür dönüşümü', require('../../assets/bulut-parkuru/cover.webp'), 'sky', true],
  ['/cizgi-arenasi', 'Çizgi Arenası', 'Çizgi Arenası’nı oyna', 'Python · Karşılaştırma', require('../../assets/cizgi-arenasi/cover.webp'), 'sky', true],
  ['/iki-kisilik-dart', 'İki Kişilik Dart', 'İki Kişilik Dart oyna', 'Python · Toplama', require('../../assets/arcade/dartboard.webp'), 'peach', true],
  ['/basket-atma', 'Basket Atma', 'Basket Atma oyna', 'Python · Tür dönüşümü', require('../../assets/arcade/basketball.webp'), 'butter', true],
  ['/hazine-avcisi', 'Hazine Avcısı', 'Hazine Avcısı’nı oyna', 'Python · print() ve değişkenler', require('../../assets/arcade/chest.webp'), 'butter', true],
  ['/dans-kombosu', 'Dans Kombosu', 'Dans Kombosu’nu oyna', 'Koreografi', require('../../assets/dance/xbot-cover.webp'), 'sky'],
  ['/hayvan-ciftligi', 'Hayvan Çiftliği', 'Hayvan Çiftliği’ni oyna', 'Python · Fonksiyon çağrıları', require('../../assets/farm/cover.webp'), 'mint'],
] as const;

export type GalleryEntry = (typeof gallery)[number];
export type GalleryRoute = GalleryEntry[0];

export const galleryByRoute = Object.fromEntries(gallery.map((item) => [item[0], item])) as Record<GalleryRoute, GalleryEntry>;

/** Açılmadan önce zorluk seçtiren oyunlar. */
export const DIFFICULTY_GAMES = new Set<GalleryRoute>([
  '/mahalle-kargo',
  '/basket-atma',
  '/hazine-avcisi',
  '/iki-kisilik-dart',
  '/bulut-parkuru',
  '/iz-arenasi',
  '/drag-yarisi',
  '/cek-birak-golf',
  '/cizgi-arenasi',
  '/ray-kosusu',
  '/stil-atolyesi',
]);

/** Kartlarda ve öne çıkanlar alanında görünen kısa tanıtım. */
export const gameBlurb: Record<GalleryRoute, string> = {
  '/stil-atolyesi': 'Listelerle kıyafet, renk ve aksesuar seç; karakterine kendi tarzını giydir.',
  '/mahalle-kargo': 'Bisikletle mahalleyi dolaş, 7 posta kutusuna gazete bırak. Drift yap, turbo doldur!',
  '/sera-nobeti': 'Python kodun her gün nemi ölçer ve hangi bitkinin sulanacağına karar verir.',
  '/oda-atolyesi': 'Listeler ve döngülerle odayı eşyalarla doldur, her şeyi yerli yerine koy.',
  '/ray-kosusu': 'Raylar arasında koş, engelleri karşılaştırma ifadeleriyle aş.',
  '/cek-birak-golf': 'Topu çek, bırak ve deliğe gönder. Atış gücünü yüzdeyle hesapla.',
  '/drag-yarisi': 'Değişkenleri doğru kur, nitroyu zamanında ateşle ve rakibini geç.',
  '/iz-arenasi': 'Arenada iz bırak; mantıksal VE ile güvenli hamleyi bul.',
  '/bulut-parkuru': 'Bulutların üstünde zıpla, tür dönüşümüyle yeni yollar aç.',
  '/cizgi-arenasi': 'Çizgi savaşçını yönet, karşılaştırmalarla doğru anı yakala.',
  '/iki-kisilik-dart': 'Aynı cihazda iki oyuncu, üçer dart. Python sorusu +10 puan getirir.',
  '/basket-atma': 'Tek başına antrenman yap ya da arkadaşınla düelloya gir.',
  '/hazine-avcisi': 'Tilkinin kancasını salla, altınları ve sandıkları yukarı çek.',
  '/dans-kombosu': 'Hareket kartlarını sırala, X Bot için 8 vuruşluk bir koreografi kur.',
  '/hayvan-ciftligi': 'ciftlik.py dosyasındaki çağrıyı düzelt, hayvanlar sırayla harekete geçsin.',
};

/** Öne çıkanlar vitrini: geniş resmi olan oyunlar. */
export const featuredRoutes: readonly GalleryRoute[] = [
  '/mahalle-kargo', '/oda-atolyesi', '/hayvan-ciftligi', '/ray-kosusu', '/sera-nobeti', '/dans-kombosu',
];

/** Konuya göre keşfet: her sütun bir Python kavramı. */
export const conceptColumns: { id: string; title: string; icon: 'box' | 'git-branch' | 'repeat' | 'list' | 'hash' | 'code'; routes: readonly GalleryRoute[] }[] = [
  { id: 'degisken', title: 'Değişkenler', icon: 'box', routes: ['/drag-yarisi', '/hazine-avcisi'] },
  { id: 'kosul', title: 'Koşullar', icon: 'git-branch', routes: ['/ray-kosusu', '/cizgi-arenasi', '/iz-arenasi'] },
  { id: 'dongu', title: 'Döngüler', icon: 'repeat', routes: ['/mahalle-kargo', '/sera-nobeti', '/dans-kombosu'] },
  { id: 'liste', title: 'Listeler', icon: 'list', routes: ['/stil-atolyesi', '/oda-atolyesi'] },
  { id: 'sayi', title: 'Sayılar', icon: 'hash', routes: ['/bulut-parkuru', '/basket-atma', '/cek-birak-golf', '/iki-kisilik-dart'] },
  { id: 'fonksiyon', title: 'Fonksiyonlar', icon: 'code', routes: ['/hayvan-ciftligi'] },
];

/** Kısa turlar: rozetleriyle birlikte. */
export const quickPlays: { route: GalleryRoute; badge: string }[] = [
  { route: '/hazine-avcisi', badge: '5 atış' },
  { route: '/iki-kisilik-dart', badge: '2 kişilik' },
  { route: '/basket-atma', badge: '1–2 kişi' },
  { route: '/cek-birak-golf', badge: 'Tek vuruş' },
  { route: '/cizgi-arenasi', badge: 'Düello' },
];

/** Yan yana iki panel ve tam liste sekmeleri için oyun grupları. */
export const shelves: { id: string; title: string; subtitle: string; routes: readonly GalleryRoute[]; ribbons?: Partial<Record<GalleryRoute, string>> }[] = [
  {
    id: 'build',
    title: 'İnşa Et ve Tasarla',
    subtitle: 'Karakter, mahalle, sera ve oda kurarak kodla.',
    routes: ['/stil-atolyesi', '/mahalle-kargo', '/sera-nobeti', '/oda-atolyesi'],
    ribbons: { '/stil-atolyesi': 'Yeni', '/mahalle-kargo': 'Popüler' },
  },
  {
    id: 'speed',
    title: 'Hız ve Refleks',
    subtitle: 'Yarış, ray, parkur ve arena oyunlarıyla pratik yap.',
    routes: ['/drag-yarisi', '/ray-kosusu', '/bulut-parkuru', '/iz-arenasi', '/cizgi-arenasi'],
    ribbons: { '/drag-yarisi': 'Hızlı', '/bulut-parkuru': 'Yeni' },
  },
  {
    id: 'arcade',
    title: 'Arcade ve Macera',
    subtitle: 'Kısa bulmacalar, spor ve klasik macera oyunları.',
    routes: ['/hazine-avcisi', '/cek-birak-golf', '/hayvan-ciftligi', '/dans-kombosu', '/iki-kisilik-dart', '/basket-atma'],
  },
];

export type GalleryArt = number | ImageSource;
