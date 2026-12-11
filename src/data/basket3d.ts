export const RIM_Y = 3.05;
export const RIM_R = 0.28;
export const RIM_TUBE_R = 0.017;
export const BALL_R = 0.125;
export const BACKBOARD_Z = -0.34;
export const BACKBOARD_W = 1.82;
export const BACKBOARD_MIN_Y = 2.86;
export const BACKBOARD_MAX_Y = 4.02;
export const GRAVITY = 9.81;
export const EYE_Y = 1.78;
export const IDEAL_POWER = 0.72;
export const TOTAL_ROUNDS = 5;

export type BasketMode = '1p' | '2p';
export type BasketPhase = 'ready' | 'aim' | 'flight' | 'turnEnd' | 'question' | 'finished';
export type BasketSfx = 'shoot' | 'swish' | 'score' | 'rim' | 'board' | 'bounce' | 'win';

export type CourtSpot = {
  id: string;
  label: string;
  x: number;
  z: number;
  points: number;
};

export const COURT_SPOTS: readonly CourtSpot[] = [
  { id: 'serbest', label: 'Serbest Atış', x: 0, z: 4.35, points: 2 },
  { id: 'sol-kose', label: 'Sol Çapraz', x: -1.85, z: 4.0, points: 2 },
  { id: 'sag-kose', label: 'Sağ Çapraz', x: 1.85, z: 4.0, points: 2 },
  { id: 'ucluk', label: 'Üçlük Çizgisi', x: 0, z: 5.55, points: 3 },
  { id: 'final', label: 'Final Çizgisi', x: 0, z: 4.85, points: 3 },
];

export type BasketBall3D = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinZ: number;
  flightTime: number;
  touchedRim: boolean;
  touchedBoard: boolean;
  scored: boolean;
  swish: boolean;
  bank: boolean;
};

export type PlayerStats = {
  name: string;
  color: string;
  score: number;
  made: number;
  attempts: number;
  swishes: number;
  goldenActive: boolean;
};

export type BasketMatchState = {
  mode: BasketMode;
  phase: BasketPhase;
  round: number;
  overtime: boolean;
  currentPlayer: 0 | 1;
  spot: CourtSpot;
  players: [PlayerStats, PlayerStats];
  ball: BasketBall3D;
  questionAsked: [boolean, boolean];
  handFollowThrough: number;
  netRipple: number;
  rimFlash: number;
  lastPoints: number;
  banner: string;
  turnTimer: number;
  sfxQueue: BasketSfx[];
};

export function createPlayers(): [PlayerStats, PlayerStats] {
  return [
    { name: 'Turuncu', color: '#FF8C32', score: 0, made: 0, attempts: 0, swishes: 0, goldenActive: false },
    { name: 'Mavi', color: '#38BDF8', score: 0, made: 0, attempts: 0, swishes: 0, goldenActive: false },
  ];
}

export function spotForRound(round: number): CourtSpot {
  return COURT_SPOTS[(Math.max(1, round) - 1) % COURT_SPOTS.length];
}

export function getCameraLookTarget() {
  return { x: 0, y: 2.72, z: 0 };
}

export function getReleaseOrigin(spot: CourtSpot) {
  const len = Math.hypot(spot.x, spot.z) || 1;
  const dirX = -spot.x / len;
  const dirZ = -spot.z / len;
  return {
    x: spot.x + dirX * 0.56,
    y: 1.9,
    z: spot.z + dirZ * 0.56,
  };
}

export function idleBallAt(spot: CourtSpot): BasketBall3D {
  const origin = getReleaseOrigin(spot);
  return {
    x: origin.x,
    y: origin.y,
    z: origin.z,
    vx: 0,
    vy: 0,
    vz: 0,
    spinX: 0,
    spinZ: 0,
    flightTime: 0,
    touchedRim: false,
    touchedBoard: false,
    scored: false,
    swish: false,
    bank: false,
  };
}

export function newBasketMatch(mode: BasketMode = '2p'): BasketMatchState {
  const spot = spotForRound(1);
  return {
    mode,
    phase: 'ready',
    round: 1,
    overtime: false,
    currentPlayer: 0,
    spot,
    players: createPlayers(),
    ball: idleBallAt(spot),
    questionAsked: [false, false],
    handFollowThrough: 0,
    netRipple: 0,
    rimFlash: 0,
    lastPoints: 0,
    banner: '',
    turnTimer: 0,
    sfxQueue: [],
  };
}

export function startBasketMatch(mode: BasketMode): BasketMatchState {
  const base = newBasketMatch(mode);
  return {
    ...base,
    phase: 'aim',
    banner: mode === '2p' ? 'Turuncu başlıyor!' : 'Serbest atışa hazırlan!',
  };
}

export function computeShotVelocity(spot: CourtSpot, aimX: number, power: number) {
  const origin = getReleaseOrigin(spot);
  const clampedAim = Math.max(-1, Math.min(1, aimX));
  const clampedPower = Math.max(0.25, Math.min(1.0, power));

  const dxToHoop = -origin.x;
  const dzToHoop = -origin.z;
  const horizDist = Math.hypot(dxToHoop, dzToHoop) || 1;

  // Compute perpendicular right axis in XZ plane so lateral aim shifts perpendicular to line-of-sight
  const fwdX = dxToHoop / horizDist;
  const fwdZ = dzToHoop / horizDist;
  const rightX = -fwdZ;
  const rightZ = fwdX;

  const lateralOffset = clampedAim * 0.62;
  const targetX = rightX * lateralOffset;
  const targetZ = rightZ * lateralOffset;
  const targetY = RIM_Y;

  const flightTime = 0.78 + horizDist * 0.068;
  const idealVx = (targetX - origin.x) / flightTime;
  const idealVz = (targetZ - origin.z) / flightTime;
  const idealVy = (targetY - origin.y + 0.5 * GRAVITY * flightTime * flightTime) / flightTime;

  const speedFactor = 0.72 + (clampedPower / IDEAL_POWER) * 0.28;
  return {
    origin,
    vx: idealVx * speedFactor,
    vy: idealVy * speedFactor,
    vz: idealVz * speedFactor,
  };
}

export function sampleAimArc(spot: CourtSpot, aimX: number, power: number, count = 9) {
  const { origin, vx, vy, vz } = computeShotVelocity(spot, aimX, power);
  const points: { x: number; y: number; z: number }[] = [];
  for (let i = 1; i <= count; i++) {
    const t = i * 0.046;
    points.push({
      x: origin.x + vx * t,
      y: origin.y + vy * t - 0.5 * GRAVITY * t * t,
      z: origin.z + vz * t,
    });
  }
  return points;
}

export function shootBasket(state: BasketMatchState, aimX: number, power: number): BasketMatchState {
  if (state.phase !== 'aim') return state;
  const { origin, vx, vy, vz } = computeShotVelocity(state.spot, aimX, power);
  const activePlayer = state.players[state.currentPlayer];
  const nextPlayers: [PlayerStats, PlayerStats] = [
    state.currentPlayer === 0
      ? { ...activePlayer, attempts: activePlayer.attempts + 1 }
      : state.players[0],
    state.currentPlayer === 1
      ? { ...activePlayer, attempts: activePlayer.attempts + 1 }
      : state.players[1],
  ];

  return {
    ...state,
    phase: 'flight',
    players: nextPlayers,
    handFollowThrough: 1,
    lastPoints: 0,
    banner: '',
    turnTimer: 0,
    ball: {
      x: origin.x,
      y: origin.y,
      z: origin.z,
      vx,
      vy,
      vz,
      spinX: -9.5,
      spinZ: -aimX * 2.5,
      flightTime: 0,
      touchedRim: false,
      touchedBoard: false,
      scored: false,
      swish: false,
      bank: false,
    },
    sfxQueue: [...state.sfxQueue, 'shoot'],
  };
}

function advanceTurn(state: BasketMatchState): BasketMatchState {
  const p = state.currentPlayer;
  const nextPlayers: [PlayerStats, PlayerStats] = [
    p === 0 ? { ...state.players[0], goldenActive: false } : state.players[0],
    p === 1 ? { ...state.players[1], goldenActive: false } : state.players[1],
  ];

  let nextPlayer: 0 | 1 = p;
  let nextRound = state.round;
  let nextOvertime = state.overtime;

  if (state.mode === '2p') {
    if (p === 0) {
      nextPlayer = 1;
    } else {
      nextPlayer = 0;
      nextRound += 1;
      if (nextRound > TOTAL_ROUNDS) {
        if (nextPlayers[0].score === nextPlayers[1].score) {
          nextOvertime = true;
        } else {
          return {
            ...state,
            phase: 'finished',
            players: nextPlayers,
            banner: nextPlayers[0].score > nextPlayers[1].score ? 'Turuncu Kazandı!' : 'Mavi Kazandı!',
            sfxQueue: [...state.sfxQueue, 'win'],
          };
        }
      }
    }
  } else {
    nextRound += 1;
    if (nextRound > TOTAL_ROUNDS) {
      return {
        ...state,
        phase: 'finished',
        players: nextPlayers,
        banner: `Tur bitti! ${nextPlayers[0].score} puan`,
        sfxQueue: [...state.sfxQueue, 'win'],
      };
    }
  }

  const nextSpot = spotForRound(nextRound);
  const nextBall = idleBallAt(nextSpot);

  // Trigger Round 3 Golden Ball coding challenge once per player before they shoot Round 3
  const shouldAsk = nextRound === 3 && !state.questionAsked[nextPlayer];
  const nextAsked: [boolean, boolean] = [
    shouldAsk && nextPlayer === 0 ? true : state.questionAsked[0],
    shouldAsk && nextPlayer === 1 ? true : state.questionAsked[1],
  ];

  const turnName = nextPlayers[nextPlayer].name;
  const turnAt = turnName === 'Mavi' ? "Mavi'de" : "Turuncu'da";
  const turnLabel = state.mode === '2p'
    ? (nextOvertime ? `Uzatma · Sıra ${turnAt}!` : `Sıra ${turnAt}!`)
    : `${nextRound}. Tur · ${nextSpot.label}`;

  return {
    ...state,
    phase: shouldAsk ? 'question' : 'aim',
    round: nextRound,
    overtime: nextOvertime,
    currentPlayer: nextPlayer,
    spot: nextSpot,
    players: nextPlayers,
    ball: nextBall,
    questionAsked: nextAsked,
    lastPoints: 0,
    turnTimer: 0,
    banner: shouldAsk ? `${turnName} · Altın Top Kodu!` : turnLabel,
  };
}

export function resolveBasketCode(state: BasketMatchState, passed: boolean): BasketMatchState {
  if (state.phase !== 'question') return state;
  const p = state.currentPlayer;
  const nextPlayers: [PlayerStats, PlayerStats] = [
    p === 0 ? { ...state.players[0], goldenActive: passed } : state.players[0],
    p === 1 ? { ...state.players[1], goldenActive: passed } : state.players[1],
  ];
  const turnName = nextPlayers[p].name;
  const turnAt = turnName === 'Mavi' ? "Mavi'de" : "Turuncu'da";
  return {
    ...state,
    phase: 'aim',
    players: nextPlayers,
    banner: passed
      ? `${turnName} Altın Top açtı (2x Puan)!`
      : `Sıra ${turnAt}!`,
  };
}

export function stepBasket3D(state: BasketMatchState, dt: number): BasketMatchState {
  const safeDt = Math.min(0.035, Math.max(0, dt));
  let handFollowThrough = Math.max(0, state.handFollowThrough - safeDt * 2.4);
  let netRipple = Math.max(0, state.netRipple - safeDt * 1.15);
  let rimFlash = Math.max(0, state.rimFlash - safeDt * 1.4);

  if (state.phase === 'turnEnd') {
    const nextTimer = state.turnTimer - safeDt;
    if (nextTimer <= 0) {
      return advanceTurn({ ...state, handFollowThrough, netRipple, rimFlash });
    }
    return { ...state, handFollowThrough, netRipple, rimFlash, turnTimer: nextTimer };
  }

  if (state.phase !== 'flight') {
    return { ...state, handFollowThrough, netRipple, rimFlash };
  }

  const sfxQueue = [...state.sfxQueue];
  const b = { ...state.ball };
  const activePlayer = state.players[state.currentPlayer];

  // Integrate in 3 substeps for accurate rim / backboard collision
  const substeps = 3;
  const stepDt = safeDt / substeps;
  let justScored = false;

  for (let step = 0; step < substeps; step++) {
    const prevY = b.y;
    const prevZ = b.z;
    b.vy -= GRAVITY * stepDt;
    b.x += b.vx * stepDt;
    b.y += b.vy * stepDt;
    b.z += b.vz * stepDt;
    b.flightTime += stepDt;

    // Backboard collision (front face at z = BACKBOARD_Z + BALL_R)
    const boardHitZ = BACKBOARD_Z + BALL_R;
    if (
      prevZ >= boardHitZ &&
      b.z < boardHitZ &&
      Math.abs(b.x) <= BACKBOARD_W / 2 &&
      b.y >= BACKBOARD_MIN_Y &&
      b.y <= BACKBOARD_MAX_Y &&
      b.vz < 0
    ) {
      b.z = boardHitZ;
      b.vz = -b.vz * 0.62;
      b.vx *= 0.88;
      b.vy *= 0.9;
      if (!b.touchedBoard) sfxQueue.push('board');
      b.touchedBoard = true;
    }

    // Rim torus collision (skip inner snag if already scored and dropping smoothly)
    if (!b.scored) {
      const rxz = Math.hypot(b.x, b.z);
      if (rxz > 0.001) {
        const ringX = (b.x / rxz) * RIM_R;
        const ringZ = (b.z / rxz) * RIM_R;
        const dx = b.x - ringX;
        const dy = b.y - RIM_Y;
        const dz = b.z - ringZ;
        const dist = Math.hypot(dx, dy, dz);
        const minDist = BALL_R + RIM_TUBE_R;
        if (dist < minDist && dist > 0.0001) {
          const nx = dx / dist;
          const ny = dy / dist;
          const nz = dz / dist;
          b.x = ringX + nx * minDist;
          b.y = RIM_Y + ny * minDist;
          b.z = ringZ + nz * minDist;
          const vn = b.vx * nx + b.vy * ny + b.vz * nz;
          if (vn < 0) {
            const restitution = 0.56;
            b.vx -= (1 + restitution) * vn * nx;
            b.vy -= (1 + restitution) * vn * ny;
            b.vz -= (1 + restitution) * vn * nz;
            if (!b.touchedRim) sfxQueue.push('rim');
            b.touchedRim = true;
          }
        }
      }

      // Check clean downward passage through the hoop plane
      const clearance = RIM_R - BALL_R * (activePlayer.goldenActive ? 0.15 : 0.3);
      if (prevY >= RIM_Y && b.y < RIM_Y && b.vy < 0 && Math.hypot(b.x, b.z) <= clearance) {
        b.scored = true;
        b.swish = !b.touchedRim && !b.touchedBoard;
        b.bank = b.touchedBoard && !b.touchedRim;
        justScored = true;
        netRipple = 1;
        rimFlash = 1;
        // Soften horizontal drift as the ball drops through the net
        b.vx *= 0.28;
        b.vz *= 0.28;
        sfxQueue.push(b.swish ? 'swish' : 'score');
      }
    }

    // Floor bounce
    if (b.y < BALL_R) {
      b.y = BALL_R;
      if (Math.abs(b.vy) > 1.2) {
        b.vy = -b.vy * 0.58;
        b.vx *= 0.85;
        b.vz *= 0.85;
        sfxQueue.push('bounce');
      } else {
        b.vy = 0;
        b.vx *= 0.92;
        b.vz *= 0.92;
      }
    }
  }

  let nextPlayers = state.players;
  let lastPoints = state.lastPoints;
  let banner = state.banner;

  if (justScored) {
    const multiplier = activePlayer.goldenActive ? 2 : 1;
    const pts = state.spot.points * multiplier;
    lastPoints = pts;
    const updated: PlayerStats = {
      ...activePlayer,
      score: activePlayer.score + pts,
      made: activePlayer.made + 1,
      swishes: activePlayer.swishes + (b.swish ? 1 : 0),
    };
    nextPlayers = [
      state.currentPlayer === 0 ? updated : state.players[0],
      state.currentPlayer === 1 ? updated : state.players[1],
    ];
    banner = b.swish
      ? `SWISH! +${pts}${multiplier > 1 ? ' (2x ALTIN TOP!)' : ''}`
      : b.bank
        ? `PANYA BASKET! +${pts}`
        : `BASKET! +${pts}`;
  }

  // End flight cleanly once ball has dropped well below the rim or timed out
  const settledAfterScore = b.scored && (b.y <= 1.25 || b.flightTime > 2.4);
  const settledMiss = !b.scored && (b.flightTime > 2.55 || b.z < -2.6 || (b.y <= BALL_R + 0.05 && b.flightTime > 1.35));

  if (settledAfterScore || settledMiss) {
    return {
      ...state,
      phase: 'turnEnd',
      players: nextPlayers,
      ball: b,
      handFollowThrough,
      netRipple,
      rimFlash,
      lastPoints,
      banner: b.scored ? banner : b.touchedRim ? 'Çemberden döndü!' : 'Kaçtı, bir sonraki şutta!',
      turnTimer: b.scored ? 1.05 : 0.85,
      sfxQueue,
    };
  }

  return {
    ...state,
    players: nextPlayers,
    ball: b,
    handFollowThrough,
    netRipple,
    rimFlash,
    lastPoints,
    banner,
    sfxQueue,
  };
}

export const basketLesson = {
  topic: 'Skor tabelası ve tür dönüşümü',
  intro: 'Potadaki skor tabelası puanı bazen metin olarak gönderir. Sayıyla toplama yapabilmek için int() ile metni tam sayıya çeviririz.',
  examples: ['tabela = "3"  # metin', 'puan = int(tabela)  # 3', 'skor = skor + puan'],
  captions: [
    'Tırnak içindeki "3" bir metindir; doğrudan sayıya eklenemez.',
    'int() metin olarak gelen "3" değerini tam sayıya çevirir.',
    'Artık puanı mevcut skora güvenle ekleyebiliriz.',
  ],
} as const;
