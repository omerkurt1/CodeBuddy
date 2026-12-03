import { runLessonPython } from './lessonPython.ts';

export const ground = 218;
export const sceneHeight = 286;
export const finishX = 2310;
const speed = 162;

export const islands = [[-50, 610], [672, 1106], [1176, 1684], [1758, 2368]] as const;
export const obstacles = [
  { x: 337, w: 33, h: 31, kind: 'rock' },
  { x: 835, w: 32, h: 30, kind: 'barrel' },
  { x: 1011, w: 32, h: 28, kind: 'rock' },
  { x: 1368, w: 39, h: 29, kind: 'rock' },
  { x: 1545, w: 31, h: 33, kind: 'barrel' },
  { x: 1918, w: 34, h: 26, kind: 'rock' },
  { x: 2150, w: 31, h: 35, kind: 'barrel' },
] as const;
const starPositions = [[350, 147], [641, 126], [846, 150], [1145, 126], [1384, 145], [1715, 126], [1929, 148], [2162, 147]] as const;
export const stars = starPositions.map(([x, y], id) => ({ x, y, id }));

export const cloudLesson = {
  topic: 'Metinden sayıya',
  intro: 'Ördek engellerin ve boşlukların üzerinden zıplar. İlk çarpışmada bir hakkın daha olabilir. Bunun için tırnak içindeki değeri sayıya çevirmen gerekecek.',
  examples: ['"1"  # metin', 'int("1")  # 1', 'can = 0\ncan = can + int("1")'],
  captions: [
    'Tırnak içindeki "1", sayı gibi görünen bir metindir.',
    'int() sayı yazan bir metni tam sayıya çevirir.',
    'Artık 1’i can sayısına ekleyebiliriz.',
  ],
};

export type Runner = {
  phase: 'ready' | 'run' | 'question' | 'revive' | 'won' | 'lost';
  x: number; feet: number; vy: number; elapsed: number; poseAge: number;
  grounded: boolean; grace: number; queued: number; spent: boolean; stars: number[];
  wrong?: boolean;
};

export const newDuckRun = (): Runner => ({
  phase: 'ready', x: 58, feet: ground, vy: 0, elapsed: 0, poseAge: 0,
  grounded: true, grace: .095, queued: 0, spent: false, stars: [],
});
export const requestJump = (state: Runner): Runner => state.phase === 'run' ? { ...state, queued: .115 } : state;

function landAt(x: number, margin = 0) {
  return islands.some(([from, to]) => x >= from + margin && x <= to - margin);
}

function frame(state: Runner, dt: number): Runner {
  const jump = state.queued > 0 && (state.grounded || state.grace > 0);
  const x = Math.min(finishX, state.x + speed * dt);
  const wasOnGround = state.grounded && !jump;
  let vy = jump ? -407 : wasOnGround ? 0 : state.vy + 1100 * dt;
  let feet = state.feet + vy * dt;
  const grounded = landAt(x) && !jump && (wasOnGround || (vy >= 0 && state.feet <= ground && feet >= ground));
  if (grounded) { feet = ground; vy = 0; }
  const hit = obstacles.some((item) =>
    x + 12 > item.x + 4 && x - 10 < item.x + item.w - 4 && feet > ground - item.h + 6 && feet - 32 < ground);
  const collected = stars.find((star) => !state.stars.includes(star.id) && Math.hypot(star.x - x, star.y - (feet - 23)) < 22);
  return {
    ...state, x, feet, vy, grounded, elapsed: state.elapsed + dt,
    poseAge: jump || grounded !== state.grounded || (vy >= 0 && state.vy < 0) ? 0 : state.poseAge + dt,
    grace: grounded ? .095 : jump ? 0 : Math.max(0, state.grace - dt),
    queued: jump ? 0 : Math.max(0, state.queued - dt),
    stars: collected ? [...state.stars, collected.id] : state.stars,
    phase: hit || feet > sceneHeight + 12 ? state.spent ? 'lost' : 'question' : x === finishX ? 'won' : 'run',
  };
}

export function advanceDuck(state: Runner, dt: number): Runner {
  if (dt <= 0 || (state.phase !== 'run' && state.phase !== 'revive')) return state;
  if (state.phase === 'revive') {
    const elapsed = state.elapsed + dt;
    return { ...state, elapsed, phase: elapsed >= 1.35 ? 'run' : 'revive' };
  }
  const parts = Math.ceil(dt * 120);
  let next = state;
  for (let i = 0; i < parts && next.phase === 'run'; i++) next = frame(next, dt / parts);
  return next;
}

export function reviveDuck(state: Runner, choice: 'int' | 'str'): Runner {
  if (state.phase !== 'question') return state;
  const program = runLessonPython(`can = can + ${choice}("1")\nprint(can)`, { can: 0 }, 'print');
  if (program.status !== 'ran' || program.outputs[0]?.value !== 1) return { ...state, phase: 'lost', wrong: true };
  let x = Math.max(58, state.x - 108);
  while (x > 58 && (!landAt(x, 18) || obstacles.some((item) => x >= item.x - 46 && x <= item.x + item.w + 22))) x -= 8;
  return { ...newDuckRun(), x: Math.max(58, x), phase: 'revive', spent: true, stars: state.stars };
}
