import { runLessonPython } from './lessonPython.ts';

export const arenaWidth = 640;
export const waveCount = 3;
export const chapters = [
  { name: 'Gece Çatıları', bots: [3, 4, 4] },
  { name: 'Rüzgâr Avlusu', bots: [3, 4, 5] },
  { name: 'Günbatımı Harabeleri', bots: [4, 4, 6] },
] as const;
export const dashCapacity = 3;
export const maxHealth = 4;
export const fighterClips = {
  idle: [0, 8], run: [8, 8], punch: [16, 6], kick: [22, 6],
  dash: [28, 6], hit: [34, 4], fall: [38, 10],
  punchAlt: [48, 6], kickAlt: [54, 7], hook: [61, 6], slash: [0, 6],
} as const;
export type Move = 'punch' | 'kick' | 'dash' | 'slash';
export type FightReward = 'health' | 'power' | 'sword';
type Direction = -1 | 0 | 1;
type Strike = { kind: Move; at: number; hit: boolean; variation: number };
export const botProfiles = {
  brawler: { range: 39, windup: .47, recovery: .70, speed: 117, strikes: 2 },
  guard: { range: 41, windup: .67, recovery: .92, speed: 95, strikes: 1 },
  swordsman: { range: 64, windup: .80, recovery: .96, speed: 108, strikes: 2 },
} as const;
type BotKind = keyof typeof botProfiles;
type Bot = { id: number; kind: BotKind; combo: number; x: number; side: -1 | 1; health: number; windup: number; wait: number; hurt: number; fallen: number; recoil: { at: number; from: number; to: number; lift: number } | null };
type Burst = { x: number; at: number; gold: boolean; blocked?: boolean };
export type FightAnswer = { chapter: number; wave: number; choice: string; correct: boolean; elapsedMs: number };
export type Fight = {
  phase: 'ready' | 'round' | 'fight' | 'question' | 'reward' | 'chapter' | 'won' | 'lost';
  seed: number; clock: number; chapter: number; wave: number; time: number; x: number; facing: -1 | 1; moving: boolean;
  health: number; hurt: number; aura: boolean; sword: number; swordBroken: number;
  stamina: number; dashLocked: boolean; dashReadyAt: number; punches: number; kicks: number; move: Strike | null;
  answers: FightAnswer[];
  bots: Bot[]; spawned: number; defeated: number; burst: Burst | null; freeze: number;
};
const moves = {
  punch: { duration: .31, impact: .12, reach: 46, damage: 1, push: 22 },
  kick: { duration: .53, impact: .19, reach: 72, damage: 2, push: 34 },
  slash: { duration: .54, impact: .17, reach: 109, damage: 4, push: 44 },
  dash: { duration: .29, impact: 0, reach: 0, damage: 0, push: 0 },
};
const edge = 36;
const entryDistance = 216;
const outside = (x: number) => x < edge || x > arenaWidth - edge;
const clamp = (x: number) => Math.max(edge, Math.min(arenaWidth - edge, x));
export const canDash = (fight: Fight) => !fight.dashLocked && fight.stamina >= 1;
export const specialReward = (fight: Fight) => fight.chapter > 0 && fight.wave === 1 ? 'sword' : 'power';
const stageBots = (chapter: number) => chapters[chapter].bots.reduce<number>((sum, count) => sum + count, 0);

export const fightLesson = {
  topic: 'Bir sayı sınırı geçti mi?',
  intro: 'Dalga bitince kısa bir Python sorusu gelir. Doğru cevaplarsan sonraki dalga için can ya da özel bir güç seçebilirsin.',
  examples: ['2 >= 3  # False', '3 >= 3  # True', '4 > 4   # False'],
  captions: [
    '>= işareti “büyük veya eşit” demek. 2, sınırımız olan 3’e yetişmedi.',
    '3 tam sınırda. Eşitliği de kabul ettiğimiz için sonuç doğru.',
    '> işareti eşitliği kabul etmez. 4’ten büyük bir değer gerekir.',
  ],
};
const questions = [
  { text: 'Kombo 3’e ulaşınca aura hazır. 3 de sayılır.', value: 'kombo', threshold: 3, expected: [false, true, true],
    choices: ['>', '>=', '=='], answer: '>=', hint: '2’de kapalı, 3 ve 4’te açık. Eşitliği kapsayan işareti ara.', feedback: '>= eşitliği de kapsar. Kombo 3 olduğunda aura hazırdır.' },
  { text: 'Güç 5’i geçince ışık yanar. Tam 5 yetmez.', value: 'guc', threshold: 5, expected: [false, false, true],
    choices: ['>=', '==', '>'], answer: '>', hint: '4 ve 5’te kapalı, 6’da açık. Sınırın aşılması gerekiyor.', feedback: '> yalnızca daha büyük değerleri kabul eder. Işık 6’da yanar.' },
  { text: 'Kılıç hakkı bitmediyse elinde en az 1 hak vardır.', value: 'hak', threshold: 0, expected: [false, false, true],
    choices: ['>', '>=', '=='], answer: '>', hint: '0 hak kalınca kılıcı kullanamazsın. 1 hak kalınca kullanabilirsin.', feedback: '> 0, en az bir kullanım hakkı kaldığını gösterir.' },
  { text: 'Kondisyon yalnızca tam 3’e ulaştığında dolu sayılır.', value: 'kondisyon', threshold: 3, expected: [false, true, false],
    choices: ['>=', '==', '<'], answer: '==', hint: '2 ve 4 için sonuç False, 3 için True olmalı.', feedback: '== iki değerin eşit olup olmadığını kontrol eder.' },
  { text: 'Bir botun canı 2 veya daha azsa tekme yeter.', value: 'can', threshold: 2, expected: [true, true, false],
    choices: ['<', '<=', '=='], answer: '<=', hint: '1 ve 2 kabul edilir, 3 edilmez. Sınırı da içine alan işareti seç.', feedback: '<= küçük veya eşit demek. 2 can da koşula uyar.' },
  { text: 'Mesafe 5’in altındaysa hedef yakındır. Tam 5 sayılmaz.', value: 'mesafe', threshold: 5, expected: [true, false, false],
    choices: ['<=', '<', '=='], answer: '<', hint: '4 yakın, 5 ve 6 uzak. Eşitlik bu koşulda yok.', feedback: '< yalnızca daha küçük mesafeler için True verir.' },
] as const;
export const fightQuestion = (chapter: number, wave: number) => questions[chapter * 2 + wave - 1];

export function newFight(seed = 0): Fight {
  return { phase: 'ready', seed, clock: 0, chapter: 0, wave: 1, time: 0, x: arenaWidth / 2, facing: 1, moving: false,
    health: maxHealth, hurt: 0, aura: false, sword: 0, swordBroken: 0,
    stamina: dashCapacity, dashLocked: false, dashReadyAt: 0, punches: 0, kicks: 0, move: null, answers: [], bots: [], spawned: 0, defeated: 0, burst: null, freeze: 0 };
}

export function startWave(state: Fight): Fight {
  return { ...state, phase: 'round', time: 0, x: arenaWidth / 2, moving: false, hurt: 0, move: null,
    bots: [], spawned: 0, burst: null, freeze: 0 };
}

export function enterChapter(state: Fight) {
  const chapter = state.chapter + Number(state.phase === 'chapter');
  const defeated = chapters.slice(0, chapter).reduce((sum, _, index) => sum + stageBots(index), 0);
  return startWave({ ...newFight(state.seed), chapter, defeated,
    answers: state.answers.filter((answer) => answer.chapter < chapter) });
}

export function answerFight(state: Fight, value: string, elapsedMs: number): Fight {
  if (state.phase !== 'question') return state;
  const question = fightQuestion(state.chapter, state.wave);
  if (!question.choices.some((choice) => choice === value)) return state;
  const correct = question.expected.every((expected, i) => {
    const result = runLessonPython(`print(${question.value} ${value} ${question.threshold})`,
      { [question.value]: question.threshold + i - 1 }, 'print');
    return result.status === 'ran' && result.outputs[0]?.value === expected;
  });
  const answer = { chapter: state.chapter, wave: state.wave, choice: value, correct,
    elapsedMs: Number.isFinite(elapsedMs) ? Math.max(0, elapsedMs) : 0 };
  const answered = { ...state, answers: [...state.answers, answer] };
  return correct ? { ...answered, phase: 'reward' }
    : startWave({ ...answered, wave: answered.wave + 1, aura: false });
}

export function nextFightWave(state: Fight, reward: FightReward): Fight {
  if (state.phase !== 'reward' || reward !== 'health' && reward !== specialReward(state)) return state;
  return startWave({ ...state, wave: state.wave + 1,
    health: Math.min(maxHealth, state.health + Number(reward === 'health')), aura: reward === 'power',
    sword: reward === 'sword' ? 3 : state.sword });
}

export function advanceFight(state: Fight, dt: number, direction: Direction, input?: Move): Fight {
  if (state.phase === 'round') {
    const time = state.time + dt;
    return { ...state, clock: state.clock + dt, time: time >= .85 ? 0 : time, phase: time >= .85 ? 'fight' : 'round' };
  }
  if (state.phase !== 'fight') return state;
  if (state.freeze > 0) return { ...state, freeze: Math.max(0, state.freeze - dt) };

  const game = { ...state, time: state.time + dt, clock: state.clock + dt, hurt: Math.max(0, state.hurt - dt) };
  game.bots = state.bots.filter((bot) => bot.health > 0 || game.clock - bot.fallen < .56).map((bot) => ({ ...bot }));
  if (game.clock >= game.dashReadyAt) {
    game.stamina = Math.min(dashCapacity, game.stamina + dt * .9);
    if (game.stamina === dashCapacity) game.dashLocked = false;
  }
  const living = game.bots.filter((bot) => bot.health > 0);
  const count = chapters[game.chapter].bots[game.wave - 1];
  if (game.spawned < count && living.length < (game.wave === 1 ? 1 : 3)) {
    const lastSpawn = game.wave === 1 ? .15 : .68 + game.spawned * (game.wave === 2 ? 1.45 : 1.03);
    if (game.time >= lastSpawn) {
      const side = (game.spawned + game.seed + game.wave) % 2 === 0 ? -1 : 1;
      const kind = game.chapter === 0 || game.wave > 1 && game.spawned % 3 === 2 ? 'brawler'
        : game.chapter === 1 || game.wave > 1 && game.spawned % 3 === 1 ? 'guard' : 'swordsman';
      game.bots.push({ id: game.spawned, kind, combo: 0, side, x: side === 1 ? -entryDistance : arenaWidth + entryDistance, health: game.wave >= 2 && game.spawned % 3 === 1 ? 3 : 2,
        windup: 0, wait: 0, hurt: 0, fallen: 0, recoil: null });
      game.spawned++;
    }
  }
  if (game.spawned === count && !game.bots.length) {
    const phase = game.wave < waveCount ? 'question' : game.chapter + 1 < chapters.length ? 'chapter' : 'won';
    return { ...game, moving: false, move: null, phase };
  }

  const nearest = living.reduce<Bot | undefined>((best, bot) => !best || Math.abs(bot.x - game.x) < Math.abs(best.x - game.x) ? bot : best, undefined);
  if (game.move && game.clock - game.move.at >= moves[game.move.kind].duration) game.move = null;
  const action = game.sword > 0 && (input === 'punch' || input === 'kick') ? 'slash' : input;
  const permitted = action === 'dash' ? canDash(game) : action !== 'slash' || game.sword > 0;
  if (action && permitted && (!game.move || action === 'dash' && game.move.kind !== 'dash' && game.move.kind !== 'slash')) {
    game.facing = direction || (action !== 'dash' && nearest ? (nearest.x < game.x ? -1 : 1) : game.facing);
    let variation = 0;
    if (action === 'punch') variation = game.punches++ % 3;
    if (action === 'kick') variation = game.kicks++ % 2;
    if (action === 'slash') {
      variation = 3 - game.sword;
      game.sword--;
      if (!game.sword) game.swordBroken = game.clock + moves.slash.duration;
    }
    if (action === 'dash') {
      game.stamina = Math.max(0, game.stamina - 1);
      game.dashLocked = game.stamina === 0;
      game.dashReadyAt = game.clock + .95;
    }
    game.move = { kind: action, at: game.clock, hit: false, variation };
  } else if (!game.move && direction) {
    game.facing = direction;
  }
  game.moving = !game.move && direction !== 0;
  const dash = game.move?.kind === 'dash';
  if (dash) game.x = clamp(game.x + game.facing * 465 * dt);
  else if (game.moving) game.x = clamp(game.x + direction * 205 * dt);

  const strike = game.move;
  if (strike && !dash && !strike.hit && game.clock - strike.at >= moves[strike.kind].impact) {
    game.move = { ...strike, hit: true };
    const { reach, damage, push } = moves[strike.kind];
    const target = living.filter((bot) => !outside(bot.x) && (bot.x - game.x) * game.facing >= -5 && Math.abs(bot.x - game.x) <= reach)
      .sort((a, b) => Math.abs(a.x - game.x) - Math.abs(b.x - game.x))[0];
    if (target) {
      const gold = game.aura;
      const blocked = target.kind === 'guard' && !gold && strike.kind === 'punch' && !target.hurt && !target.wait;
      if (blocked) {
        game.burst = { x: target.x, at: game.clock, gold: false, blocked: true };
        game.freeze = .04;
      } else {
        target.health = gold ? 0 : Math.max(0, target.health - damage);
        const sideKick = strike.kind === 'kick' && strike.variation === 1;
        const lift = sideKick ? .12 : strike.kind === 'kick' || strike.kind === 'slash' ? .21 : 0;
        target.hurt = lift ? .39 : .29;
        target.wait = lift ? .55 : .45;
        target.windup = 0;
        target.combo = 0;
        target.recoil = { at: game.clock, from: target.x,
          to: clamp(target.x + game.facing * (sideKick ? 77 : push)), lift };
        if (target.health === 0) { target.fallen = game.clock; game.defeated++; }
        game.aura = false;
        game.burst = { x: target.x, at: game.clock, gold: gold || strike.kind === 'slash' };
        game.freeze = gold ? .10 : .055;
      }
    }
  }
  for (const bot of game.bots) {
    if (bot.recoil) {
      const { at, from, to } = bot.recoil;
      const travel = Math.min(1, (game.clock - at) / .28);
      bot.x = from + (to - from) * (1 - (1 - travel) ** 3);
    }
    if (bot.health <= 0) continue;
    if (outside(bot.x)) {
      const entry = bot.side === 1 ? edge : arenaWidth - edge;
      const step = 245 * dt;
      bot.x = bot.side === 1 ? Math.min(entry, bot.x + step) : Math.max(entry, bot.x - step);
      continue;
    }
    bot.hurt = Math.max(0, bot.hurt - dt);
    bot.wait = Math.max(0, bot.wait - dt);
    const gap = game.x - bot.x;
    if (bot.hurt) continue;
    bot.recoil = null;
    const profile = botProfiles[bot.kind ?? 'brawler'];
    if (bot.windup > 0) {
      bot.windup = Math.max(0, bot.windup - dt);
      if (!bot.windup) {
        if (!dash && !game.hurt && Math.abs(gap) <= profile.range && gap * bot.side >= -4) {
          game.health--;
          game.hurt = 1;
          game.x = clamp(game.x + bot.side * 24);
          game.burst = { x: game.x, at: game.clock, gold: false };
        }
        const remaining = Math.max(0, bot.combo - 1);
        bot.combo = remaining;
        if (remaining && Math.abs(gap) <= profile.range + 12) bot.windup = .33;
        else bot.wait = profile.recovery;
      }
    } else {
      bot.side = gap < 0 ? -1 : 1;
      if (Math.abs(gap) > profile.range - 5) {
        const ahead = game.bots.some((other) => other !== bot && other.health > 0 &&
          (other.x - bot.x) * bot.side > 0 && (other.x - bot.x) * bot.side < 24 && Math.abs(other.x - game.x) < Math.abs(gap));
        if (!ahead) bot.x = clamp(bot.x + bot.side * (profile.speed + game.wave * 15) * dt);
      } else if (!bot.wait) {
        bot.windup = profile.windup;
        bot.combo = profile.strikes;
      }
    }
  }
  if (game.health <= 0) return { ...game, phase: 'lost', moving: false };
  return game;
}
