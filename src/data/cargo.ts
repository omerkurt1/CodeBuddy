import type { SkillLevel } from './questionBank.ts';

export const WORLD_W = 176;
export const WORLD_H = 128;
export const ROAD_W = 14;
export const ROUND_SECONDS = 75;
export const THROW_RANGE = 36;
export const MAILBOX_HIT_R = 4.6;
export const DRIFT_CHARGE_TIME = 0.55;
export const BOOST_DURATION = 1.2;
export const BIKE_RADIUS = 1.25;

export const cargoLesson = {
  topic: 'Döngüler ve koşullar',
  intro: 'Mahalledeki posta kutularına bisikletle gazete dağıt. Python bir döngüyle kutuları tek tek gezer ve yalnızca boş kutulara atar.',
  examples: [
    'for kutu in kutular:\n    gazete_at(kutu)',
    'if kutu == "bos":\n    gazete_at(kutu)',
    'if drift_sarji >= 80:\n    turbo_ac()',
  ],
  captions: [
    'for döngüsü mahalledeki her posta kutusunu sırayla kontrol eder.',
    'if koşulu yalnızca henüz gazete almamış ("bos") kutulara atış yapar.',
    'Uzun drift atıp bırakınca turbo koşulu devreye girer ve bisiklet fırlar.',
  ],
} as const;

export const cargoQuestion = {
  prompt: 'Yalnızca boş posta kutularına gazete atmak için koşul anahtar kelimesini yaz.',
  code: 'for kutu in kutular:\n    ___ kutu == "bos":\n        gazete_at(kutu)',
  answer: 'if',
  hints: [
    'Python’da bir şartı kontrol etmek için "eğer" anlamına gelen kelime kullanılır.',
    'Küçük harflerle iki harfli bir anahtar kelime: if',
  ],
  feedback: 'if koşulu doğru olduğunda altındaki girintili gazete_at(kutu) satırı çalışır.',
} as const;

export type RouteInput = {
  throttle: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  drift: boolean;
};

export type Mailbox = {
  id: string;
  name: string;
  x: number;
  z: number;
  facing: number;
  delivered: boolean;
  flagLift: number;
};

export type Building = {
  id: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  wall: string;
  roof: string;
};

export type TreeProp = {
  x: number;
  z: number;
  scale: number;
};

export type RoadSegment = {
  x: number;
  z: number;
  w: number;
  d: number;
};

export type TrafficCar = {
  id: number;
  x: number;
  z: number;
  angle: number;
  speed: number;
  color: string;
  loopIndex: number;
  waypoint: number;
};

export type FlyingPaper = {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  targetId?: string;
  isDriftThrow: boolean;
};

export type SkidMark = {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  alpha: number;
  gold: boolean;
};

export type Particle = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
};

export type ScorePopup = {
  id: number;
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  life: number;
};

export type SfxEvent = 'throw' | 'deliver' | 'driftDeliver' | 'boost' | 'crash' | 'win';

export type BikeState = {
  x: number;
  z: number;
  vx: number;
  vz: number;
  angle: number;
  steer: number;
  speed: number;
  slipAngle: number;
  drifting: boolean;
  driftCharge: number;
  boostTimer: number;
  throwAnim: number;
  throwCooldown: number;
  wheelSpin: number;
  invulnTimer: number;
};

export type RouteState = {
  phase: 'ready' | 'run' | 'question' | 'won' | 'lost';
  bike: BikeState;
  mailboxes: Mailbox[];
  papers: FlyingPaper[];
  cars: TrafficCar[];
  skids: SkidMark[];
  particles: Particle[];
  popups: ScorePopup[];
  sfxQueue: SfxEvent[];
  timeLeft: number;
  hearts: number;
  life: boolean;
  score: number;
  delivered: number;
  driftCount: number;
  driftDeliveries: number;
  shake: number;
  elapsed: number;
  nextEntityId: number;
  wrongAnswer?: boolean;
};

export const roads: readonly RoadSegment[] = [
  // Three horizontal avenues (z = 24, 64, 104)
  { x: 88, z: 24, w: 142, d: ROAD_W },
  { x: 88, z: 64, w: 142, d: ROAD_W },
  { x: 88, z: 104, w: 142, d: ROAD_W },
  // Three vertical streets (x = 24, 88, 152)
  { x: 24, z: 64, w: ROAD_W, d: 94 },
  { x: 88, z: 64, w: ROAD_W, d: 94 },
  { x: 152, z: 64, w: ROAD_W, d: 94 },
];

export const buildings: readonly Building[] = [
  // Top perimeter houses (z < 15)
  { id: 'n1', x: 46, z: 8.5, w: 15, d: 9, h: 7.2, wall: '#F6E7D7', roof: '#C7513D' },
  { id: 'n2', x: 70, z: 8.5, w: 13, d: 9, h: 6.4, wall: '#E3EEF5', roof: '#466982' },
  { id: 'n3', x: 112, z: 8.5, w: 16, d: 9, h: 7.8, wall: '#F4ECE1', roof: '#5C7B5C' },
  { id: 'n4', x: 136, z: 8.5, w: 14, d: 9, h: 6.8, wall: '#F7E1D7', roof: '#B84B3E' },
  // NW inner block (x: 35..77, z: 35..53)
  { id: 'nw1', x: 47, z: 43, w: 15, d: 10, h: 7.5, wall: '#FFF4E2', roof: '#D2603C' },
  { id: 'nw2', x: 69, z: 43, w: 13, d: 10, h: 6.6, wall: '#E7F2EB', roof: '#3E6B5C' },
  // NE inner block (x: 99..141, z: 35..53)
  { id: 'ne1', x: 111, z: 43, w: 15, d: 10, h: 7.4, wall: '#F8E9D8', roof: '#C15543' },
  { id: 'ne2', x: 134, z: 43, w: 12, d: 10, h: 8.4, wall: '#E9ECF5', roof: '#4C5A7D' },
  // SW inner block (x: 35..77, z: 75..93)
  { id: 'sw1', x: 47, z: 84, w: 15, d: 10, h: 6.8, wall: '#F5E7DD', roof: '#A64D3E' },
  { id: 'sw2', x: 69, z: 84, w: 13, d: 10, h: 7.6, wall: '#F0EFE7', roof: '#537059' },
  // SE inner block (x: 99..141, z: 75..93)
  { id: 'se1', x: 111, z: 84, w: 15, d: 10, h: 8.0, wall: '#FAEAD9', roof: '#C8563A' },
  { id: 'se2', x: 134, z: 84, w: 12, d: 10, h: 7.0, wall: '#E4F0EE', roof: '#36686C' },
  // Outer left & right houses
  { id: 'w1', x: 8.5, z: 44, w: 9, d: 14, h: 6.8, wall: '#F7ECE0', roof: '#B8543F' },
  { id: 'w2', x: 8.5, z: 84, w: 9, d: 14, h: 7.2, wall: '#E9F2E8', roof: '#496E52' },
  { id: 'e1', x: 167.5, z: 44, w: 9, d: 14, h: 7.4, wall: '#F5E4D6', roof: '#C54E3E' },
  { id: 'e2', x: 167.5, z: 84, w: 9, d: 14, h: 6.6, wall: '#EBEBF4', roof: '#545F80' },
];

export const trees: readonly TreeProp[] = [
  { x: 35, z: 40, scale: 1.0 },
  { x: 58, z: 40, scale: 1.15 },
  { x: 78, z: 50, scale: 0.9 },
  { x: 100, z: 40, scale: 1.05 },
  { x: 123, z: 48, scale: 1.15 },
  { x: 35, z: 86, scale: 1.1 },
  { x: 59, z: 79, scale: 0.95 },
  { x: 100, z: 88, scale: 1.1 },
  { x: 123, z: 80, scale: 0.95 },
  { x: 58, z: 9, scale: 1.0 },
  { x: 125, z: 9, scale: 1.1 },
  { x: 46, z: 118, scale: 1.15 },
  { x: 74, z: 118, scale: 1.0 },
  { x: 104, z: 118, scale: 1.2 },
  { x: 132, z: 118, scale: 1.0 },
  { x: 9, z: 24, scale: 1.05 },
  { x: 9, z: 64, scale: 1.1 },
  { x: 167, z: 24, scale: 1.05 },
  { x: 167, z: 64, scale: 1.1 },
];

const mailboxSpecs: readonly Omit<Mailbox, 'delivered' | 'flagLift'>[] = [
  { id: 'hus', name: 'Huş Evi', x: 50, z: 55, facing: Math.PI * 0.5 },
  { id: 'akcaagac', name: 'Akçaağaç Evi', x: 114, z: 55, facing: Math.PI * 0.5 },
  { id: 'zeytin', name: 'Zeytin Evi', x: 143, z: 40, facing: 0 },
  { id: 'cinar', name: 'Çınar Evi', x: 115, z: 15, facing: Math.PI * 0.5 },
  { id: 'ihlamur', name: 'Ihlamur Evi', x: 50, z: 15, facing: Math.PI * 0.5 },
  { id: 'defne', name: 'Defne Evi', x: 50, z: 95, facing: Math.PI * 0.5 },
  { id: 'firin', name: 'Fırın Köşesi', x: 116, z: 95, facing: Math.PI * 0.5 },
];

const carLoops = [
  [
    { x: 24, z: 24 },
    { x: 152, z: 24 },
    { x: 152, z: 104 },
    { x: 24, z: 104 },
  ],
  [
    { x: 88, z: 104 },
    { x: 152, z: 104 },
    { x: 152, z: 24 },
    { x: 88, z: 24 },
  ],
] as const;

export function newPaperRoute(): RouteState {
  return {
    phase: 'ready',
    bike: {
      x: 34,
      z: 64,
      vx: 0,
      vz: 0,
      angle: 0,
      steer: 0,
      speed: 0,
      slipAngle: 0,
      drifting: false,
      driftCharge: 0,
      boostTimer: 0,
      throwAnim: 0,
      throwCooldown: 0,
      wheelSpin: 0,
      invulnTimer: 0,
    },
    mailboxes: mailboxSpecs.map((m) => ({ ...m, delivered: false, flagLift: 0 })),
    papers: [],
    cars: [
      { id: 0, x: 148, z: 24, angle: Math.PI * 0.5, speed: 10.5, color: '#E25343', loopIndex: 0, waypoint: 2 },
      { id: 1, x: 88, z: 98, angle: 0, speed: 9.0, color: '#3B7EA1', loopIndex: 1, waypoint: 1 },
    ],
    skids: [],
    particles: [],
    popups: [],
    sfxQueue: [],
    timeLeft: ROUND_SECONDS,
    hearts: 2,
    life: true,
    score: 0,
    delivered: 0,
    driftCount: 0,
    driftDeliveries: 0,
    shake: 0,
    elapsed: 0,
    nextEntityId: 1,
  };
}

export function startPaperRoute(state: RouteState): RouteState {
  if (state.phase !== 'ready') return state;
  return { ...state, phase: 'run' };
}

export function findLockTarget(state: RouteState): Mailbox | undefined {
  let best: Mailbox | undefined;
  let bestDist = THROW_RANGE;
  for (const box of state.mailboxes) {
    if (box.delivered) continue;
    const dist = Math.hypot(box.x - state.bike.x, box.z - state.bike.z);
    if (dist <= bestDist) {
      bestDist = dist;
      best = box;
    }
  }
  return best;
}

export function throwPaper(state: RouteState, targetWorld?: { x: number; z: number }): RouteState {
  if (state.phase !== 'run' || state.bike.throwCooldown > 0) return state;

  let lock: Mailbox | undefined;
  if (targetWorld) {
    let bestD = 16;
    for (const box of state.mailboxes) {
      if (box.delivered) continue;
      const d = Math.hypot(box.x - targetWorld.x, box.z - targetWorld.z);
      if (d <= bestD && Math.hypot(box.x - state.bike.x, box.z - state.bike.z) <= THROW_RANGE * 1.15) {
        bestD = d;
        lock = box;
      }
    }
  }
  if (!lock) lock = findLockTarget(state);

  let aimX: number;
  let aimZ: number;
  if (lock) {
    aimX = lock.x;
    aimZ = lock.z;
  } else if (targetWorld) {
    const dx = targetWorld.x - state.bike.x;
    const dz = targetWorld.z - state.bike.z;
    const d = Math.hypot(dx, dz) || 1;
    const clamped = Math.min(d, 22);
    aimX = state.bike.x + (dx / d) * clamped;
    aimZ = state.bike.z + (dz / d) * clamped;
  } else {
    // Throw to the right/curb side of the rider if no target locked
    const sideAngle = state.bike.angle + Math.PI * 0.45;
    aimX = state.bike.x + Math.cos(sideAngle) * 16;
    aimZ = state.bike.z + Math.sin(sideAngle) * 16;
  }

  const dist = Math.hypot(aimX - state.bike.x, aimZ - state.bike.z);
  const flightTime = clamp(dist / 36, 0.24, 0.62);
  const startY = 1.55;
  const endY = 1.05;
  const gravity = 56;
  const vy = (endY - startY + 0.5 * gravity * flightTime * flightTime) / flightTime;
  const vx = (aimX - state.bike.x) / flightTime;
  const vz = (aimZ - state.bike.z) / flightTime;

  const isDriftThrow = state.bike.drifting || Math.abs(state.bike.slipAngle) > 0.14;
  const paper: FlyingPaper = {
    id: state.nextEntityId,
    x: state.bike.x,
    y: startY,
    z: state.bike.z,
    vx,
    vy,
    vz,
    spin: 0,
    targetId: lock?.id,
    isDriftThrow,
  };

  return {
    ...state,
    nextEntityId: state.nextEntityId + 1,
    bike: {
      ...state.bike,
      throwAnim: 0.32,
      throwCooldown: 0.24,
    },
    papers: [...state.papers, paper],
    sfxQueue: [...state.sfxQueue, 'throw'],
  };
}

export function stepPaperRoute(state: RouteState, input: RouteInput, rawDt: number): RouteState {
  if (state.phase !== 'run') return state;
  const dt = Math.min(rawDt, 0.05);
  const sfxQueue: SfxEvent[] = [];

  const prevBike = state.bike;
  let { x, z, vx, vz, angle, steer, driftCharge, boostTimer, throwAnim, throwCooldown, wheelSpin, invulnTimer } = prevBike;

  boostTimer = Math.max(0, boostTimer - dt);
  throwAnim = Math.max(0, throwAnim - dt);
  throwCooldown = Math.max(0, throwCooldown - dt);
  invulnTimer = Math.max(0, invulnTimer - dt);

  const prevSpeed = Math.hypot(vx, vz);
  const prevFwd = vx * Math.cos(angle) + vz * Math.sin(angle);
  const wantDrift = input.drift && prevSpeed > 8.5;

  const turnInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  steer += (turnInput * 0.48 - steer) * Math.min(1, dt * 14);

  const speedFactor = clamp(prevSpeed / 11, 0.22, 1);
  const turnSign = prevFwd >= -0.5 ? 1 : -1;
  const turnRate = (wantDrift ? 3.25 : 2.3) * speedFactor;
  angle += turnInput * turnSign * turnRate * dt;

  const nfx = Math.cos(angle);
  const nfz = Math.sin(angle);
  const nrx = -nfz;
  const nrz = nfx;

  let fwdSpeed = vx * nfx + vz * nfz;
  let latSpeed = vx * nrx + vz * nrz;

  const maxSpeed = boostTimer > 0 ? 37 : wantDrift ? 28 : 29.5;
  const accel = boostTimer > 0 ? 48 : 32;

  if (input.throttle) {
    fwdSpeed += accel * dt;
  } else if (input.brake) {
    fwdSpeed -= 29 * dt;
  } else {
    fwdSpeed *= Math.exp(-1.55 * dt);
  }
  fwdSpeed = clamp(fwdSpeed, -9, maxSpeed);

  // Drift side slip: reduced lateral grip lets the rear wheel swing out naturally
  const grip = wantDrift ? 2.15 : 9.8;
  latSpeed *= Math.exp(-grip * dt);
  if (wantDrift && turnInput !== 0) {
    latSpeed -= turnInput * 6.5 * dt;
  }

  vx = nfx * fwdSpeed + nrx * latSpeed;
  vz = nfz * fwdSpeed + nrz * latSpeed;
  const speed = Math.hypot(vx, vz);
  const slipAngle = Math.atan2(latSpeed, Math.max(4, Math.abs(fwdSpeed)));
  const drifting = wantDrift && Math.abs(slipAngle) > 0.14;

  wheelSpin += fwdSpeed * dt * 2.2;

  let nextX = x + vx * dt;
  let nextZ = z + vz * dt;
  const resolved = resolveWorldCollisions(nextX, nextZ, vx, vz, BIKE_RADIUS);
  nextX = resolved.x;
  nextZ = resolved.z;
  vx = resolved.vx;
  vz = resolved.vz;

  let score = state.score;
  let driftCount = state.driftCount;
  let nextEntityId = state.nextEntityId;
  const skids = state.skids.map((s) => ({ ...s, alpha: s.alpha - dt * 0.16 })).filter((s) => s.alpha > 0.03);
  const particles = stepParticles(state.particles, dt);
  const popups = state.popups.map((p) => ({ ...p, y: p.y + dt * 2.2, life: p.life - dt })).filter((p) => p.life > 0);

  if (drifting) {
    driftCharge = Math.min(1, driftCharge + dt / DRIFT_CHARGE_TIME);
    const rearX = x - nfx * 0.95;
    const rearZ = z - nfz * 0.95;
    const nextRearX = nextX - nfx * 0.95;
    const nextRearZ = nextZ - nfz * 0.95;
    if (Math.hypot(nextRearX - rearX, nextRearZ - rearZ) > 0.08) {
      skids.push({
        x1: rearX,
        z1: rearZ,
        x2: nextRearX,
        z2: nextRearZ,
        alpha: 0.72,
        gold: driftCharge >= 0.8,
      });
      if (skids.length > 220) skids.shift();
    }
    if (particles.length < 90) {
      const charged = driftCharge >= 0.8;
      particles.push({
        x: nextRearX + (Math.random() - 0.5) * 0.4,
        y: 0.25,
        z: nextRearZ + (Math.random() - 0.5) * 0.4,
        vx: -vx * 0.18 + (Math.random() - 0.5) * 3.5,
        vy: 1.5 + Math.random() * 2.5,
        vz: -vz * 0.18 + (Math.random() - 0.5) * 3.5,
        life: 0.38,
        maxLife: 0.38,
        color: charged ? '#FFD052' : '#D9D2C5',
        size: charged ? 0.34 : 0.28,
      });
    }
  } else {
    if (prevBike.driftCharge >= 0.78 && !input.drift) {
      boostTimer = BOOST_DURATION;
      vx += nfx * 9;
      vz += nfz * 9;
      score += 50;
      driftCount += 1;
      sfxQueue.push('boost');
      popups.push({ id: nextEntityId++, x: nextX, y: 2.8, z: nextZ, text: 'DRİFT TURBO! +50', color: '#FFD052', life: 1.05 });
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI * 2 * i) / 10;
        particles.push({
          x: nextX,
          y: 0.6,
          z: nextZ,
          vx: Math.cos(a) * 7,
          vy: 2 + Math.random() * 3,
          vz: Math.sin(a) * 7,
          life: 0.45,
          maxLife: 0.45,
          color: '#FF8A2B',
          size: 0.36,
        });
      }
    }
    driftCharge = Math.max(0, driftCharge - dt * 2.8);
  }

  // Update patrolling traffic cars and check bike collision
  let hearts = state.hearts;
  let shake = Math.max(0, state.shake - dt * 2.5);
  const cars = state.cars.map((car) => stepCar(car, dt));

  if (invulnTimer <= 0) {
    for (const car of cars) {
      const dx = nextX - car.x;
      const dz = nextZ - car.z;
      const d = Math.hypot(dx, dz);
      if (d < 3.1) {
        const nx = (dx / (d || 1));
        const nz = (dz / (d || 1));
        nextX = car.x + nx * 3.5;
        nextZ = car.z + nz * 3.5;
        vx = nx * 14;
        vz = nz * 14;
        hearts -= 1;
        invulnTimer = 1.65;
        shake = 1.0;
        sfxQueue.push('crash');
        popups.push({ id: nextEntityId++, x: nextX, y: 3.0, z: nextZ, text: 'ÇARPIŞMA!', color: '#FF5C5C', life: 1.1 });
        for (let i = 0; i < 12; i++) {
          const a = (Math.PI * 2 * i) / 12;
          particles.push({
            x: nextX,
            y: 0.9,
            z: nextZ,
            vx: Math.cos(a) * 8,
            vy: 3 + Math.random() * 4,
            vz: Math.sin(a) * 8,
            life: 0.5,
            maxLife: 0.5,
            color: i % 2 === 0 ? '#FF5C5C' : '#FFD052',
            size: 0.38,
          });
        }
        break;
      }
    }
  }

  // Update flying newspapers & mailbox hits
  const mailboxes = state.mailboxes.map((m) => ({
    ...m,
    flagLift: m.delivered ? Math.min(1, m.flagLift + dt * 5) : 0,
  }));
  let delivered = state.delivered;
  let driftDeliveries = state.driftDeliveries;
  const remainingPapers: FlyingPaper[] = [];

  for (const paper of state.papers) {
    const px = paper.x + paper.vx * dt;
    const py = paper.y + paper.vy * dt;
    const pz = paper.z + paper.vz * dt;
    const pvy = paper.vy - 56 * dt;
    const spin = paper.spin + dt * 16;

    let hit = false;
    if (py <= 3.6) {
      for (const box of mailboxes) {
        if (box.delivered) continue;
        if (Math.hypot(px - box.x, pz - box.z) <= MAILBOX_HIT_R) {
          box.delivered = true;
          delivered += 1;
          hit = true;
          const pts = paper.isDriftThrow ? 200 : 100;
          if (paper.isDriftThrow) driftDeliveries += 1;
          score += pts;
          sfxQueue.push(paper.isDriftThrow ? 'driftDeliver' : 'deliver');
          popups.push({
            id: nextEntityId++,
            x: box.x,
            y: 3.4,
            z: box.z,
            text: paper.isDriftThrow ? 'DRİFT TESLİMAT! +200' : `${box.name} +100`,
            color: paper.isDriftThrow ? '#FFD052' : '#9EF08C',
            life: 1.25,
          });
          for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 * i) / 12;
            particles.push({
              x: box.x,
              y: 1.6,
              z: box.z,
              vx: Math.cos(a) * 6,
              vy: 4 + Math.random() * 4,
              vz: Math.sin(a) * 6,
              life: 0.55,
              maxLife: 0.55,
              color: i % 2 === 0 ? '#FFD052' : '#7BF1A8',
              size: 0.34,
            });
          }
          break;
        }
      }
    }

    if (!hit && py > 0.15) {
      remainingPapers.push({ ...paper, x: px, y: py, z: pz, vy: pvy, spin });
    }
  }

  const timeLeft = Math.max(0, state.timeLeft - dt);
  let phase: RouteState['phase'] = state.phase;

  if (delivered >= mailboxes.length) {
    phase = 'won';
    score += Math.round(timeLeft * 10);
    sfxQueue.push('win');
  } else if (hearts <= 0 || timeLeft <= 0) {
    phase = state.life ? 'question' : 'lost';
  }

  return {
    ...state,
    phase,
    bike: {
      x: nextX,
      z: nextZ,
      vx,
      vz,
      angle,
      steer,
      speed,
      slipAngle,
      drifting,
      driftCharge,
      boostTimer,
      throwAnim,
      throwCooldown,
      wheelSpin,
      invulnTimer,
    },
    mailboxes,
    papers: remainingPapers,
    cars,
    skids,
    particles,
    popups,
    sfxQueue,
    timeLeft,
    hearts,
    score,
    delivered,
    driftCount,
    driftDeliveries,
    shake,
    elapsed: state.elapsed + dt,
    nextEntityId,
  };
}

export function answerCargoQuestion(state: RouteState, value?: string): RouteState {
  if (state.phase !== 'question') return state;
  const ok = value?.trim() === cargoQuestion.answer;
  return applyCargoRescueResult(state, ok);
}

export function applyCargoRescueResult(state: RouteState, ok: boolean): RouteState {
  if (state.phase !== 'question') return state;
  if (!ok) {
    return { ...state, phase: 'lost', wrongAnswer: true };
  }
  return {
    ...state,
    phase: 'run',
    life: false,
    hearts: Math.max(1, state.hearts),
    timeLeft: Math.max(state.timeLeft, 25),
    bike: {
      ...state.bike,
      invulnTimer: 2.5,
      boostTimer: 1.0,
    },
  };
}

export function applyCargoWarmupBonus(state: RouteState): RouteState {
  return {
    ...state,
    score: state.score + 50,
    bike: {
      ...state.bike,
      boostTimer: Math.max(state.bike.boostTimer, 1.8),
      invulnTimer: Math.max(state.bike.invulnTimer, 2.0),
    },
  };
}

export function applyCargoBoostReward(state: RouteState, ok: boolean): RouteState {
  if (!ok) return state;
  return {
    ...state,
    score: state.score + 150,
    timeLeft: state.timeLeft + 10,
    bike: {
      ...state.bike,
      boostTimer: Math.max(state.bike.boostTimer, 2.2),
      invulnTimer: Math.max(state.bike.invulnTimer, 2.2),
    },
  };
}

export type CargoLiveEvent = SfxEvent | 'driftStart' | 'lowTime' | 'start' | 'warmup' | 'boostCode';

export function formatCargoLiveCode(
  event: CargoLiveEvent,
  state: RouteState,
  level: SkillLevel,
): { code: string; comment: string; tag: string } {
  const total = state.mailboxes.length;
  const kalan = Math.max(0, total - state.delivered);
  const chargePct = Math.round(state.bike.driftCharge * 100);

  if (event === 'warmup') {
    return {
      tag: 'Hazırlık',
      code: level >= 3 ? 'if hazirlik_ok == True: turbo_ac(sure=1.8)' : 'turbo = 1.8',
      comment: '+50 puan & başlangıç hızı!',
    };
  }
  if (event === 'boostCode') {
    return {
      tag: 'Kod Turbo',
      code: level >= 3 ? 'if kod_dogru and sarj >= 80: sure += 10' : 'sure = sure + 10',
      comment: 'Turbo + 150 puan!',
    };
  }
  if (event === 'start') {
    return {
      tag: 'Rota',
      code: level >= 3 ? 'for kutu in kutular: if kutu == "bos": at(kutu)' : 'teslimat = 0',
      comment: `${total} kutu bekliyor`,
    };
  }
  if (event === 'driftStart') {
    return {
      tag: 'Drift',
      code: level >= 2 ? `if drift == True: drift_sarji = ${chargePct}` : `drift_sarji = ${chargePct}`,
      comment: chargePct >= 100 ? 'Bırak ve fırlat!' : 'Şarj doluyor',
    };
  }
  if (event === 'boost') {
    return {
      tag: 'Turbo',
      code: level >= 2 ? 'if drift_sarji >= 100: hiz = hiz * 1.5' : 'turbo_ac()',
      comment: `Drift #${state.driftCount} aktif!`,
    };
  }
  if (event === 'throw') {
    return {
      tag: 'Atış',
      code: level >= 2 ? `gazete_at(kalan=${kalan})` : 'gazete_at()',
      comment: 'Kutu taranıyor',
    };
  }
  if (event === 'deliver' || event === 'driftDeliver') {
    if (level >= 3) {
      return {
        tag: event === 'driftDeliver' ? 'Drift!' : 'Teslim',
        code: `if kutu == "bos": teslimat = ${state.delivered}`,
        comment: event === 'driftDeliver' ? `+150 drift (${state.delivered}/${total})` : `+100 (${state.delivered}/${total})`,
      };
    }
    return {
      tag: event === 'driftDeliver' ? 'Drift!' : 'Teslim',
      code: `teslimat = ${state.delivered}`,
      comment: event === 'driftDeliver' ? `${state.delivered}/${total} · Drift bonusu!` : `${state.delivered}/${total} teslim`,
    };
  }
  if (event === 'crash') {
    return {
      tag: 'Çarpma',
      code: level >= 2 ? `if carpisma: can = ${state.hearts}` : `can = ${state.hearts}`,
      comment: state.hearts > 0 ? 'Dikkatli sür!' : 'Can kurtarma!',
    };
  }
  if (event === 'lowTime') {
    const sec = Math.ceil(state.timeLeft);
    return {
      tag: 'Süre',
      code: `if kalan_sure < 15: uyari(${sec})`,
      comment: `${sec} sn kaldı!`,
    };
  }
  return {
    tag: 'Bitiş',
    code: `if teslimat == ${total}: zafer(${state.score})`,
    comment: 'Tüm gazeteler dağıldı!',
  };
}

function stepCar(car: TrafficCar, dt: number): TrafficCar {
  const loop = carLoops[car.loopIndex];
  const target = loop[car.waypoint];
  const dx = target.x - car.x;
  const dz = target.z - car.z;
  const dist = Math.hypot(dx, dz);
  if (dist < car.speed * dt + 0.6) {
    const nextWp = (car.waypoint + 1) % loop.length;
    const nextTarget = loop[nextWp];
    const angle = Math.atan2(nextTarget.z - target.z, nextTarget.x - target.x);
    return { ...car, x: target.x, z: target.z, angle, waypoint: nextWp };
  }
  const angle = Math.atan2(dz, dx);
  return {
    ...car,
    x: car.x + (dx / dist) * car.speed * dt,
    z: car.z + (dz / dist) * car.speed * dt,
    angle,
  };
}

function stepParticles(list: readonly Particle[], dt: number): Particle[] {
  const out: Particle[] = [];
  for (const p of list) {
    const life = p.life - dt;
    if (life <= 0) continue;
    out.push({
      ...p,
      x: p.x + p.vx * dt,
      y: Math.max(0.1, p.y + p.vy * dt),
      z: p.z + p.vz * dt,
      vy: p.vy - 14 * dt,
      life,
    });
  }
  return out;
}

function resolveWorldCollisions(x: number, z: number, vx: number, vz: number, r: number) {
  let rx = clamp(x, 3 + r, WORLD_W - 3 - r);
  let rz = clamp(z, 3 + r, WORLD_H - 3 - r);
  let rvx = vx;
  let rvz = vz;
  if (rx !== x) rvx *= -0.25;
  if (rz !== z) rvz *= -0.25;

  for (const b of buildings) {
    const halfW = b.w / 2;
    const halfD = b.d / 2;
    const closestX = clamp(rx, b.x - halfW, b.x + halfW);
    const closestZ = clamp(rz, b.z - halfD, b.z + halfD);
    const dx = rx - closestX;
    const dz = rz - closestZ;
    const d2 = dx * dx + dz * dz;
    if (d2 < r * r) {
      const d = Math.sqrt(d2);
      if (d > 0.0001) {
        const nx = dx / d;
        const nz = dz / d;
        rx = closestX + nx * r;
        rz = closestZ + nz * r;
        const vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          rvx -= vn * nx * 1.15;
          rvz -= vn * nz * 1.15;
        }
      } else {
        // Inside building fallback: push out along nearest face
        const penX = halfW + r - Math.abs(rx - b.x);
        const penZ = halfD + r - Math.abs(rz - b.z);
        if (penX < penZ) {
          rx += (rx >= b.x ? 1 : -1) * penX;
          rvx = 0;
        } else {
          rz += (rz >= b.z ? 1 : -1) * penZ;
          rvz = 0;
        }
      }
    }
  }
  return { x: rx, z: rz, vx: rvx, vz: rvz };
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}
