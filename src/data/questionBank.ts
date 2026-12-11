import { runLessonPython, type LessonValue } from './lessonPython.ts';

export type CodingConcept =
  | 'donguler_kosullar'
  | 'degiskenler'
  | 'tur_donusumu'
  | 'listeler'
  | 'fonksiyonlar';

export type SkillLevel = 1 | 2 | 3 | 4;
export type QuestionKind = 'predict' | 'fill' | 'debug' | 'write';
export type GameDifficulty = 'kolay' | 'orta' | 'zor';

export function parseDifficulty(raw?: string | string[]): GameDifficulty {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (val === 'orta' || val === 'zor' || val === 'kolay') return val;
  return 'kolay';
}

const DIFFICULTY_INFO: Record<GameDifficulty, {
  id: GameDifficulty;
  label: string;
  short: string;
  desc: string;
  level: SkillLevel;
  pointsLabel: string;
}> = {
  kolay: {
    id: 'kolay',
    label: 'Kolay',
    short: 'Oku ve Tahmin Et',
    desc: 'Çoktan seçmeli kod okuma soruları.',
    level: 1,
    pointsLabel: '+20 p',
  },
  orta: {
    id: 'orta',
    label: 'Orta',
    short: 'Boşluğu Doldur',
    desc: 'Eksik anahtar kelime veya operatörü tamamla.',
    level: 2,
    pointsLabel: '+35 p',
  },
  zor: {
    id: 'zor',
    label: 'Zor',
    short: 'Hata Bul ve Kod Yaz',
    desc: 'Gerçek Python editörüyle hata düzelt ve kod yaz.',
    level: 3,
    pointsLabel: '+55–80 p',
  },
};

export function difficultyMeta(difficulty: GameDifficulty) {
  return DIFFICULTY_INFO[difficulty];
}

export type PythonCheckCase = {
  label: string;
  values: Record<string, LessonValue>;
  input?: string;
  expected: LessonValue;
};

export type CodingQuestion = {
  id: string;
  concept: CodingConcept;
  level: SkillLevel;
  kind: QuestionKind;
  title: string;
  prompt: string;
  code: string;
  options?: readonly string[];
  answer?: string;
  accepts?: readonly string[];
  pythonCheck?: {
    command: string;
    solution: string;
    cases: readonly PythonCheckCase[];
  };
  hints: readonly [string, string];
  explanation: string;
};

export type FailedTestCase = {
  label: string;
  expected: string;
  actual: string;
};

export type EvaluationResult = {
  correct: boolean;
  message: string;
  hintMessage?: string;
  failedCase?: FailedTestCase;
  attemptCode: string;
  expectedCode: string;
};

export const CONCEPT_LABELS: Record<CodingConcept, string> = {
  donguler_kosullar: 'Döngüler ve Koşullar',
  degiskenler: 'Değişkenler',
  tur_donusumu: 'Tür Dönüşümü',
  listeler: 'Listeler',
  fonksiyonlar: 'Fonksiyonlar',
};

const LEVEL_INFO: Record<SkillLevel, { label: string; badge: string; points: number }> = {
  1: { label: 'Oku & Tahmin Et', badge: 'Lv.1', points: 20 },
  2: { label: 'Boşluğu Doldur', badge: 'Lv.2', points: 35 },
  3: { label: 'Hatayı Bul', badge: 'Lv.3', points: 55 },
  4: { label: 'Kendin Yaz', badge: 'Lv.4', points: 80 },
};

export function levelMeta(level: SkillLevel) {
  return LEVEL_INFO[level];
}

export const QUESTION_BANK: readonly CodingQuestion[] = [
  // Seviye 1 — Oku & Tahmin Et
  {
    id: 'dk-l1-1',
    concept: 'donguler_kosullar',
    level: 1,
    kind: 'predict',
    title: 'Boş Kutu Koşulu',
    prompt: 'Bu Python kodu çalıştığında ekranda ne yazar?',
    code: 'kutu = "bos"\nif kutu == "bos":\n    print("At!")\nelse:\n    print("Pas gec")',
    options: ['At!', 'Pas gec', 'Hata verir'],
    answer: 'At!',
    hints: [
      'İlk satırda kutu değişkenine "bos" değeri verildi.',
      'if kutu == "bos" şartı doğru olduğu için ilk blok çalışır.',
    ],
    explanation: 'kutu == "bos" koşulu True (doğru) olduğundan Python yalnızca if bloğundaki print("At!") satırını çalıştırır.',
  },
  {
    id: 'dk-l1-2',
    concept: 'donguler_kosullar',
    level: 1,
    kind: 'predict',
    title: 'Sayaç Güncelleme',
    prompt: 'Mahalledeki teslimat sayacı çalışınca ekranda hangi sayı görünür?',
    code: 'teslimat = 2\nif teslimat < 5:\n    teslimat = teslimat + 1\nprint(teslimat)',
    options: ['2', '3', '5'],
    answer: '3',
    hints: [
      '2 sayısı 5’ten küçük olduğu için if bloğu içine girilir.',
      'teslimat = teslimat + 1 satırı 2’nin üzerine 1 ekler.',
    ],
    explanation: 'Koşul sağlandığı için teslimat değeri 2 + 1 = 3 olur ve print(teslimat) ekrana 3 yazar.',
  },
  {
    id: 'dk-l1-3',
    concept: 'donguler_kosullar',
    level: 1,
    kind: 'predict',
    title: 'Turbo Şarj Kontrolü',
    prompt: 'Bu kod çalıştığında ekranda hangi yazı görünür?',
    code: 'sarj = 90\nif sarj >= 80:\n    print("Turbo")\nelse:\n    print("Normal")',
    options: ['Turbo', 'Normal', '90'],
    answer: 'Turbo',
    hints: [
      'sarj değeri 90 olduğu için 80 veya daha büyük olma şartı sağlanır.',
      'if bloğu çalışır ve "Turbo" yazdırılır.',
    ],
    explanation: '90 >= 80 doğru olduğu için Python if bloğundaki print("Turbo") satırını çalıştırır.',
  },

  // Seviye 2 — Boşluğu Doldur
  {
    id: 'dk-l2-1',
    concept: 'donguler_kosullar',
    level: 2,
    kind: 'fill',
    title: 'Koşul Anahtar Kelimesi',
    prompt: 'Yalnızca boş posta kutularına gazete atmak için boşluğa uygun Python anahtar kelimesini yaz.',
    code: 'for kutu in kutular:\n    ___ kutu == "bos":\n        gazete_at(kutu)',
    answer: 'if',
    accepts: ['if'],
    hints: [
      'Python’da "eğer bu şart doğruysa" demek için kullanılan iki harfli kelime nedir?',
      'Küçük harflerle if yazmalısın.',
    ],
    explanation: 'if anahtar kelimesi yalnızca kutu == "bos" olan satırlarda altındaki girintili komutu çalıştırır.',
  },
  {
    id: 'dk-l2-2',
    concept: 'donguler_kosullar',
    level: 2,
    kind: 'fill',
    title: 'Turbo Sınır Operatörü',
    prompt: 'Drift şarjı 80 ve üzerinde olduğunda turbo açılması için boşluğa doğru karşılaştırma operatörünü yaz.',
    code: 'if drift_sarji ___ 80:\n    turbo_ac()',
    answer: '>=',
    accepts: ['>='],
    hints: [
      '"Büyük veya eşit" anlamına gelen iki karakterlik Python operatörü gerekiyor.',
      'Önce büyüktür (>), hemen ardından eşittir (=): >=',
    ],
    explanation: '>= operatörü drift_sarji tam 80 olduğunda da, 80’i geçtiğinde de turbo_ac() komutunu çalıştırır.',
  },
  {
    id: 'dk-l2-3',
    concept: 'donguler_kosullar',
    level: 2,
    kind: 'fill',
    title: 'Eşitlik Kontrolü',
    prompt: 'Kutunun "bos" değerine eşit olup olmadığını kontrol etmek için boşluğu doldur.',
    code: 'if kutu ___ "bos":\n    gazete_at(kutu)',
    answer: '==',
    accepts: ['=='],
    hints: [
      'Python’da eşitliği karşılaştırmak için tek = yerine çift işaret kullanılır.',
      'İki tane eşittir işareti yaz: ==',
    ],
    explanation: '== karşılaştırma operatörü iki değerin birbirine eşit olup olmadığını kontrol eder.',
  },

  // Seviye 3 — Hatayı Bul (Gerçek Python kontrolü)
  {
    id: 'dk-l3-1',
    concept: 'donguler_kosullar',
    level: 3,
    kind: 'debug',
    title: 'Ters Çalışan Kutu Kuralı',
    prompt: 'Bu kod şu an dolu kutulara atış yapıp boş kutuları pas geçiyor! Hatalı operatörü düzelt.',
    code: 'if kutu != "bos":\n    karar("at")\nelse:\n    karar("gec")',
    pythonCheck: {
      command: 'karar',
      solution: 'if kutu == "bos":\n    karar("at")\nelse:\n    karar("gec")',
      cases: [
        { label: 'Boş kutu -> at', values: { kutu: 'bos' }, expected: 'at' },
        { label: 'Dolu kutu -> gec', values: { kutu: 'dolu' }, expected: 'gec' },
      ],
    },
    hints: [
      'İlk satırdaki != operatörü "eşit değilse" anlamına geliyor.',
      'kutu != "bos" yerine kutu == "bos" yaz.',
    ],
    explanation: '!= yerine == kullandığında yalnızca boş kutular için karar("at"), diğerleri için karar("gec") çalışır.',
  },
  {
    id: 'dk-l3-2',
    concept: 'donguler_kosullar',
    level: 3,
    kind: 'debug',
    title: 'Sınır Değeri Hatası',
    prompt: 'Şarj tam 80 iken de "turbo" vermesi gerekirken şu an "normal" diyor. Sınır koşulunu düzelt.',
    code: 'if sarj > 80:\n    karar("turbo")\nelse:\n    karar("normal")',
    pythonCheck: {
      command: 'karar',
      solution: 'if sarj >= 80:\n    karar("turbo")\nelse:\n    karar("normal")',
      cases: [
        { label: 'Şarj 80 (sınır) -> turbo', values: { sarj: 80 }, expected: 'turbo' },
        { label: 'Şarj 50 -> normal', values: { sarj: 50 }, expected: 'normal' },
      ],
    },
    hints: [
      '80 > 80 karşılaştırması False verir, bu yüzden tam 80 değerinde turbo kaçıyor.',
      '> operatörünü >= olarak değiştir.',
    ],
    explanation: '>= ("büyük veya eşit") sınır değerini de kapsar; böylece sarj == 80 olduğunda da turbo devreye girer.',
  },

  // Seviye 4 — Kendin Yaz (Gerçek Python kontrolü)
  {
    id: 'dk-l4-1',
    concept: 'donguler_kosullar',
    level: 4,
    kind: 'write',
    title: 'Boş Kutuları Say',
    prompt: 'kutular listesindeki her elemanı gez; yalnızca "bos" olanlar için teslim değişkenini 1 artır ve karar(teslim) ile bildir.',
    code: 'teslim = 0\nfor durum in kutular:\n    # durum "bos" ise teslim degerini 1 artir\n    teslim = teslim\nkarar(teslim)',
    pythonCheck: {
      command: 'karar',
      solution: 'teslim = 0\nfor durum in kutular:\n    if durum == "bos":\n        teslim = teslim + 1\nkarar(teslim)',
      cases: [
        { label: '2 boş, 1 dolu kutu', values: { kutular: ['bos', 'dolu', 'bos'] }, expected: 2 },
        { label: '1 boş, 1 dolu kutu', values: { kutular: ['dolu', 'bos'] }, expected: 1 },
      ],
    },
    hints: [
      'for döngüsünün içine if durum == "bos": koşulunu yaz.',
      'Koşulun bir kademe içine teslim = teslim + 1 satırını ekle.',
    ],
    explanation: 'for döngüsü ve if filtresi birlikte çalıştığında yalnızca eşleşen öğeler sayılır.',
  },
  {
    id: 'dk-l4-2',
    concept: 'donguler_kosullar',
    level: 4,
    kind: 'write',
    title: 'Çift Şartlı Turbo Kuralı',
    prompt: 'durum "drift" VE sarj en az 80 ise karar("turbo"), değilse karar("normal") çalıştıran kodu yaz.',
    code: '# durum ve sarj degiskenlerini kontrol et\nkarar("normal")',
    pythonCheck: {
      command: 'karar',
      solution: 'if durum == "drift" and sarj >= 80:\n    karar("turbo")\nelse:\n    karar("normal")',
      cases: [
        { label: 'Drift + 85 şarj -> turbo', values: { durum: 'drift', sarj: 85 }, expected: 'turbo' },
        { label: 'Drift + 40 şarj -> normal', values: { durum: 'drift', sarj: 40 }, expected: 'normal' },
        { label: 'Düz sürüş + 95 şarj -> normal', values: { durum: 'duz', sarj: 95 }, expected: 'normal' },
      ],
    },
    hints: [
      'İki şartın aynı anda sağlanması için and bağlacını kullan: if durum == "drift" and sarj >= 80:',
      'else: dalında karar("normal") çağır.',
    ],
    explanation: 'and bağlacı her iki şart da True olduğunda turbo bloğunu çalıştırır; biri bile eksikse else bloğu çalışır.',
  },

  // ==================== DEĞİŞKENLER (Hazine Avcısı, İki Kişilik Dart, Drag Yarışı) ====================
  {
    id: 'deg-l1-1',
    concept: 'degiskenler',
    level: 1,
    kind: 'predict',
    title: 'Altın Puanı Toplama',
    prompt: 'Bu Python kodu çalıştığında ekranda hangi sayı yazar?',
    code: 'altin = 50\nbonus = 25\nprint(altin + bonus)',
    options: ['50', '75', '5025'],
    answer: '75',
    hints: [
      'altin ve bonus sayısal değerlerdir.',
      '50 + 25 toplama işlemi yapılır.',
    ],
    explanation: 'Sayı tutan iki değişken + ile toplandığında 50 + 25 = 75 sonucu ekrana yazılır.',
  },
  {
    id: 'deg-l1-2',
    concept: 'degiskenler',
    level: 1,
    kind: 'predict',
    title: 'Güncellenen Hız',
    prompt: 'Vites yükseldikten sonra print(hiz) ekrana ne yazar?',
    code: 'hiz = 40\nhiz = hiz + 30\nprint(hiz)',
    options: ['40', '30', '70'],
    answer: '70',
    hints: [
      'İkinci satır eski hiz değerine (40) 30 ekler ve sonucu tekrar hiz içine koyar.',
      '40 + 30 = 70 olur.',
    ],
    explanation: 'Değişkenler yeni bir değer atanarak güncellenir; hiz artık 70 değerini tutar.',
  },
  {
    id: 'deg-l2-1',
    concept: 'degiskenler',
    level: 2,
    kind: 'fill',
    title: 'Skor Değişkeni',
    prompt: 'Ok isabet ettiğinde mevcut skora 20 puan eklemek için boşluğa hangi değişken adı gelmeli?',
    code: 'skor = 60\nyeni_skor = ___ + 20',
    answer: 'skor',
    accepts: ['skor'],
    hints: [
      'İlk satırda 60 değerini saklayan değişkenin adını kullanmalısın.',
      'Küçük harflerle skor yaz.',
    ],
    explanation: 'Mevcut puanı tutan skor değişkeni yeni toplama işleminin içine doğrudan konur.',
  },
  {
    id: 'deg-l2-2',
    concept: 'degiskenler',
    level: 2,
    kind: 'fill',
    title: 'Kalan Hak Azaltma',
    prompt: 'Bir atış sonrası kalan hak sayısını 1 azaltmak için boşluğu operatörle doldur.',
    code: 'hak = 5\nhak = hak ___ 1',
    answer: '-',
    accepts: ['-'],
    hints: [
      'Sayıyı azaltmak için çıkarma işareti gerekir.',
      'Tek karakterlik çıkarma operatörü: -',
    ],
    explanation: 'hak - 1 ifadesi her denemede hakkı bir azaltıp tekrar hak değişkenine yazar.',
  },
  {
    id: 'deg-l3-1',
    concept: 'degiskenler',
    level: 3,
    kind: 'debug',
    title: 'Yanlış Değişken Kullanımı',
    prompt: 'Bu kod vites artsa da sürekli eski hızı (yedek) gönderiyor! Gerçek hiz üzerine nitro ekle.',
    code: 'toplam = yedek + nitro\nkarar(toplam)',
    pythonCheck: {
      command: 'karar',
      solution: 'toplam = hiz + nitro\nkarar(toplam)',
      cases: [
        { label: 'Hız 80 + Nitro 25 -> 105', values: { hiz: 80, nitro: 25, yedek: 10 }, expected: 105 },
        { label: 'Hız 50 + Nitro 15 -> 65', values: { hiz: 50, nitro: 15, yedek: 10 }, expected: 65 },
      ],
    },
    hints: [
      'yedek değişkeni sabit 10 değerini tutuyor; asıl hız hiz değişkeninde.',
      'yedek yerine hiz yaz.',
    ],
    explanation: 'Doğru değişken adını kullanmak hesapların her araç hızında dinamik çalışmasını sağlar.',
  },
  {
    id: 'deg-l3-2',
    concept: 'degiskenler',
    level: 3,
    kind: 'debug',
    title: 'İki Katı Çarpan Hatası',
    prompt: 'Hazine puanının 2 ile çarpılması gerekirken toplama yapılmış! İşlemi düzelt.',
    code: 'sonuc = puan + 2\nkarar(sonuc)',
    pythonCheck: {
      command: 'karar',
      solution: 'sonuc = puan * 2\nkarar(sonuc)',
      cases: [
        { label: 'Puan 15 -> 30', values: { puan: 15 }, expected: 30 },
        { label: 'Puan 40 -> 80', values: { puan: 40 }, expected: 80 },
      ],
    },
    hints: [
      '2 katını almak için toplama (+) yerine çarpma operatörü kullanmalısın.',
      'Python’da çarpma işareti * karakteridir.',
    ],
    explanation: 'puan * 2 ifadesi mevcut değeri ikiyle çarpar.',
  },
  {
    id: 'deg-l4-1',
    concept: 'degiskenler',
    level: 4,
    kind: 'write',
    title: 'Üç Atış Toplamı',
    prompt: 'ilk, ikinci ve ucuncu değişkenlerini toplayıp karar(toplam) ile gönder.',
    code: 'toplam = 0\nkarar(toplam)',
    pythonCheck: {
      command: 'karar',
      solution: 'toplam = ilk + ikinci + ucuncu\nkarar(toplam)',
      cases: [
        { label: '20 + 15 + 10 -> 45', values: { ilk: 20, ikinci: 15, ucuncu: 10 }, expected: 45 },
        { label: '50 + 25 + 5 -> 80', values: { ilk: 50, ikinci: 25, ucuncu: 5 }, expected: 80 },
      ],
    },
    hints: [
      'Üç değişkeni + işaretiyle aynı satırda toplayabilirsin.',
      'toplam = ilk + ikinci + ucuncu yaz.',
    ],
    explanation: 'Değişkenler matematiksel ifadelerde tıpkı sayılar gibi birbiriyle toplanabilir.',
  },
  {
    id: 'deg-l4-2',
    concept: 'degiskenler',
    level: 4,
    kind: 'write',
    title: 'Bonus Çarpan Hesabı',
    prompt: 'toplam değerini (puan * carpan) + bonus olarak hesapla ve karar(toplam) çağır.',
    code: 'toplam = 0\nkarar(toplam)',
    pythonCheck: {
      command: 'karar',
      solution: 'toplam = puan * carpan + bonus\nkarar(toplam)',
      cases: [
        { label: '10 * 3 + 5 -> 35', values: { puan: 10, carpan: 3, bonus: 5 }, expected: 35 },
        { label: '20 * 2 + 10 -> 50', values: { puan: 20, carpan: 2, bonus: 10 }, expected: 50 },
      ],
    },
    hints: [
      'Çarpma (*) toplamadan (+) önce çalışır.',
      'toplam = puan * carpan + bonus yazman yeterli.',
    ],
    explanation: 'İşlem önceliği sayesinde önce puan * carpan çarpılır, ardından bonus eklenir.',
  },

  // ==================== TÜR DÖNÜŞÜMÜ (Basket Atma, Bulut Parkuru, Çek Bırak Golf) ====================
  {
    id: 'tur-l1-1',
    concept: 'tur_donusumu',
    level: 1,
    kind: 'predict',
    title: 'Metin ve Sayı Farkı',
    prompt: 'Bu Python kodu çalıştığında ekranda hangi sonuç görünür?',
    code: 'guc = "4"\nprint(int(guc) + 2)',
    options: ['"42"', '6', 'Hata verir'],
    answer: '6',
    hints: [
      'int("4") tırnak içindeki yazıyı tam sayı 4 değerine çevirir.',
      '4 + 2 işleminin sonucunu düşün.',
    ],
    explanation: 'int() metni tam sayıya çevirdiği için 4 + 2 = 6 bulunur.',
  },
  {
    id: 'tur-l1-2',
    concept: 'tur_donusumu',
    level: 1,
    kind: 'predict',
    title: 'Tırnaklı Tekrarlama',
    prompt: 'int() kullanılmadan metin 2 ile çarpılırsa ekranda ne yazar?',
    code: 'puan = "5"\nprint(puan * 2)',
    options: ['10', '55', '7'],
    answer: '55',
    hints: [
      '"5" tırnak içinde olduğu için bir yazı (metin) sayılır.',
      'Python’da bir metni 2 ile çarpmak yazıyı yan yana 2 kez tekrarlar.',
    ],
    explanation: '"5" bir sayı değil metindir; "5" * 2 yan yana "55" üretir. Sayısal çarpım için int("5") gerekir.',
  },
  {
    id: 'tur-l2-1',
    concept: 'tur_donusumu',
    level: 2,
    kind: 'fill',
    title: 'Metni Tam Sayıya Çevir',
    prompt: 'Tırnak içindeki "1" değerini sayı olarak toplamak için boşluğa uygun fonksiyonu yaz.',
    code: 'can = can + ___("1")',
    answer: 'int',
    accepts: ['int'],
    hints: [
      'İngilizce tam sayı (integer) kelimesinin ilk 3 harfi nedir?',
      'Küçük harflerle int yaz.',
    ],
    explanation: 'int("1") metni 1 tam sayısına çevirir ve toplama hatasız çalışır.',
  },
  {
    id: 'tur-l2-2',
    concept: 'tur_donusumu',
    level: 2,
    kind: 'fill',
    title: 'Vuruş Yüzdesi',
    prompt: 'Vuruş gücünü %50’ye ayarlamak için 100’ü tam bölen sayıyı boşluğa yaz.',
    code: 'vurus = 100 // ___',
    answer: '2',
    accepts: ['2'],
    hints: [
      '100’ü kaça bölersek sonuç 50 olur?',
      'Boşluğa 2 yaz.',
    ],
    explanation: '// tam sayı bölmesidir; 100 // 2 sonucu tam sayı 50 verir.',
  },
  {
    id: 'tur-l3-1',
    concept: 'tur_donusumu',
    level: 3,
    kind: 'debug',
    title: 'Tırnak Yüzünden Hata',
    prompt: 'guc_metni bir metin ("30") olduğu için + 20 ile toplanamıyor! int() ile onar.',
    code: 'sonuc = guc_metni + 20\nkarar(sonuc)',
    pythonCheck: {
      command: 'karar',
      solution: 'sonuc = int(guc_metni) + 20\nkarar(sonuc)',
      cases: [
        { label: '"30" + 20 -> 50', values: { guc_metni: '30' }, expected: 50 },
        { label: '"65" + 20 -> 85', values: { guc_metni: '65' }, expected: 85 },
      ],
    },
    hints: [
      'guc_metni değişkenini int(...) parantezi içine almalısın.',
      'sonuc = int(guc_metni) + 20 yaz.',
    ],
    explanation: 'Metin ile sayı doğrudan toplanamaz; önce int() ile sayıya çevrilmelidir.',
  },
  {
    id: 'tur-l3-2',
    concept: 'tur_donusumu',
    level: 3,
    kind: 'debug',
    title: 'Yanlış Metin Çarpımı',
    prompt: 'atis_yazisi = "3" olduğundan çarpım "333" çıkıyor. Gerçek sayı çarpımı için düzelt.',
    code: 'puan = atis_yazisi * 3\nkarar(puan)',
    pythonCheck: {
      command: 'karar',
      solution: 'puan = int(atis_yazisi) * 3\nkarar(puan)',
      cases: [
        { label: '"3" * 3 -> 9', values: { atis_yazisi: '3' }, expected: 9 },
        { label: '"5" * 3 -> 15', values: { atis_yazisi: '5' }, expected: 15 },
      ],
    },
    hints: [
      'Metni sayıya çevirmeden çarparsan yazı tekrar eder.',
      'atis_yazisi yerine int(atis_yazisi) kullan.',
    ],
    explanation: 'int(atis_yazisi) gerçek sayı verir; böylece 3 * 3 = 9 hesaplanır.',
  },
  {
    id: 'tur-l4-1',
    concept: 'tur_donusumu',
    level: 4,
    kind: 'write',
    title: 'İki Metni Sayıca Topla',
    prompt: 'Metin gelen ilk_atis ve ikinci_atis değerlerini tam sayıya çevirip topla ve karar(...) ile gönder.',
    code: 'toplam = 0\nkarar(toplam)',
    pythonCheck: {
      command: 'karar',
      solution: 'toplam = int(ilk_atis) + int(ikinci_atis)\nkarar(toplam)',
      cases: [
        { label: '"4" + "6" -> 10', values: { ilk_atis: '4', ikinci_atis: '6' }, expected: 10 },
        { label: '"12" + "8" -> 20', values: { ilk_atis: '12', ikinci_atis: '8' }, expected: 20 },
      ],
    },
    hints: [
      'Her iki değişkenin başına da ayrı ayrı int(...) koymalısın.',
      'toplam = int(ilk_atis) + int(ikinci_atis) yaz.',
    ],
    explanation: 'İki metni sayı gibi toplamak için ikisini de int() ile dönüştürmek gerekir.',
  },
  {
    id: 'tur-l4-2',
    concept: 'tur_donusumu',
    level: 4,
    kind: 'write',
    title: 'Tam Bölme ile Güç',
    prompt: 'Metin gelen guc değerini tam sayıya çevirip 2’ye tam böl (//) ve karar(...) ile gönder.',
    code: 'yarim = 0\nkarar(yarim)',
    pythonCheck: {
      command: 'karar',
      solution: 'yarim = int(guc) // 2\nkarar(yarim)',
      cases: [
        { label: '"80" // 2 -> 40', values: { guc: '80' }, expected: 40 },
        { label: '"50" // 2 -> 25', values: { guc: '50' }, expected: 25 },
      ],
    },
    hints: [
      'Önce int(guc) ile metni sayıya çevir, sonra // 2 yaz.',
      'yarim = int(guc) // 2 yazabilirsin.',
    ],
    explanation: 'int() + // birlikte metin girdisinden güvenli tam sayı yüzdesi hesaplar.',
  },

  // ==================== LİSTELER (Stil Atölyesi) ====================
  {
    id: 'lis-l1-1',
    concept: 'listeler',
    level: 1,
    kind: 'predict',
    title: 'İki Listeyi Birleştirme',
    prompt: 'Bu Python kodu çalıştığında ekranda ne görünür?',
    code: 'renkler = ["mavi"]\nrenkler = renkler + ["mor"]\nprint(renkler)',
    options: ['["mavi", "mor"]', '["mor"]', '"mavimor"'],
    answer: '["mavi", "mor"]',
    hints: [
      '+ işareti iki listeyi uc uca ekler.',
      'Önceki "mavi" korunur, sonuna "mor" eklenir.',
    ],
    explanation: 'Listelerde + operatörü ikinci listenin elemanlarını ilkinin sonuna ekleyerek yeni bir liste oluşturur.',
  },
  {
    id: 'lis-l1-2',
    concept: 'listeler',
    level: 1,
    kind: 'predict',
    title: 'Boş Liste Ekleme',
    prompt: 'İkinci liste boşsa print(sepet) sonucu ne olur?',
    code: 'sepet = ["sapka"] + []\nprint(sepet)',
    options: ['["sapka"]', '[]', '["sapka", ""]'],
    answer: '["sapka"]',
    hints: [
      '[] içinde hiç eleman olmayan boş bir listedir.',
      'Boş listeyle birleştirmek ilk listeyi değiştirmez.',
    ],
    explanation: 'Boş liste [] eklendiğinde ilk listenin elemanları olduğu gibi kalır.',
  },
  {
    id: 'lis-l2-1',
    concept: 'listeler',
    level: 2,
    kind: 'fill',
    title: 'Altın Tacı Ekle',
    prompt: 'Mevcut kombin listesinin sonuna ["tac"] listesini eklemek için boşluğa doğru işareti yaz.',
    code: 'kombin = ["elbise"] ___ ["tac"]',
    answer: '+',
    accepts: ['+'],
    hints: [
      'Python’da iki listeyi birleştiren tek karakterli operatör nedir?',
      'Toplama işareti (+) yaz.',
    ],
    explanation: '+ işareti ile iki listeyi birleştirerek altın tacı kombini bozmadan ekleyebilirsin.',
  },
  {
    id: 'lis-l2-2',
    concept: 'listeler',
    level: 2,
    kind: 'fill',
    title: 'Liste Parantezi',
    prompt: 'Tek elemanlı bir liste oluşturmak için "canta" yazısının solundaki parantezi tamamla.',
    code: 'esya = ___"canta"]',
    answer: '[',
    accepts: ['['],
    hints: [
      'Sağ tarafta kapatma köşeli parantezi ] görünüyor.',
      'Açma köşeli parantezi [ yaz.',
    ],
    explanation: 'Python’da listeler [ ve ] köşeli parantezleriyle tanımlanır.',
  },
  {
    id: 'lis-l3-1',
    concept: 'listeler',
    level: 3,
    kind: 'debug',
    title: 'Kaybolan Elbise Hatası',
    prompt: 'Bu kod mevcut kombin listesini silip yerine sadece ["tac"] koyuyor! Eski eşyaları da koru.',
    code: 'kombin = ["tac"]\nkarar(kombin)',
    pythonCheck: {
      command: 'karar',
      solution: 'kombin = kombin + ["tac"]\nkarar(kombin)',
      cases: [
        { label: 'elbise + tac', values: { kombin: ['elbise'] }, expected: ['elbise', 'tac'] },
        { label: 'ceket + tac', values: { kombin: ['ceket'] }, expected: ['ceket', 'tac'] },
      ],
    },
    hints: [
      'Yeni listeyi oluştururken eski kombin listesini de + ile katmalısın.',
      'kombin = kombin + ["tac"] yaz.',
    ],
    explanation: 'kombin + ["tac"] eski kıyafetleri silmeden sonuna yeni eşyayı ekler.',
  },
  {
    id: 'lis-l3-2',
    concept: 'listeler',
    level: 3,
    kind: 'debug',
    title: 'Ters Sıra Hatası',
    prompt: 'yeni_esya listenin başına değil sonuna gelmeli! Birleştirme sırasını düzelt.',
    code: 'sonuc = [yeni_esya] + dolap\nkarar(sonuc)',
    pythonCheck: {
      command: 'karar',
      solution: 'sonuc = dolap + [yeni_esya]\nkarar(sonuc)',
      cases: [
        { label: 'dolap + kemer', values: { dolap: ['tisort'], yeni_esya: 'kemer' }, expected: ['tisort', 'kemer'] },
        { label: 'dolap + sapka', values: { dolap: ['pantolon'], yeni_esya: 'sapka' }, expected: ['pantolon', 'sapka'] },
      ],
    },
    hints: [
      'İlk yazılan liste başta, ikinci yazılan liste sonda yer alır.',
      'dolap + [yeni_esya] şeklinde yer değiştir.',
    ],
    explanation: 'Liste birleştirmede sıra önemlidir; dolap + [yeni_esya] yeni parçayı sona ekler.',
  },
  {
    id: 'lis-l4-1',
    concept: 'listeler',
    level: 4,
    kind: 'write',
    title: 'Kombine İki Parça Ekle',
    prompt: 'Mevcut kombin listesine önce ["kemer"], sonra ekstra listesini ekleyip karar(...) ile gönder.',
    code: 'kombin = kombin\nkarar(kombin)',
    pythonCheck: {
      command: 'karar',
      solution: 'kombin = kombin + ["kemer"] + ekstra\nkarar(kombin)',
      cases: [
        { label: 'elbise + kemer + tac', values: { kombin: ['elbise'], ekstra: ['tac'] }, expected: ['elbise', 'kemer', 'tac'] },
        { label: 'ceket + kemer + []', values: { kombin: ['ceket'], ekstra: [] }, expected: ['ceket', 'kemer'] },
      ],
    },
    hints: [
      'Birden fazla listeyi + + ile arka arkaya birleştirebilirsin.',
      'kombin = kombin + ["kemer"] + ekstra yaz.',
    ],
    explanation: 'Zincirleme liste toplama işlemi tüm parçaları sırasıyla tek listede toplar.',
  },
  {
    id: 'lis-l4-2',
    concept: 'listeler',
    level: 4,
    kind: 'write',
    title: 'Listede Tac Kontrolü',
    prompt: 'kombin listesini for ile gez; içinde "tac" varsa "tacli" değilse "sade" kararını ver.',
    code: 'durum = "sade"\nkarar(durum)',
    pythonCheck: {
      command: 'karar',
      solution: 'durum = "sade"\nfor parca in kombin:\n    if parca == "tac":\n        durum = "tacli"\nkarar(durum)',
      cases: [
        { label: 'Tac var -> tacli', values: { kombin: ['elbise', 'tac'] }, expected: 'tacli' },
        { label: 'Tac yok -> sade', values: { kombin: ['elbise', 'sapka'] }, expected: 'sade' },
      ],
    },
    hints: [
      'for parca in kombin: döngüsü içinde if parca == "tac": şartını kontrol et.',
      'Şart sağlanırsa durum = "tacli" yap.',
    ],
    explanation: 'for ve if birlikte bir listenin içinde aranan bir parçanın bulunup bulunmadığını denetler.',
  },
];

export function pickQuestionForLevel(
  concept: CodingConcept,
  level: SkillLevel,
  seenIds: readonly string[] = [],
): CodingQuestion {
  const pool = QUESTION_BANK.filter((q) => q.concept === concept && q.level === level);
  const candidates = pool.length ? pool : QUESTION_BANK.filter((q) => q.concept === concept);
  const unseen = candidates.find((q) => !seenIds.includes(q.id));
  return unseen ?? candidates[0] ?? QUESTION_BANK[0];
}

export function pickQuestionForDifficulty(
  concept: CodingConcept,
  difficulty: GameDifficulty,
  seenIds: readonly string[] = [],
): CodingQuestion {
  if (difficulty === 'kolay') {
    return pickQuestionForLevel(concept, 1, seenIds);
  }
  if (difficulty === 'orta') {
    return pickQuestionForLevel(concept, 2, seenIds);
  }
  const debugFirst = QUESTION_BANK.filter((q) => q.concept === concept && q.level === 3 && !seenIds.includes(q.id));
  if (debugFirst.length > 0) return debugFirst[0];
  const hardPool = QUESTION_BANK.filter((q) => q.concept === concept && (q.level === 3 || q.level === 4));
  const unseenHard = hardPool.find((q) => !seenIds.includes(q.id));
  return unseenHard ?? hardPool[0] ?? QUESTION_BANK[0];
}

export function pickQuestionByIndex(
  concept: CodingConcept,
  difficulty: GameDifficulty,
  index = 0,
): CodingQuestion {
  const targetLevels: readonly SkillLevel[] =
    difficulty === 'kolay' ? [1] : difficulty === 'orta' ? [2] : [3, 4];
  const pool = QUESTION_BANK.filter((q) => q.concept === concept && targetLevels.includes(q.level));
  const candidates = pool.length ? pool : QUESTION_BANK.filter((q) => q.concept === concept);
  const safeIndex = Math.abs(Math.floor(index)) % candidates.length;
  return candidates[safeIndex] ?? QUESTION_BANK[0];
}

export function evaluateCodingQuestion(question: CodingQuestion, rawSubmission: string): EvaluationResult {
  const trimmed = rawSubmission.trim();

  if (question.kind === 'predict') {
    const answer = question.answer ?? '';
    const correct = trimmed === answer;
    return {
      correct,
      message: correct ? `Doğru! ${question.explanation}` : `Doğru cevap: ${answer}. ${question.explanation}`,
      hintMessage: correct ? undefined : question.hints[0],
      attemptCode: trimmed ? `Tahmin: ${trimmed}` : 'Seçim yapılmadı',
      expectedCode: `Tahmin: ${answer}`,
    };
  }

  if (question.kind === 'fill') {
    const answer = question.answer ?? '';
    const validAnswers = question.accepts ?? [answer];
    const correct = validAnswers.includes(trimmed);
    let hintMessage: string | undefined;
    if (!correct) {
      if (answer === '==' && trimmed === '=') {
        hintMessage = 'Tek = değer atar; eşitlik sormak için çift işaret kullan.';
      } else if (answer === '>=' && trimmed === '>') {
        hintMessage = '> işareti sınır değerini dahil etmez; "büyük veya eşit" için yanına = ekle.';
      } else if (answer === '<=' && trimmed === '<') {
        hintMessage = '< işareti sınır değerini dahil etmez; "küçük veya eşit" için yanına = ekle.';
      } else {
        hintMessage = question.hints[0];
      }
    }
    return {
      correct,
      message: correct ? `Harika! ${question.explanation}` : `Doğru parça: ${answer}. ${question.explanation}`,
      hintMessage,
      attemptCode: question.code.replace('___', () => trimmed || '?'),
      expectedCode: question.code.replace('___', () => answer),
    };
  }

  const check = question.pythonCheck;
  if (!check) {
    return {
      correct: false,
      message: 'Bu soru doğrulanamadı.',
      attemptCode: trimmed,
      expectedCode: question.code,
    };
  }

  for (const sample of check.cases) {
    const res = runLessonPython(rawSubmission, sample.values, check.command, sample.input);
    if (res.status !== 'ran') {
      return {
        correct: false,
        message: `Satır ${res.line}: ${res.message}`,
        attemptCode: trimmed,
        expectedCode: check.solution,
      };
    }
    const output = res.outputs[0];
    if (res.outputs.length !== 1 || !output) {
      return {
        correct: false,
        message: `${sample.label} testinde ${check.command}(...) tam 1 kez çağrılmalı.`,
        attemptCode: trimmed,
        expectedCode: check.solution,
      };
    }
    const equal = Array.isArray(sample.expected) && Array.isArray(output.value)
      ? sample.expected.length === output.value.length && sample.expected.every((v, i) => v === (output.value as LessonValue[])[i])
      : output.value === sample.expected;
    if (!equal) {
      return {
        correct: false,
        message: `${sample.label} için beklenen sonuç "${String(sample.expected)}", gelen ise "${String(output.value)}".`,
        failedCase: {
          label: sample.label,
          expected: String(sample.expected),
          actual: String(output.value),
        },
        attemptCode: trimmed,
        expectedCode: check.solution,
      };
    }
  }

  return {
    correct: true,
    message: `Tüm testler geçti! ${question.explanation}`,
    attemptCode: trimmed,
    expectedCode: check.solution,
  };
}
