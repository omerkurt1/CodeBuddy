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
  'dans-dongusu': {
    title: 'Dans Kombosu', topic: 'Hareketleri sırala', world: 'dance',
    intro: 'X Bot her kart için iki vuruş dans eder. Dört yuvayı hareket kartlarıyla doldur. Aynı hareketi istediğin kadar seçebilirsin. Sıralaman hazırsa müziği başlat.',
    examples: [],
    captions: [],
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
    return { status: 'ran' as const, value, line: output?.line, passed: result.outputs.length === 1 && equal,
      count: result.outputs.length };
  });
}
