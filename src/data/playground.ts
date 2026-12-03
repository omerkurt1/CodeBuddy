import { runLessonPython } from './lessonPython.ts';

export const furniture = {
  koltuk: 'Koltuk',
  lamba: 'Lamba',
  dolap: 'Çekmeceli dolap',
} as const;
export type Furniture = keyof typeof furniture;
export const roomStarter = 'for esya in kutu:\n    yerlestir(esya)';
export const roomSolution = roomStarter.replace('kutu:', 'siparis:');
export const roomLesson = {
  topic: 'Bir listeyi sırayla gez',
  intro: 'Eşyalar kutuya karışık konmuş. Sipariş listesine bakarsan hangi eşyanın önce gelmesi gerektiğini öğrenirsin.',
  examples: [
    'sirali = ["lamba", "koltuk"]',
    'for esya in sirali:\n    yerlestir(esya)',
  ],
  captions: [
    'Liste iki eşya tutuyor. Python listeyi soldan sağa okur.',
    'İlk turda esya lamba olur, ikinci turda koltuk. yerlestir(esya) sıradaki boş yeri doldurur.',
  ],
} as const;

export const roomOrders: readonly (readonly Furniture[])[] = [
  ['lamba', 'koltuk', 'dolap'], ['dolap', 'lamba', 'koltuk'], ['koltuk', 'dolap', 'lamba'],
  ['dolap', 'koltuk', 'lamba'], ['lamba', 'dolap', 'koltuk'], ['koltuk', 'lamba', 'dolap'],
];

export type RoomFrame = { item: Furniture; correct: boolean };
export type Run<T> = { frames: T[]; message: string; success: boolean };

export function runRoom(source: string, order: readonly Furniture[]): Run<RoomFrame> {
  const frames: RoomFrame[] = [];
  const result = runLessonPython(source, { siparis: [...order], kutu: [order[1], order[2], order[0]] }, 'yerlestir');
  if (result.status !== 'ran') return { frames, message: `${result.line}. satır. ${result.message}`, success: false };
  for (const { value, line } of result.outputs) {
    if (typeof value !== 'string' || !Object.hasOwn(furniture, value)) {
      return { frames, message: `${line}. satırda kutuda bulunmayan bir eşya seçtin.`, success: false };
    }
    const expected = order[frames.length];
    if (!expected) return { frames, message: 'Üç yer de doldu. Fazladan eşya yerleştirdin.', success: false };
    const item = value as Furniture;
    frames.push({ item, correct: item === expected });
    if (item !== expected) {
      return { frames, message: `${frames.length}. yere ${furniture[item].toLocaleLowerCase('tr')} geldi. Burada ${furniture[expected].toLocaleLowerCase('tr')} olmalı.`, success: false };
    }
  }
  const success = frames.length === order.length;
  return { frames, success, message: success ? 'Oda hazır! Üç eşya da yerini buldu.' : 'Boş yer kaldı. Listendeki her eşya için yerlestir(esya) çalışmalı.' };
}

export const lanes = ['sol', 'orta', 'sag'] as const;
export type Lane = typeof lanes[number];
export const laneNames = { sol: 'Sol', orta: 'Orta', sag: 'Sağ' } as const;
type Obstacle = { kind: 'bariyer' | 'vagon'; open: Lane };
export const railStarter = 'for engel in parkur:\n    zipla()';
export const railSolution = 'for engel in parkur:\n    if engel == "bariyer":\n        zipla()\n    else:\n        serit_sec(bos_serit())';
export const railLesson = {
  topic: 'Engeli görünce karar ver',
  intro: 'Döngü parkurdaki engelleri tek tek okur. Bariyerin üstünden zıpla. Vagona gelince boş şeridi seç.',
  examples: [
    'engel == "bariyer"',
    'if engel == "bariyer":\n    zipla()',
    'else:\n    serit_sec(bos_serit())',
  ],
  captions: [
    'Çift eşittir işareti iki değerin aynı olup olmadığını sorar.',
    'Karşıdaki engel bariyerse if içindeki zipla() çalışır.',
    'Bu parkurda bariyerin dışındaki tek engel vagon. else, o durumda çalışır. bos_serit() boş şeridin adını verir.',
  ],
} as const;

export function railCourse(round: number): Obstacle[] {
  const routes = [
    ['bariyer', 'sol', 'sag', 'bariyer'],
    ['sag', 'bariyer', 'orta', 'bariyer', 'sol'],
    ['bariyer', 'orta', 'sag', 'bariyer', 'sol', 'bariyer'],
    ['sol', 'bariyer', 'sag', 'orta', 'bariyer', 'sag'],
  ] as const;
  return routes[round % routes.length].map((stop) =>
    stop === 'bariyer' ? { kind: 'bariyer', open: 'orta' } : { kind: 'vagon', open: stop });
}

export type RailFrame = { obstacle: Obstacle; from: Lane; lane: Lane; jump: boolean; correct: boolean };

export function runRail(source: string, course: readonly Obstacle[]): Run<RailFrame> {
  const frames: RailFrame[] = [];
  let lane: Lane = 'orta';
  let collision: string | undefined;

  function step(action: 'jump' | 'lane', selected: Lane = lane) {
    if (collision) return null;
    const obstacle = course[frames.length];
    if (!obstacle) return { error: 'Finişten sonra fazladan bir hareket yaptın.' };
    const correct = obstacle.kind === 'bariyer' ? action === 'jump' : action === 'lane' && selected === obstacle.open;
    frames.push({ obstacle, from: lane, lane: selected, jump: action === 'jump', correct });
    lane = selected;
    if (!correct) collision = obstacle.kind === 'bariyer'
      ? `${frames.length}. engel bariyerdi. Üzerinden zipla() ile geçebilirsin.`
      : `${frames.length}. engelde vagon vardı. Boş şerit ${laneNames[obstacle.open].toLocaleLowerCase('tr')} taraftaydı.`;
    return null;
  }

  const result = runLessonPython(source, { parkur: course.map(({ kind }) => kind) }, 'print', undefined, {
    bos_serit: (args) => {
      if (args.length) return { error: 'bos_serit() değer almaz.' };
      const obstacle = course[frames.length];
      return obstacle?.kind === 'vagon' ? obstacle.open : null;
    },
    zipla: (args) => args.length ? { error: 'zipla() değer almaz.' } : step('jump'),
    serit_sec: ([value, ...extra]) => typeof value === 'string' && lanes.includes(value as Lane) && !extra.length
      ? step('lane', value as Lane) : { error: 'serit_sec() bir şerit adı bekler. bos_serit() ile boş şeridi bulabilirsin.' },
  });
  if (collision) return { frames, message: collision, success: false };
  if (result.status !== 'ran') return { frames, message: `${result.line}. satır. ${result.message}`, success: false };
  const success = frames.length === course.length;
  return { frames, success, message: success ? `Finişe vardın! ${frames.length} yıldız topladın.` : 'Finişe daha var. Döngüde her engel için bir hareket seç.' };
}
