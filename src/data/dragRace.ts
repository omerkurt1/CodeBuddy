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

export type Race = {
  phase: 'ready' | 'countdown' | 'race' | 'question' | 'finish';
  elapsed: number; x: number; sceneX: number; rivalX: number; speed: number; rivalSpeed: number;
  transmission: Transmission; revs: number; gear: number; cooldown: number; nitro: number; questionTime: number; warning?: number; asked: boolean;
  message: string; messageTime: number; phaseTime: number; rivalFinish?: number; won?: boolean;
};

export const newRace = (transmission: Transmission = 'manual'): Race => ({
  phase: 'ready', elapsed: 0, x: 0, sceneX: 0, rivalX: 0, speed: 0, rivalSpeed: 0, gear: 1,
  transmission, revs: 1100, cooldown: 0, nitro: 0, questionTime: answerSeconds, asked: false, message: '', messageTime: 0, phaseTime: 0,
});
export const startRace = (race: Race): Race => race.phase === 'ready' ? { ...race, phase: 'countdown', phaseTime: 2.4 } : race;

export const rpm = (race: Race) => Math.round(race.revs);

function targetRpm(race: Race, throttle: boolean) {
  const floor = throttle ? 1800 : 1100;
  return Math.min(8000, Math.round(floor + (race.speed / maxByGear[race.gear - 1]) * (8000 - floor)));
}

export function shift(race: Race, delta: -1 | 1, throttle: boolean): Race {
  if (race.phase !== 'race' || race.cooldown > 0 || race.gear + delta < 1 || race.gear + delta > 5) return race;
  const revs = targetRpm(race, throttle);
  const clean = revs >= 5700 && revs <= 7300;
  const gear = race.gear + delta;
  return {
    ...race, gear, cooldown: delta === 1 ? clean ? .12 : .48 : .27,
    message: delta < 0 ? `${gear}. vitese indin` : clean ? 'Tam zamanında!' : revs < 5700 ? 'Erken vites' : 'Geç vites',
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
  const acceleration = !throttle ? -9 : race.cooldown > 0 ? -3.4
    : race.speed > maxSpeed ? -2.6
      : accelByGear[race.gear - 1] * Math.min(1, .66 + race.speed / maxSpeed) * Math.min(1, (maxSpeed - race.speed) / 9);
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
