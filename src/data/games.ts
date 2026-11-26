import type { ImageSourcePropType } from 'react-native';

export type ProgrammingLanguage = 'Python' | 'JavaScript' | 'C';
export type DifficultyLevel = 'Kolay' | 'Orta' | 'Zor';

export type DemoGame = {
  id: string;
  title: string;
  language: ProgrammingLanguage;
  difficulty: DifficultyLevel;
  tint: 'sky' | 'mint' | 'butter' | 'peach';
  image: ImageSourcePropType;
  concept: string;
  shortDescription: string;
  description: string;
  code: string;
  explanation: string;
  challengePrompt: string;
  options: string[];
  correctIndex: number;
  successMessage: string;
};

export const games: DemoGame[] = [
  {
    id: 'kiyi-pusulasi',
    title: 'Kıyı Pusulası',
    language: 'Python',
    difficulty: 'Kolay',
    tint: 'sky',
    image: require('../../assets/oyun-pusula.png'),
    concept: 'Koşul ifadeleri',
    shortDescription: 'Taşları izleyerek kapibaranın yolunu bul.',
    description:
      'Sahildeki taşlar doğru yönü gösteriyor. Kapibaranın su birikintisine basmadan ilerlemesi için koşulu tamamla.',
    code: 'if yol == "temiz":\n    ileri_git(2)\nelse:\n    saga_don()',
    explanation:
      'Yol temizse iki adım ileri gider, önünde engel varsa sağa döner.',
    challengePrompt:
      'Kapibaranın önünde temiz kum yolu var. 1. seviyeyi geçmek için hangi komutu çalıştırmalı?',
    options: ['ileri_git(2)', 'saga_don()', 'geri_bekle()'],
    correctIndex: 0,
    successMessage: 'Harika! Yol temiz koşulu sağlandı ve kapibara güvenle ilerledi.',
  },
  {
    id: 'dalga-ritmi',
    title: 'Dalga Ritmi',
    language: 'JavaScript',
    difficulty: 'Kolay',
    tint: 'mint',
    image: require('../../assets/oyun-dalga.png'),
    concept: 'Döngüler',
    shortDescription: 'Kıyıdaki üç davula sırayla ritim ver.',
    description:
      'Dalgalar kıyıya vururken aynı komutu üç kez yazmak yerine kısa bir döngüyle müzik oluştur.',
    code: 'for (let i = 0; i < 3; i++) {\n  davulCal("kıyı");\n}',
    explanation:
      'Döngü sıfırdan başlayıp üçten küçük olduğu sürece davulu bir kez daha çalar.',
    challengePrompt:
      'Yukarıdaki döngü çalıştığında kıyıdaki davul toplam kaç kez çalar?',
    options: ['1 kez', '3 kez', '4 kez'],
    correctIndex: 1,
    successMessage: 'Tam isabet! i = 0, 1 ve 2 değerleri için davul tam 3 kez çaldı.',
  },
  {
    id: 'kum-kalesi-rotasi',
    title: 'Kum Kalesi Rotası',
    language: 'Python',
    difficulty: 'Orta',
    tint: 'butter',
    image: require('../../assets/oyun-kale.png'),
    concept: 'Fonksiyonlar',
    shortDescription: 'Tekneyi kum kalesine ulaştıran komutu kur.',
    description:
      'Tekrarlayan kürek ve dönüş hamlelerini tek bir fonksiyon içinde toplayarak rotayı kısalt.',
    code: 'def limana_yanaş():\n    kurek_cek()\n    halat_bagla()',
    explanation:
      'limana_yanaş() çağrıldığında içindeki iki adım sırasıyla çalışır.',
    challengePrompt:
      'Tekneyi kıyıya güvenle bağlamak için hazırladığın fonksiyonu nasıl çağırırsın?',
    options: ['limana_yanaş()', 'kurek_cek', 'if liman:'],
    correctIndex: 0,
    successMessage: 'Süper! Fonksiyonu doğru çağırdın, tekne kum kalesinin önüne yanaştı.',
  },
  {
    id: 'deniz-feneri',
    title: 'Deniz Feneri',
    language: 'C',
    difficulty: 'Orta',
    tint: 'sky',
    image: require('../../assets/oyun-fener.png'),
    concept: 'Değişkenler',
    shortDescription: 'Fenerin ışığını saat değerine göre yak.',
    description:
      'Hava kararmaya başladığında fenerin lambasını otomatik açmak için sayısal değerleri kontrol et.',
    code: 'int saat = 19;\nif (saat >= 18) {\n  feneriYak();\n}',
    explanation:
      'saat değişkeni 18 veya daha büyükse feneriYak() komutu devreye girer.',
    challengePrompt:
      'saat değeri 19 olduğuna göre C kodu fener için ne karar verir?',
    options: ['Feneri kapatır', 'Feneri yakar', 'Hiçbir şey yapmaz'],
    correctIndex: 1,
    successMessage: 'Doğru bildin! 19 >= 18 olduğu için deniz feneri ışığını yaktı.',
  },
  {
    id: 'kabuk-eslestirme',
    title: 'Kabuk Eşleştirme',
    language: 'C',
    difficulty: 'Zor',
    tint: 'peach',
    image: require('../../assets/oyun-hazine.png'),
    concept: 'Karşılaştırma',
    shortDescription: 'Aynı türdeki deniz kabuklarını kutuda topla.',
    description:
      'Kumdaki iki kabuğun rengini ve türünü karşılaştır; eşleşenleri ahşap sandığa yerleştir.',
    code: 'if (kabukA == kabukB && adet > 0) {\n  sandigaKoy();\n}',
    explanation:
      'Hem iki kabuğun aynı olması hem de sayının sıfırdan büyük olması gerekir.',
    challengePrompt:
      'kabukA = 2, kabukB = 2 ve adet = 1 ise hangi komut çalışır?',
    options: ['sandigaKoy()', 'Hata verir', 'Döngüden çıkar'],
    correctIndex: 0,
    successMessage: 'Müthiş! İki koşul da doğru olduğu için kabuklar sandığa yerleşti.',
  },
];

export function findGame(id: string | undefined) {
  return games.find((game) => game.id === id);
}
