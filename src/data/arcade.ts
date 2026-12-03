export type Point = { x: number; y: number };

export const darts = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

export function dartScore(x: number, y: number) {
  const radius = Math.hypot(x, y);
  if (radius > .80) return 0;
  if (radius < .029) return 50;
  if (radius < .069) return 25;
  const degrees = Math.atan2(x, -y) * 180 / Math.PI;
  const value = darts[Math.floor((degrees + 369) / 18) % 20];
  if (radius > .74) return value * 2;
  if (radius > .445 && radius < .49) return value * 3;
  return value;
}

export const basketStart = { x: .26, y: .82 };
export const basketRim = { x: .71, y: .38 };
export const gravity = 2.5;

export function basketPosition(velocity: Point, time: number) {
  return {
    x: basketStart.x + velocity.x * time,
    y: basketStart.y + velocity.y * time + gravity * time ** 2 / 2,
  };
}

export type Loot = Point & { id: number; kind: 'gold' | 'rock' | 'chest'; size: number; value: number };

const loot: Omit<Loot, 'id' | 'x'>[] = [
  { y: .39, kind: 'gold', size: .045, value: 20 },
  { y: .60, kind: 'rock', size: .078, value: 5 },
  { y: .73, kind: 'gold', size: .079, value: 50 },
  { y: .48, kind: 'gold', size: .06, value: 30 },
  { y: .80, kind: 'chest', size: .096, value: 80 },
  { y: .55, kind: 'rock', size: .07, value: 5 },
  { y: .66, kind: 'gold', size: .065, value: 30 },
];

export function arrangeLoot(random: () => number = Math.random): Loot[] {
  const slots = [.11, .24, .37, .50, .63, .76, .89];
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return loot.map((item, id) => ({ ...item, id, x: slots[id] }));
}

export function hookHit(items: Loot[], start: Point, end: Point, aspect: number) {
  const dx = (end.x - start.x) * aspect;
  const dy = end.y - start.y;
  const length = dx * dx + dy * dy;
  if (length === 0) return;
  return items.reduce<{ item: Loot; t: number } | undefined>((nearest, item) => {
    const x = (item.x - start.x) * aspect;
    const y = item.y - start.y;
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / length));
    const distance = Math.hypot(x - t * dx, y - t * dy);
    return distance <= item.size * aspect * .55 && (!nearest || t < nearest.t) ? { item, t } : nearest;
  }, undefined)?.item;
}

export type ArcadeQuestion = { title: string; code: string; options: readonly string[]; correct: string; explanation: string };

export const dartQuestions: readonly ArcadeQuestion[] = [
  { title: 'Bonus halkası', code: 'puan = 12\nbonus = 10\nprint(puan ___ bonus)', options: ['+', '-', '*'], correct: '+', explanation: 'Toplamak için + kullanırız. 12 + 10, 22 eder.' },
  { title: 'Bonus halkası', code: 'puan = 15\nbonus = 10\nprint(puan + ___)', options: ['bonus', 'puan', '0'], correct: 'bonus', explanation: 'bonus değişkeninde 10 var. puan + bonus, 25 eder.' },
];

export const basketQuestion: ArcadeQuestion = {
  title: 'Bonus atış', code: 'isabet = "3"\nprint(___(isabet) + 1)', options: ['int', 'str', 'print'], correct: 'int',
  explanation: 'int("3") metni 3 sayısına çevirir. Böylece 1 ekleyebilirsin.',
};

export const treasureQuestions: readonly ArcadeQuestion[] = [
  { title: 'Bir kanca hakkı daha', code: 'ganimet = "Altın"\nprint(___)', options: ['ganimet', '"ganimet"', '0'], correct: 'ganimet', explanation: 'Değişkenin adını tırnaksız yazınca Python içindeki değeri kullanır.' },
  { title: 'Bir kanca hakkı daha', code: 'ganimet = "Sandık"\n___(ganimet)', options: ['print', 'str', 'int'], correct: 'print', explanation: 'print() parantezdeki değeri ekrana yazar.' },
];
