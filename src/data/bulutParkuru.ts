export const ground = 218;
export const sceneHeight = 286;
export const finishX = 2310;
const speed = 162;

export const islands = [[-50, 610], [672, 1106], [1176, 1684], [1758, 2368]] as const;
type Obstacle = { x: number; w: number; h: number; kind: 'rock' | 'barrel' | 'crate' | 'stomper' };
type Island = readonly [from: number, to: number, top?: number];
const makeStars = (positions: readonly (readonly [number, number])[]) => positions.map(([x, y], id) => ({ x, y, id }));
export const obstacles: readonly Obstacle[] = [
  { x: 337, w: 33, h: 31, kind: 'rock' },
  { x: 835, w: 32, h: 30, kind: 'crate' },
  { x: 986, w: 32, h: 28, kind: 'rock' },
  { x: 1368, w: 39, h: 29, kind: 'rock' },
  { x: 1545, w: 31, h: 33, kind: 'barrel' },
  { x: 1918, w: 34, h: 26, kind: 'rock' },
  { x: 2150, w: 31, h: 35, kind: 'barrel' },
];
export const stars = makeStars([[350,147],[641,138],[846,150],[1145,137],[1384,145],[1715,137],[1929,148],[2162,147]]);
export const routes: readonly {
  name: string; islands: readonly Island[]; obstacles: readonly Obstacle[]; stars: typeof stars; finish: number;
}[] = [
  { name: 'Çimenlik', islands, obstacles, stars, finish: finishX },
  { name: 'Yağmur Ormanı', islands: [[-50,440],[501,795,196],[860,1130],[1193,1492,192],[1558,1860,211]],
    obstacles: [{ x: 303, w: 38, h: 34, kind: 'crate' }, { x: 665, w: 34, h: 25, kind: 'rock' }, { x: 980, w: 34, h: 29, kind: 'barrel' }, { x: 1360, w: 35, h: 29, kind: 'crate' }],
    stars: makeStars([[315,147],[480,139],[681,127],[829,129],[999,150],[1171,133],[1375,127],[1530,90],[1718,185]]), finish: 1807 },
  { name: 'Karlı Geçit', islands: [[-50,420],[507,770],[849,1150,199],[1234,1514],[1596,1930]],
    obstacles: [{ x: 304, w: 36, h: 32, kind: 'rock' }, { x: 641, w: 40, h: 40, kind: 'stomper' }, { x: 1014, w: 38, h: 31, kind: 'crate' }, { x: 1388, w: 41, h: 41, kind: 'stomper' }, { x: 1730, w: 33, h: 28, kind: 'barrel' }],
    stars: makeStars([[317,148],[474,138],[664,194],[819,133],[1030,131],[1196,127],[1402,194],[1559,138],[1745,150]]), finish: 1880 },
];

export function obstacleBottom(item: Obstacle, stage: number, runnerX: number) {
  const top = routes[stage].islands.find(([from, to]) => item.x >= from && item.x <= to)?.[2] ?? ground;
  if (item.kind !== 'stomper') return top;
  const passing = (runnerX - item.x - item.w / 2) / speed;
  return top - 6 - 77 * (.5 + .5 * Math.cos(passing * 4.8));
}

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
  route: number; x: number; feet: number; vy: number; elapsed: number; poseAge: number;
  grounded: boolean; grace: number; queued: number; spent: boolean; stars: number[];
  wrong?: boolean;
};

export const newDuckRun = (route = 0): Runner => ({
  phase: 'ready', route, x: 58, feet: ground, vy: 0, elapsed: 0, poseAge: 0,
  grounded: true, grace: .095, queued: 0, spent: false, stars: [],
});
export const requestJump = (state: Runner): Runner => state.phase === 'run' ? { ...state, queued: .115 } : state;

function islandAt(route: number, x: number, margin = 0) {
  return routes[route].islands.find(([from, to]) => x >= from + margin && x <= to - margin);
}

function frame(state: Runner, dt: number): Runner {
  const layout = routes[state.route];
  const jump = state.queued > 0 && (state.grounded || state.grace > 0);
  const x = Math.min(layout.finish, state.x + speed * dt);
  const surface = islandAt(state.route, x);
  const y = surface?.[2] ?? ground;
  const staysGrounded = !!surface && state.grounded && !jump && state.feet === y;
  let vy = jump ? -425 : staysGrounded ? 0 : state.vy + 1100 * dt;
  let feet = state.feet + vy * dt;
  const grounded = !!surface && !jump && (staysGrounded || (vy >= 0 && state.feet <= y && feet >= y));
  if (grounded) { feet = y; vy = 0; }

  const hit = layout.obstacles.some((item) => {
    const bottom = obstacleBottom(item, state.route, x);
    return x + 14 > item.x + 4 && x - 12 < item.x + item.w - 4 && feet > bottom - item.h + 5 && feet - 36 < bottom - 3;
  });
  const collected = layout.stars.find((star) => {
    if (state.stars.includes(star.id)) return false;
    const dx = Math.max(0, Math.abs(star.x - x) - 14);
    const dy = Math.max(0, feet - 42 - star.y, star.y - (feet - 3));
    return dx * dx + dy * dy <= 100;
  });
  return {
    ...state, x, feet, vy, grounded, elapsed: state.elapsed + dt,
    poseAge: jump || grounded !== state.grounded || (vy >= 0 && state.vy < 0) ? 0 : state.poseAge + dt,
    grace: grounded ? .095 : jump ? 0 : Math.max(0, state.grace - dt),
    queued: jump ? 0 : Math.max(0, state.queued - dt),
    stars: collected ? [...state.stars, collected.id] : state.stars,
    phase: hit || feet > sceneHeight + 12 ? state.spent ? 'lost' : 'question' : x === layout.finish ? 'won' : 'run',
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

export function reviveDuck(state: Runner, choice?: string): Runner {
  if (state.phase !== 'question') return state;
  if (choice?.trim() !== 'int') return { ...state, phase: 'lost', wrong: choice !== undefined };
  let x = Math.max(58, state.x - 108);
  while (x > 58 && (!islandAt(state.route, x, 18) || routes[state.route].obstacles.some((item) => x >= item.x - 46 && x <= item.x + item.w + 22))) x -= 8;
  const safeX = Math.max(58, x);
  return { ...newDuckRun(state.route), x: safeX, feet: islandAt(state.route, safeX)?.[2] ?? ground,
    phase: 'revive', spent: true, stars: state.stars };
}
