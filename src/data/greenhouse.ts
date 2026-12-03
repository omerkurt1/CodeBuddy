import { runLessonPython } from './lessonPython.ts';

export const greenhouseStarter = `su = baslangic_suyu
for gun in gunler:
    for bitki in bitkiler():
        if su > 0:
            su = su - sula(bitki)
    gunu_bitir()`;

export const greenhouseLesson = {
  topic: 'Saksıyı ne zaman sulamalı?',
  intro: 'Her saksının nemi gün içinde değişir. Her bitkiye sıra geldiğinde nemini ölç. Depoda su varsa ve toprak kuruysa o saksıyı sula.',
  examples: [
    'olcum = nem(bitki)',
    '1 < 2  # True\n2 < 2  # False',
    'su > 0 and olcum < 2',
  ],
  captions: [
    'Bu satırı bitki döngüsünün içine yaz. nem(bitki) o saksının o anki nemini verir.',
    'Nem 0 veya 1 ise sula. Nem 2 veya 3 ise toprağın yeterince suyu var.',
    'and iki koşulun da doğru olmasını ister. Sulayınca depodan bir doz eksilir.',
  ],
} as const;

export const greenhousePlants = [
  { id: 'tomato', key: 'domates', name: 'Domates' },
  { id: 'lettuce', key: 'marul', name: 'Marul' },
  { id: 'flower', key: 'cicek', name: 'Çiçek' },
] as const;

export const greenhouseRounds = [
  {
    name: 'İlk nöbet',
    brief: 'Depoda 6 doz su var. Üç güne de yetecek bir sulama programı yaz.',
    water: 6, moisture: [2, 2, 3], drying: [[2, 1, 2], [2, 1, 2], [2, 1, 2]],
    weather: ['Açık', 'Açık', 'Açık'], arrival: 0,
  },
  {
    name: 'Sıcak gün',
    brief: 'İkinci gün sıcak geçecek. Üçüncü güne de su ayır.',
    water: 7, moisture: [3, 3, 3], drying: [[1, 1, 1], [3, 2, 3], [2, 1, 2]],
    weather: ['Serin', 'Sıcak', 'Açık'], arrival: 0,
  },
  {
    name: 'Yeni fide',
    brief: 'Çiçek fidesi üçüncü gün geliyor. Depoda onun için de su bırak.',
    water: 5, moisture: [3, 2, 0], drying: [[2, 1, 2], [2, 1, 2], [2, 1, 2]],
    weather: ['Açık', 'Açık', 'Açık'], arrival: 2,
  },
] as const;

export type GreenhouseRound = typeof greenhouseRounds[number];
export const moistureGoal = 2;
export const moistureMax = 3;
const days = [1, 2, 3];

export type GreenhouseSnapshot = {
  day: number;
  water: number;
  plants: { present: boolean; moisture: number; growth: number; thirsty: boolean }[];
};

export type GreenhouseFrame = GreenhouseSnapshot & { action: 'water' | 'day'; target?: number };

export function greenhouseStart(round: GreenhouseRound): GreenhouseSnapshot {
  return {
    day: 1,
    water: round.water,
    plants: round.moisture.map((moisture, i) => ({
      present: i < 2 || !round.arrival, moisture, growth: 1, thirsty: false,
    })),
  };
}

type GreenhouseResult =
  | { frames: GreenhouseFrame[]; success: true; water: number }
  | { frames: GreenhouseFrame[]; success: false; error: string; line?: number };

export function runGreenhousePython(source: string, round: GreenhouseRound): GreenhouseResult {
  const state = greenhouseStart(round);
  let missed: { day: number; name: string } | undefined;
  let completed = 0;
  const frames: GreenhouseFrame[] = [];

  const frame = (action: GreenhouseFrame['action'], target?: number) => {
    frames.push({ day: state.day, water: state.water, plants: state.plants.map((plant) => ({ ...plant })), action, target });
  };
  function plantIndex(name: unknown) {
    return greenhousePlants.findIndex((plant, index) => plant.key === name && state.plants[index].present);
  }
  const done = { error: 'Üç gün de bitti. Döngüyü üç günle sınırla.' };

  const result = runLessonPython(source, { baslangic_suyu: round.water, gunler: days }, '', undefined, {
    bitkiler(args) {
      if (args.length) return { error: 'bitkiler() içine bir değer yazman gerekmiyor.' };
      if (completed >= days.length) return done;
      return greenhousePlants.filter((_, i) => state.plants[i].present).map(({ key }) => key);
    },
    nem(args) {
      const index = plantIndex(args[0]);
      if (args.length !== 1 || index < 0) return { error: 'nem() içine seradaki bir bitkinin adını yaz.' };
      if (completed >= days.length) return done;
      return state.plants[index].moisture;
    },
    sula(args) {
      const index = plantIndex(args[0]);
      if (args.length !== 1 || index < 0) return { error: 'sula() içine seradaki bir bitkinin adını yaz.' };
      if (completed >= days.length) return done;
      if (!state.water) return 0;
      state.water--;
      const plant = state.plants[index];
      plant.moisture = Math.min(moistureMax, plant.moisture + 2);
      plant.thirsty = plant.moisture < moistureGoal;
      frame('water', index);
      return 1;
    },
    gunu_bitir(args) {
      if (args.length) return { error: 'gunu_bitir() içine bir değer yazman gerekmiyor.' };
      if (completed >= days.length) return done;
      for (const [index, plant] of state.plants.entries()) {
        if (!plant.present) continue;
        plant.thirsty = plant.moisture < moistureGoal;
        if (plant.thirsty) missed ??= { day: state.day, name: greenhousePlants[index].name };
        else plant.growth = Math.min(4, plant.growth + 1);
      }
      frame('day');
      for (const [index, plant] of state.plants.entries()) {
        if (plant.present) plant.moisture = Math.max(0, plant.moisture - round.drying[completed][index]);
      }
      completed++;
      if (completed < days.length) {
        state.day++;
        if (round.arrival === completed) {
          state.plants[2].present = true;
          state.plants[2].growth = 2;
        }
      }
      return null;
    },
  });

  if (result.status !== 'ran') return { frames: [], error: result.message, line: result.line, success: false };
  if (completed !== days.length) return { frames, error: 'Üç günü tamamlamak için gunu_bitir() komutunu her gün bir kez çalıştır.', success: false };
  if (missed) return { frames, error: `${missed.day}. gün ${missed.name.toLocaleLowerCase('tr-TR')} susuz kaldı. Her saksının nemini döngü içinde nem(bitki) ile ölç. Su varsa ve nem 2’nin altındaysa sula.`, success: false };
  return { frames, success: true, water: state.water };
}
