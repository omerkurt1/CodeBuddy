import type { LessonId } from './lessonIds.ts';
import { runLessonPython, type LessonValue } from './lessonPython.ts';

export const lessons = {
  'ilk-kod': {
    title: 'Hazine Avcısı', topic: 'İlk Python kodum', world: 'fox',
    intro: 'Kancayla ganimet topla. Tur bitince bir Python sorusu sana bir kanca hakkı daha kazandırabilir. print(), parantezin içindeki değeri ekrana yazar. Bir değişkenin değerini görmek için adını tırnaksız yaz.',
    examples: ['print("ganimet")', 'ganimet = "Altın"\nprint(ganimet)'],
    captions: ['Ekranda ganimet yazar', 'Ekranda Altın yazar'],
  },
  'yem-sayaci': {
    title: 'Yem Sayacı', topic: 'Değişkenler', world: 'farm',
    intro: 'Sabah yem miktarı değişebiliyor. Bir değişken, bir değere verdiğimiz isim. Ezberden bir sayı yazmak yerine o ismi kullanırsan Python o anda içinde hangi değer varsa onu alır.',
    examples: ['elma = 3\nsepet = elma', 'elma = 8\nsepet = elma'],
    captions: ['Sepette 3 elma', 'Sepette 8 elma'],
  },
  'yem-hesabi': {
    title: 'Yem Hesabı', topic: 'Girdi ve tür dönüşümü', world: 'farm',
    intro: 'Sayaç ekranındaki 3, Python’a metin olarak gelebilir. Tırnak içindeki rakamla sayı arasında fark var. Sayıyla işlem yapacaksan int() ile metni önce bir tam sayıya çevir.',
    examples: ['"3" * 2  # "33"', 'int("3") * 2  # 6'],
    captions: ['Yazı tekrar ediyor', 'Sayı çarpılıyor'],
  },
  'kalkis-kosulu': {
    title: 'Kalkış İzni', topic: 'Koşullar ve sınır değeri', world: 'launch',
    intro: 'Finn, hangarın ne zaman açılacağına bir koşulla karar veriyor. if içindeki karşılaştırma doğruysa ilk bölüm çalışır. Değilse else bölümü çalışır. Tam sınırdaki değeri mutlaka dene.',
    examples: ['10 > 10   # False', '10 >= 10  # True'],
    captions: ['10, 10’dan büyük değil', '10, 10’a eşit'],
  },
  'dans-dongusu': {
    title: 'Dans Kombosu', topic: 'Hareketleri sırala', world: 'dance',
    intro: 'X Bot her kart için iki vuruş dans eder. Dört yuvayı hareket kartlarıyla doldur. Aynı hareketi istediğin kadar seçebilirsin. Sıralaman hazırsa müziği başlat.',
    examples: [],
    captions: [],
  },
  'pizza-listesi': {
    title: 'Pizza Siparişi', topic: 'Listeler', world: 'pizza',
    intro: 'Siparişte birden fazla malzeme olabilir. Köşeli parantezlerle birkaç öğeyi tek listede toplarız. Artı işareti iki listeyi birleştirir. İkinci liste boşsa ilk liste olduğu gibi kalır.',
    examples: ['["elma"] + []', '["elma"] + ["armut"]'],
    captions: ['Sadece elma', 'Elma ve armut'],
  },
  'sushi-fonksiyonu': {
    title: 'Sushi Porsiyonu', topic: 'Fonksiyonlar ve return', world: 'sushi',
    intro: 'Panda aynı hesabı farklı siparişlerde kullanıyor. def ile bir fonksiyon tanımlarız. Parametre, çağırırken verdiğimiz değeri alır. return ise çıkan sonucu çağıran satıra geri verir.',
    examples: ['def puan_ekle(puan):\n    return puan + 5', 'puan_ekle(3)  # 8\npuan_ekle(6)  # 11'],
    captions: ['Hesabı bir kez yaz', 'İki farklı değerle kullan'],
  },
} as const satisfies Record<LessonId, { title: string; topic: string; world: string; intro: string; examples: readonly string[]; captions: readonly string[] }>;

type Case = { label: string; values: Record<string, LessonValue>; input?: string; expected: LessonValue };
type Exercise = {
  file: string; command: string; starter: string; task: string; hints: readonly [string, string]; cases: Case[];
};

export const exercises = {
  'yem-sayaci': {
    file: 'sayac.py', command: 'yem_dok',
    starter: 'yem = yedek\nyem_dok(yem)',
    task: 'Yemliği sayaçta yazan miktarla doldur. yedek değişkeninde her zaman 1 yem var.',
    hints: ['İlk satırda yem, değerini nereden alıyor?', 'Sayaçtaki güncel sayı sayac değişkeninde.'],
    cases: [
      { label: 'Sayaç: 3 yem', values: { sayac: 3, yedek: 1 }, expected: 3 },
      { label: 'Sayaç: 6 yem', values: { sayac: 6, yedek: 1 }, expected: 6 },
    ],
  },
  'yem-hesabi': {
    file: 'yem.py', command: 'yem_dok',
    starter: 'yem = input("Sayaç kaç gösteriyor?")\ntoplam = yem + 2\nyem_dok(toplam)',
    task: 'Sayaç metin gönderiyor. Sayaçtaki miktara iki yem ekle.',
    hints: ['İkinci satırda toplanan iki değer aynı türde mi?', 'int() ile sayaçtan gelen metni tam sayıya çevirebilirsin.'],
    cases: [
      { label: 'Sayaç: "4"', values: {}, input: '4', expected: 6 },
      { label: 'Sayaç: "7"', values: {}, input: '7', expected: 9 },
    ],
  },
  'pizza-listesi': {
    file: 'pizza.py', command: 'pizza_yap',
    starter: 'malzemeler = ["peynir"]\npizza_yap(malzemeler)',
    task: 'Her pizzada peynir olsun. Siparişin ekstra listesindeki malzemeleri de kullan.',
    hints: ['İkinci siparişte hangi malzeme kayboluyor?', 'Python’da iki listeyi + ile birleştirebilirsin.'],
    cases: [
      { label: 'Peynirli', values: { ekstra: [] }, expected: ['peynir'] },
      { label: 'Peynirli ve sucuklu', values: { ekstra: ['sucuk'] }, expected: ['peynir', 'sucuk'] },
    ],
  },
  'sushi-fonksiyonu': {
    file: 'sushi.py', command: 'sushi_hazirla',
    starter: 'def porsiyon(adet):\n    return 2\n\nsushi_hazirla(porsiyon(kisi))',
    task: 'Her kişiye iki dilim hazırla. porsiyon fonksiyonu, kişi sayısına göre toplamı döndürsün.',
    hints: ['Fonksiyonun cevabı, adet değişince değişiyor mu?', 'return satırında adet ile kişi başı dilim sayısını kullan.'],
    cases: [
      { label: '1 kişilik', values: { kisi: 1 }, expected: 2 },
      { label: '3 kişilik', values: { kisi: 3 }, expected: 6 },
    ],
  },
} satisfies Partial<Record<LessonId, Exercise>>;
export type ExerciseId = keyof typeof exercises;
export function isExercise(id: string): id is ExerciseId {
  return Object.prototype.hasOwnProperty.call(exercises, id);
}

export function evaluateExercise(id: ExerciseId, source: string) {
  const exercise: Exercise = exercises[id];
  return exercise.cases.map((sample) => {
    const result = runLessonPython(source, sample.values, exercise.command, sample.input);
    if (result.status !== 'ran') return { ...result, passed: false as const };
    const output = result.outputs[0];
    const value = output?.value ?? null;
    const expected = sample.expected;
    const sorted = Array.isArray(value) ? [...value].sort() : [];
    const equal = Array.isArray(expected)
      ? sorted.length === expected.length && [...expected].sort().every((item, i) => item === sorted[i])
      : value === expected;
    const needsFunction = id === 'sushi-fonksiyonu' && !result.calledFunction;
    return { status: 'ran' as const, value, line: output?.line, passed: result.outputs.length === 1 && equal && !needsFunction,
      count: result.outputs.length, needsFunction };
  });
}
