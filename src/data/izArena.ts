import { runLessonPython } from './lessonPython.ts';

export const columns = 24;
export const rows = 18;
export const tickMs = 145;
export const trailLife = 42;
export const arenaColors = ['#5CEBFF', '#FFD16B', '#FF79AD', '#C8F574'] as const;
const offsets = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export type Cell = { x: number; y: number };
type Bike = Cell & { id: number; dir: number; alive: boolean };
export type Trail = Cell & { id: number; from: number; to: number; expires: number };
export type Burst = Cell & { id: number; tick: number };
export type Arena = {
  phase: 'ready' | 'countdown' | 'run' | 'question' | 'won' | 'lost';
  bikes: Bike[]; trails: Trail[]; bursts: Burst[]; tick: number;
  turn: -1 | 0 | 1; life: boolean; count: number; wrongAnswer?: boolean;
};

export const arenaLesson = {
  topic: 'İki koşul birden doğruysa',
  intro: 'Motorun parçalanırsa bir kez geri dönebilirsin. Bunun için başladığın hücre boş olmalı ve önünde açık bir yol bulunmalı.',
  examples: ['True and True  # True', 'True and False  # False', 'True or False  # True'],
  captions: [
    'and, iki koşul da doğruysa True verir.',
    'Yollardan biri kapalıysa motoru çalıştırmayız.',
    'or için tek bir doğru koşul yeter. Geri dönüşte iki kontrol de gerekli.',
  ],
};

export function newArena(): Arena {
  return {
    phase: 'ready', tick: 0, turn: 0, life: true, count: 3, trails: [], bursts: [],
    bikes: [
      { id: 0, x: 3, y: 12, dir: 1, alive: true },
      { id: 1, x: 20, y: 4, dir: 3, alive: true },
      { id: 2, x: 6, y: 3, dir: 2, alive: true },
      { id: 3, x: 19, y: 15, dir: 0, alive: true },
    ],
  };
}

export function queueTurn(state: Arena, turn: -1 | 1): Arena {
  return state.phase === 'run' && state.turn === 0 ? { ...state, turn } : state;
}

function nextCell(cell: Cell, dir: number): Cell {
  return { x: cell.x + offsets[dir][0], y: cell.y + offsets[dir][1] };
}

function inside({ x, y }: Cell) {
  return x >= 0 && x < columns && y >= 0 && y < rows;
}

const key = ({ x, y }: Cell) => x + y * columns;
const heading = (dir: number, turn: number) => (dir + turn + 4) % 4;
const taxi = (a: Cell, b: Cell) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const edge = ({ x, y }: Cell) => Math.min(x, y, columns - x - 1, rows - y - 1);

function openArea(cell: Cell, occupied: Set<number>) {
  const seen = new Set([key(cell)]);
  const queue = [cell];
  for (let i = 0; i < queue.length && seen.size < 36; i++) {
    for (let dir = 0; dir < 4; dir++) {
      const next = nextCell(queue[i], dir);
      const id = key(next);
      if (!inside(next) || occupied.has(id) || seen.has(id)) continue;
      queue.push(next);
      seen.add(id);
    }
  }
  return seen.size;
}

function runLength(cell: Cell, dir: number, occupied: Set<number>) {
  let distance = 0;
  let probe = nextCell(cell, dir);
  while (distance < 7 && inside(probe) && !occupied.has(key(probe))) {
    distance++;
    probe = nextCell(probe, dir);
  }
  return distance;
}

function botTurn(state: Arena, bike: Bike, occupied: Set<number>) {
  const player = state.bikes[0];
  let target: Cell = player;
  for (let n = 0; n < 3; n++) target = nextCell(target, player.dir);
  let chosen = bike.dir;
  let best = -Infinity;
  for (const choice of [0, -1, 1]) {
    const dir = heading(bike.dir, choice);
    const next = nextCell(bike, dir);
    if (!inside(next) || occupied.has(key(next))) continue;
    const area = openArea(next, occupied);
    const clearance = runLength(next, dir, occupied);
    const style = bike.id === 1 ? clearance * 2.25
      : bike.id === 2 && player.alive ? -taxi(next, target) * 2
        : -edge(next) * 2.5 + clearance * 1.3;
    const jitter = ((state.tick * (13 + dir * 8) + bike.id * 57) % 17) / 10;
    const score = area * .6 + clearance * .45 + style + (choice === 0 ? 1.1 : 0) + jitter;
    if (score > best) { best = score; chosen = dir; }
  }
  return chosen;
}

export function stepArena(state: Arena): Arena {
  if (state.phase === 'countdown') {
    if (state.count > 1) return { ...state, count: state.count - 1 };
    return { ...state, count: 0, phase: state.bikes.slice(1).some(({ alive }) => alive) ? 'run' : 'won' };
  }
  if (state.phase !== 'run') return state;
  const tick = state.tick + 1;
  const trails = state.trails.filter((trail) => trail.expires > tick);
  const active = state.bikes.filter(({ alive }) => alive);
  const occupied = new Set([...trails, ...active].map(key));
  const plans = active.map((bike) => {
    const dir = bike.id === 0 ? heading(bike.dir, state.turn) : botTurn(state, bike, occupied);
    trails.push({ x: bike.x, y: bike.y, id: bike.id, from: heading(bike.dir, 2), to: dir, expires: tick + trailLife });
    return { ...bike, ...nextCell(bike, dir), dir };
  });

  const bursts = state.bursts.filter((burst) => tick - burst.tick < 4);
  const bikes = state.bikes.map((bike) => {
    const plan = plans.find((move) => move.id === bike.id);
    if (!plan) return bike;
    const crash = !inside(plan) || occupied.has(key(plan))
      || plans.some((other) => other.id !== plan.id && other.x === plan.x && other.y === plan.y);
    if (!crash) return plan;
    bursts.push({ ...(inside(plan) ? { x: plan.x, y: plan.y } : { x: bike.x, y: bike.y }), id: bike.id, tick });
    return { ...bike, alive: false };
  });
  const phase = !bikes[0].alive ? state.life ? 'question' : 'lost'
    : bikes.slice(1).every(({ alive }) => !alive) ? 'won' : 'run';
  return { ...state, bikes, trails, bursts, tick, phase, turn: 0 };
}

function respawn(state: Arena) {
  const bots = state.bikes.slice(1).filter(({ alive }) => alive);
  const occupied = new Set([...state.trails, ...bots].map(key));
  let safest: Bike | undefined;
  let best = -Infinity;
  for (let y = 1; y < rows - 1; y++) for (let x = 1; x < columns - 1; x++) {
    const cell = { x, y };
    if (occupied.has(key(cell))) continue;
    const distance = bots.length ? Math.min(...bots.map((bot) => taxi(cell, bot))) : 12;
    for (let dir = 0; dir < 4; dir++) {
      const length = runLength(cell, dir, occupied);
      if (length < 2) continue;
      const score = length * 3 + distance * 2 + edge(cell);
      if (score > best) { best = score; safest = { ...cell, dir, id: 0, alive: true }; }
    }
  }
  return safest;
}

export function arenaAnswer(state: Arena, choice: 'and' | 'or'): Arena {
  if (state.phase !== 'question') return state;
  const valid = [0, 1].every((hucre_bos) => [0, 1].every((onunde_yol_var) => {
    let started = false;
    const result = runLessonPython(`if hucre_bos ${choice} onunde_yol_var:\n    motoru_baslat()`,
      { hucre_bos, onunde_yol_var }, 'print', undefined, { motoru_baslat: () => { started = true; return null; } });
    return result.status === 'ran' && started === Boolean(hucre_bos && onunde_yol_var);
  }));
  const bike = valid ? respawn(state) : undefined;
  return bike
    ? { ...state, phase: 'countdown', count: 2, life: false, bikes: [bike, ...state.bikes.slice(1)], bursts: [] }
    : { ...state, phase: 'lost', life: false, wrongAnswer: !valid };
}
