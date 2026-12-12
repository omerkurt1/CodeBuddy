import { runLessonPython } from './lessonPython.ts';

export const distance = 402;
export const nitroGain = 15;
export const nitroSeconds = 1.45;
export const answerSeconds = 10;
export const questionWarningSeconds = 3;
const maxByGear = [65, 104, 143, 182, 225];
const accelByGear = [33, 29, 25, 21, 17];
export const opponents = [
  { name: 'Pist alıştırması', acceleration: 20, top: 166 },
  { name: 'Garaj düellosu', acceleration: 23, top: 180 },
  { name: 'Gece finali', acceleration: 25, top: 198 },
];
export const dragLesson = {
  topic: 'Bir değişkenin değeri nasıl artar?',
  intro: 'Yarışın yarısında nitro hazır olur. Diyelim hızın 80. Nitro 15 eklerse hızın kaç olur?',
  examples: ['hiz = 80\nnitro = 15', 'hiz = hiz + nitro', 'print(hiz)  # 95'],
  captions: [
    'hiz ve nitro iki ayrı değer tutar.',
    'Python önce sağdaki toplamı hesaplar. Sonucu tekrar hiz değişkenine yazar.',
    'Yeni hız 95 olur. Pistte de o anki hızın 15 km/sa artacak.',
  ],
};
const correctLine = 'hiz = hiz + nitro';
const choices = [correctLine, 'hiz = nitro', 'hiz = hiz - nitro'] as const;

export function dragQuestion(round: number, currentSpeed: number) {
  const speed = Math.round(currentSpeed);
  return {
    speed, target: speed + nitroGain,
    choices: choices.map((_, index) => choices[(index + 2 - round % choices.length) % choices.length]),
  };
}

export type Transmission = 'manual' | 'automatic';

export const dragCars = {
  sport: { name: 'Spor', label: 'Manuel spor otomobil', transmission: 'manual', band: [5700, 7300], launch: 1, pull: 1 },
  hatchback: { name: 'Hatchback', label: 'Otomatik hatchback', transmission: 'automatic', band: [5700, 7300], launch: 1, pull: 1 },
  sedan: { name: 'Spor Sedan', label: 'Manuel spor sedan', transmission: 'manual', band: [5500, 7400], launch: .95, pull: 1.05 },
  formula: { name: 'Formula', label: 'Manuel Formula', transmission: 'manual', band: [5900, 6900], launch: 1.04, pull: 1.12 },
  future: { name: 'Fütürist', label: 'Otomatik Fütürist', transmission: 'automatic', band: [5700, 7300], launch: 1.15, pull: 1.04 },
} as const;
export type DragCar = keyof typeof dragCars;
export const dragCarIds = Object.keys(dragCars) as DragCar[];

export type Race = {
  phase: 'ready' | 'countdown' | 'race' | 'question' | 'finish';
  elapsed: number; x: number; sceneX: number; rivalX: number; speed: number; rivalSpeed: number;
  car: DragCar; transmission: Transmission; revs: number; gear: number; cooldown: number; lever: number; shiftDirection: -1 | 1; nitro: number; questionTime: number; warning?: number; asked: boolean;
  message: string; messageTime: number; phaseTime: number; rivalFinish?: number; won?: boolean;
};

export const newRace = (transmission: Transmission = 'manual', car: DragCar = transmission === 'automatic' ? 'hatchback' : 'sport'): Race => ({
  phase: 'ready', elapsed: 0, x: 0, sceneX: 0, rivalX: 0, speed: 0, rivalSpeed: 0, gear: 1,
  car, transmission: dragCars[car].transmission, revs: 1100, cooldown: 0, lever: 0, shiftDirection: 1, nitro: 0, questionTime: answerSeconds, asked: false, message: '', messageTime: 0, phaseTime: 0,
});
export const startRace = (race: Race): Race => race.phase === 'ready' ? { ...race, phase: 'countdown', phaseTime: 2.4 } : race;

export const rpm = (race: Race) => Math.round(race.revs);

function targetRpm(race: Race, throttle: boolean) {
  const floor = throttle ? 1800 : 1100;
  return Math.min(8000, Math.round(floor + (race.speed / maxByGear[race.gear - 1]) * (8000 - floor)));
}

export function shift(race: Race, delta: -1 | 1, throttle: boolean): Race {
  if (race.phase !== 'race' || race.cooldown > 0 || race.gear + delta < 1 || race.gear + delta > 5) return race;
  const revs = race.transmission === 'manual' ? rpm(race) : targetRpm(race, throttle);
  const [low, high] = dragCars[race.car].band;
  const clean = revs >= low && revs <= high;
  const gear = race.gear + delta;
  return {
    ...race, gear, lever: .22, shiftDirection: delta, cooldown: delta === 1 ? clean ? .12 : .48 : .27,
    message: delta < 0 ? `${gear}. vitese indin` : clean ? 'Tam zamanında!' : revs < low ? 'Erken vites' : 'Geç vites',
    messageTime: .9,
  };
}

export function answerDrag(race: Race, round: number, choice?: string, skipped = false): Race {
  if (race.phase !== 'question') return race;
  const q = dragQuestion(round, race.speed);
  const speed = Math.round(race.speed);
  const correct = choice !== undefined && q.choices.some((option) => option === choice) && [speed, 80, 140].every((hiz) => {
    const result = runLessonPython(`${choice}\nprint(hiz)`, { hiz, nitro: nitroGain }, 'print');
    return result.status === 'ran' && result.outputs[0]?.value === hiz + nitroGain;
  });
  return {
    ...race, phase: 'race', speed: race.speed + (correct ? nitroGain : 0), nitro: correct ? nitroSeconds : 0,
    message: correct ? `NİTRO  ${q.speed} + ${nitroGain} = ${q.target} km/sa` : choice ? 'Yeni değeri hiz değişkenine yazmak için hiz = hiz + nitro kullan.' : skipped ? 'Soruyu geçtin. Yarış devam ediyor.' : 'Süre doldu. Yarış devam ediyor.',
    messageTime: 1.45,
  };
}

export function advanceDrag(race: Race, seconds: number, throttle: boolean, round: number): Race {
  if (race.phase === 'countdown') {
    const phaseTime = Math.max(0, race.phaseTime - seconds);
    return { ...race, phaseTime, phase: phaseTime ? 'countdown' : 'race' };
  }
  if (race.phase === 'question') {
    const next = { ...race, questionTime: Math.max(0, race.questionTime - seconds) };
    return next.questionTime === 0 ? answerDrag(next, round) : next;
  }
  if (race.phase !== 'race') return race;

  if (race.transmission === 'automatic' && throttle && race.gear < 5 && targetRpm(race, throttle) >= 7150) {
    race = shift(race, 1, throttle);
  }
  const maxSpeed = maxByGear[race.gear - 1];
  const car = dragCars[race.car];
  const acceleration = !throttle ? -9 : race.cooldown > 0 ? -3.4
    : race.speed > maxSpeed ? -2.6
      : accelByGear[race.gear - 1] * (race.gear === 1 ? car.launch : car.pull) * Math.min(1, .66 + race.speed / maxSpeed) * Math.min(1, (maxSpeed - race.speed) / 9);
  const speed = Math.max(0, race.speed + acceleration * seconds);
  const x = race.x + (speed + race.speed) / 7.2 * seconds;
  const opponent = opponents[round];
  const rivalSpeed = Math.min(opponent.top, race.rivalSpeed + opponent.acceleration * seconds);
  const rivalX = race.rivalX + (race.rivalSpeed + rivalSpeed) / 7.2 * seconds;
  const rivalFinish = race.rivalFinish ?? (rivalX >= distance
    ? race.elapsed + seconds * (distance - race.rivalX) / (rivalX - race.rivalX)
    : undefined);
  const next = {
    ...race, speed,
    revs: race.revs + (targetRpm({ ...race, speed }, throttle) - race.revs) * (1 - Math.exp(-seconds / .14)),
    rivalSpeed, x, sceneX: race.sceneX + x - race.x, rivalX: Math.min(distance, rivalX), rivalFinish, elapsed: race.elapsed + seconds,
    lever: Math.max(0, race.lever - seconds),
    cooldown: Math.max(0, race.cooldown - seconds), nitro: Math.max(0, race.nitro - seconds), messageTime: Math.max(0, race.messageTime - seconds),
  };
  if (!race.asked && x >= distance / 2) return { ...next, warning: questionWarningSeconds, asked: true };
  if (race.warning !== undefined) {
    const warning = race.warning - seconds;
    if (warning <= 1e-6) return { ...next, warning: undefined, phase: 'question', questionTime: answerSeconds };
    return { ...next, warning };
  }
  if (x >= distance) {
    const elapsed = race.elapsed + seconds * (distance - race.x) / (x - race.x);
    return { ...next, x: distance, elapsed, phase: 'finish', won: rivalFinish === undefined || elapsed <= rivalFinish };
  }
  return next;
}
