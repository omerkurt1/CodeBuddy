import type { SQLiteDatabase } from 'expo-sqlite';
import { isLessonId, type LessonId, type LessonProgress } from './lessonIds.ts';
import type { CodingConcept, SkillLevel } from './questionBank.ts';
import {
  assertNotRateLimited,
  clearFailedLogins,
  generateClassCode,
  hashPassword,
  parseClassQrPayload,
  recordFailedLogin,
  validatePassword,
  validateUsername,
  verifyPassword,
} from './security.ts';

export type AuthMode = 'none' | 'guest' | 'member';

export type ClassInfo = {
  code: string;
  name: string;
};

export type LeaderboardEntry = {
  rank: number;
  username: string;
  points: number;
  is_self: boolean;
};

export type ClassLeaderboard = {
  class_code: string;
  class_name: string;
  entries: LeaderboardEntry[];
};

export type Session = {
  welcome_seen: number;
  last_game_id: string | null;
  auth_mode: AuthMode;
  active_user_id: number | null;
  user_name: string | null;
  user_email: string | null;
  user_points: number;
  class_code: string | null;
  class_name: string | null;
  completed_game_ids: string[];
  seen_lesson_ids: LessonId[];
  completed_lesson_ids: LessonId[];
};

export const DEMO_CLASSES: readonly ClassInfo[] = [
  { code: 'ORMAN5', name: '5-A Kod Ormanı' },
  { code: 'SAHIL6', name: '6-B Sahil Kaşifleri' },
];

const SEED_CLASSMATES = [
  { username: 'atlas_5a', name: 'Atlas_5A', class_code: 'ORMAN5', points: 680 },
  { username: 'defne_kod', name: 'Defne_Kod', class_code: 'ORMAN5', points: 540 },
  { username: 'kapibara_can', name: 'KapibaraCan', class_code: 'ORMAN5', points: 390 },
  { username: 'mert_py', name: 'Mert_Py', class_code: 'ORMAN5', points: 250 },
  { username: 'ada_sahil', name: 'Ada_Sahil', class_code: 'SAHIL6', points: 720 },
  { username: 'emir_6b', name: 'Emir_6B', class_code: 'SAHIL6', points: 480 },
  { username: 'zeynep_dev', name: 'Zeynep_Dev', class_code: 'SAHIL6', points: 310 },
] as const;

export const LAUNCH_GAME_ID = 'kalkis-izni';
export const FARM_GAME_ID = 'hayvan-ciftligi';
export const DANCE_GAME_ID = 'dans-kombosu';
export const PIZZA_GAME_ID = 'mutfak-pizza';
export const SUSHI_GAME_ID = 'mutfak-sushi';
export const TREASURE_GAME_ID = 'hazine-kazisi';

const VALID_GAME_IDS = new Set([
  TREASURE_GAME_ID,
  DANCE_GAME_ID,
  LAUNCH_GAME_ID,
  FARM_GAME_ID,
  PIZZA_GAME_ID,
  SUSHI_GAME_ID,
  'hazine-avcisi',
  'kiyi-pusulasi',
  'dalga-ritmi',
  'kum-kalesi-rotasi',
  'deniz-feneri',
  'kabuk-eslestirme',
  'mahalle-kargo',
  'stil-atolyesi',
  'sera-nobeti',
  'oda-atolyesi',
  'ray-kosusu',
  'cek-birak-golf',
  'drag-yarisi',
  'iz-arenasi',
  'bulut-parkuru',
  'cizgi-arenasi',
  'iki-kisilik-dart',
  'basket-atma',
  'kod-mutfagi',
]);

const GAME_SLUG_RE = /^[a-z0-9-]{2,40}$/;

function ownerKeyFor(authMode: AuthMode, userId: number | null) {
  if (authMode === 'member' && userId !== null) return `member:${userId}`;
  return 'guest';
}

export async function initializeDatabase(database: SQLiteDatabase) {
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS preferences (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      welcome_seen INTEGER NOT NULL DEFAULT 0 CHECK (welcome_seen IN (0, 1)),
      last_game_id TEXT,
      auth_mode TEXT NOT NULL DEFAULT 'none',
      active_user_id INTEGER,
      guest_points INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO preferences (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      username TEXT,
      password TEXT NOT NULL DEFAULT '',
      password_hash TEXT NOT NULL DEFAULT '',
      class_code TEXT,
      points INTEGER NOT NULL DEFAULT 0,
      is_seed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS classes (
      code TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS completed_demos (
      owner_key TEXT NOT NULL,
      game_id TEXT NOT NULL,
      PRIMARY KEY (owner_key, game_id)
    );

    CREATE TABLE IF NOT EXISTS score_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_key TEXT NOT NULL,
      game_id TEXT NOT NULL,
      points INTEGER NOT NULL CHECK (points > 0 AND points <= 5000),
      reason TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS concept_mastery (
      owner_key TEXT NOT NULL,
      concept TEXT NOT NULL,
      level INTEGER NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 4),
      streak INTEGER NOT NULL DEFAULT 0,
      wrong_streak INTEGER NOT NULL DEFAULT 0,
      correct_count INTEGER NOT NULL DEFAULT 0,
      wrong_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (owner_key, concept)
    );
  `);

  // Eski veritabanlarından güvenli geçiş için eksik sütunları kontrol et.
  const prefColumns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(preferences)');
  const prefNames = new Set(prefColumns.map((c) => c.name));
  if (!prefNames.has('auth_mode')) {
    await database.execAsync("ALTER TABLE preferences ADD COLUMN auth_mode TEXT NOT NULL DEFAULT 'none'");
  }
  if (!prefNames.has('active_user_id')) {
    await database.execAsync('ALTER TABLE preferences ADD COLUMN active_user_id INTEGER');
  }
  if (!prefNames.has('guest_points')) {
    await database.execAsync('ALTER TABLE preferences ADD COLUMN guest_points INTEGER NOT NULL DEFAULT 0');
  }

  const userColumns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(users)');
  const userNames = new Set(userColumns.map((c) => c.name));
  if (!userNames.has('username')) {
    await database.execAsync('ALTER TABLE users ADD COLUMN username TEXT');
  }
  if (!userNames.has('password_hash')) {
    await database.execAsync("ALTER TABLE users ADD COLUMN password_hash TEXT NOT NULL DEFAULT ''");
  }
  if (!userNames.has('class_code')) {
    await database.execAsync('ALTER TABLE users ADD COLUMN class_code TEXT');
  }
  if (!userNames.has('points')) {
    await database.execAsync('ALTER TABLE users ADD COLUMN points INTEGER NOT NULL DEFAULT 0');
  }
  if (!userNames.has('is_seed')) {
    await database.execAsync('ALTER TABLE users ADD COLUMN is_seed INTEGER NOT NULL DEFAULT 0');
  }

  await database.execAsync(`
    UPDATE users
    SET username = COALESCE(NULLIF(LOWER(TRIM(name)), ''), 'oyuncu_' || id) ||
      CASE
        WHEN EXISTS (
          SELECT 1 FROM users u2
          WHERE u2.id < users.id AND LOWER(TRIM(u2.name)) = LOWER(TRIM(users.name))
        ) THEN '_' || id
        ELSE ''
      END
    WHERE username IS NULL OR username = '';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username ON users(username);
    CREATE INDEX IF NOT EXISTS idx_users_class_points ON users(class_code, points DESC);
  `);

  const now = new Date().toISOString();
  for (const cls of DEMO_CLASSES) {
    await database.runAsync(
      'INSERT OR IGNORE INTO classes (code, name, created_at) VALUES (?, ?, ?)',
      cls.code,
      cls.name,
      now,
    );
  }

  for (const mate of SEED_CLASSMATES) {
    await database.runAsync(
      `INSERT OR IGNORE INTO users (name, email, username, password, password_hash, class_code, points, is_seed, created_at)
       VALUES (?, ?, ?, '', 'locked$seed', ?, ?, 1, ?)`,
      mate.name,
      `seed:${mate.username}`,
      mate.username,
      mate.class_code,
      mate.points,
      now,
    );
  }
}

export async function readSession(database: SQLiteDatabase): Promise<Session> {
  const row = await database.getFirstAsync<{
    welcome_seen: number;
    last_game_id: string | null;
    auth_mode: string | null;
    active_user_id: number | null;
    guest_points: number | null;
    user_name: string | null;
    user_points: number | null;
    class_code: string | null;
    class_name: string | null;
  }>(`
    SELECT
      p.welcome_seen,
      p.last_game_id,
      COALESCE(p.auth_mode, 'none') AS auth_mode,
      p.active_user_id,
      COALESCE(p.guest_points, 0) AS guest_points,
      u.name AS user_name,
      COALESCE(u.points, 0) AS user_points,
      u.class_code AS class_code,
      c.name AS class_name
    FROM preferences p
    LEFT JOIN users u ON u.id = p.active_user_id
    LEFT JOIN classes c ON c.code = u.class_code
    WHERE p.id = 1
  `);
  if (!row) throw new Error('Cihaz kaydı bulunamadı.');

  const authMode: AuthMode =
    row.auth_mode === 'member' && row.active_user_id && row.user_name
      ? 'member'
      : row.auth_mode === 'guest'
        ? 'guest'
        : 'none';

  const ownerKey = ownerKeyFor(authMode, row.active_user_id);
  const completedRows = await database.getAllAsync<{ game_id: string }>(
    'SELECT game_id FROM completed_demos WHERE owner_key = ?',
    ownerKey,
  );

  const savedIds = completedRows.map(({ game_id }) => game_id);
  const lessonProgress = (state: LessonProgress) => savedIds
    .filter((id) => id.startsWith('lesson:' + state + ':'))
    .map((id) => id.split(':')[2])
    .filter(isLessonId);

  return {
    welcome_seen: row.welcome_seen,
    last_game_id: row.last_game_id,
    auth_mode: authMode,
    active_user_id: authMode === 'member' ? row.active_user_id : null,
    user_name: authMode === 'member' ? row.user_name : null,
    user_email: null,
    user_points: authMode === 'member' ? (row.user_points ?? 0) : (row.guest_points ?? 0),
    class_code: authMode === 'member' ? row.class_code : null,
    class_name: authMode === 'member' ? row.class_name : null,
    completed_game_ids: savedIds.filter((id) => !id.startsWith('lesson:')),
    seen_lesson_ids: lessonProgress('seen'),
    completed_lesson_ids: lessonProgress('completed'),
  };
}

export async function saveWelcome(database: SQLiteDatabase, seen: boolean) {
  await database.runAsync(
    'UPDATE preferences SET welcome_seen = ? WHERE id = 1',
    seen ? 1 : 0,
  );
}

export async function saveLastGame(database: SQLiteDatabase, id: string) {
  if (!VALID_GAME_IDS.has(id)) throw new Error('Oyun bulunamadı.');
  await database.runAsync(
    'UPDATE preferences SET last_game_id = ? WHERE id = 1',
    id,
  );
}

export async function enterGuest(database: SQLiteDatabase) {
  await database.runAsync(
    "UPDATE preferences SET welcome_seen = 1, auth_mode = 'guest', active_user_id = NULL WHERE id = 1",
  );
}

export async function registerMember(
  database: SQLiteDatabase,
  username: string,
  password: string,
) {
  const { display, normalized } = validateUsername(username);
  const cleanPassword = validatePassword(password);

  const existing = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM users WHERE username = ?',
    normalized,
  );
  if (existing) {
    throw new Error('Bu oyuncu adı zaten kullanılıyor. Başka bir takma ad dene.');
  }

  const passwordHash = await hashPassword(cleanPassword);
  const pref = await database.getFirstAsync<{ guest_points: number }>(
    'SELECT COALESCE(guest_points, 0) AS guest_points FROM preferences WHERE id = 1',
  );
  const guestPoints = pref?.guest_points ?? 0;

  await database.runAsync(
    `INSERT INTO users (name, email, username, password, password_hash, points, is_seed, created_at)
     VALUES (?, ?, ?, '', ?, ?, 0, ?)`,
    display,
    `nick:${normalized}`,
    normalized,
    passwordHash,
    guestPoints,
    new Date().toISOString(),
  );

  const created = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM users WHERE username = ?',
    normalized,
  );
  if (!created) throw new Error('Hesap kaydı oluşturulamadı.');

  const memberKey = `member:${created.id}`;
  // Misafirken kazanılan demoları ve puan geçmişini yeni hesaba aktar.
  await database.runAsync(
    "INSERT OR IGNORE INTO completed_demos (owner_key, game_id) SELECT ?, game_id FROM completed_demos WHERE owner_key = 'guest'",
    memberKey,
  );
  await database.runAsync("DELETE FROM completed_demos WHERE owner_key = 'guest'");
  await database.runAsync(
    "UPDATE score_events SET owner_key = ? WHERE owner_key = 'guest'",
    memberKey,
  );

  await database.runAsync(
    "UPDATE preferences SET welcome_seen = 1, auth_mode = 'member', active_user_id = ?, guest_points = 0 WHERE id = 1",
    created.id,
  );
}

export async function loginMember(
  database: SQLiteDatabase,
  username: string,
  password: string,
) {
  let normalized: string;
  try {
    normalized = validateUsername(username).normalized;
  } catch {
    throw new Error('Oyuncu adı veya şifre hatalı.');
  }
  const cleanPassword = password.trim();
  if (!cleanPassword) {
    throw new Error('Oyuncu adı ve şifre alanlarını doldur.');
  }

  assertNotRateLimited(normalized);

  const user = await database.getFirstAsync<{ id: number; password_hash: string; is_seed: number }>(
    'SELECT id, password_hash, is_seed FROM users WHERE username = ?',
    normalized,
  );

  const ok = user && user.is_seed === 0 && (await verifyPassword(cleanPassword, user.password_hash));
  if (!ok || !user) {
    recordFailedLogin(normalized);
    throw new Error('Oyuncu adı veya şifre hatalı.');
  }

  clearFailedLogins(normalized);
  await database.runAsync(
    "UPDATE preferences SET welcome_seen = 1, auth_mode = 'member', active_user_id = ? WHERE id = 1",
    user.id,
  );
}

export async function logoutSession(database: SQLiteDatabase) {
  await database.runAsync(
    "UPDATE preferences SET auth_mode = 'none', active_user_id = NULL WHERE id = 1",
  );
}

export async function joinClass(database: SQLiteDatabase, rawCodeOrQr: string): Promise<ClassInfo> {
  const session = await readSession(database);
  if (session.auth_mode !== 'member' || session.active_user_id === null) {
    throw new Error('Sınıfa katılmak için önce hesabınla giriş yapmalısın.');
  }

  const code = parseClassQrPayload(rawCodeOrQr);
  if (!code) {
    throw new Error('Geçersiz sınıf kodu veya QR kodu. 4–10 harf/rakamdan oluşan kod gir.');
  }

  const cls = await database.getFirstAsync<ClassInfo>(
    'SELECT code, name FROM classes WHERE code = ?',
    code,
  );
  if (!cls) {
    throw new Error(`"${code}" kodlu bir sınıf bulunamadı. Kodunu kontrol et veya yeni sınıf oluştur.`);
  }

  await database.runAsync(
    'UPDATE users SET class_code = ? WHERE id = ?',
    cls.code,
    session.active_user_id,
  );
  return cls;
}

export async function createClass(database: SQLiteDatabase, rawName: string): Promise<ClassInfo> {
  const session = await readSession(database);
  if (session.auth_mode !== 'member' || session.active_user_id === null) {
    throw new Error('Sınıf oluşturmak için önce hesabınla giriş yapmalısın.');
  }

  const cleanName = rawName.trim();
  if (cleanName.length < 2 || cleanName.length > 32) {
    throw new Error('Sınıf adı 2 ile 32 karakter arasında olmalı.');
  }

  let code = generateClassCode();
  for (let i = 0; i < 6; i++) {
    const taken = await database.getFirstAsync<{ code: string }>('SELECT code FROM classes WHERE code = ?', code);
    if (!taken) break;
    code = generateClassCode();
  }

  await database.runAsync(
    'INSERT INTO classes (code, name, created_at) VALUES (?, ?, ?)',
    code,
    cleanName,
    new Date().toISOString(),
  );
  await database.runAsync(
    'UPDATE users SET class_code = ? WHERE id = ?',
    code,
    session.active_user_id,
  );
  return { code, name: cleanName };
}

export async function leaveClass(database: SQLiteDatabase) {
  const session = await readSession(database);
  if (session.auth_mode !== 'member' || session.active_user_id === null) return;
  await database.runAsync('UPDATE users SET class_code = NULL WHERE id = ?', session.active_user_id);
}

export async function awardPoints(
  database: SQLiteDatabase,
  gameId: string,
  points: number,
  reason = 'Oyun puanı',
): Promise<number> {
  if (!GAME_SLUG_RE.test(gameId)) {
    throw new Error('Geçersiz oyun kimliği.');
  }
  const safePoints = Math.round(points);
  if (!Number.isFinite(safePoints) || safePoints <= 0 || safePoints > 5000) {
    throw new Error('Puan 1 ile 5000 arasında olmalı.');
  }

  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  const cleanReason = reason.trim().slice(0, 64) || 'Oyun puanı';

  await database.runAsync(
    'INSERT INTO score_events (owner_key, game_id, points, reason, created_at) VALUES (?, ?, ?, ?, ?)',
    ownerKey,
    gameId,
    safePoints,
    cleanReason,
    new Date().toISOString(),
  );

  if (session.auth_mode === 'member' && session.active_user_id !== null) {
    await database.runAsync(
      'UPDATE users SET points = COALESCE(points, 0) + ? WHERE id = ?',
      safePoints,
      session.active_user_id,
    );
    const updated = await database.getFirstAsync<{ points: number }>(
      'SELECT points FROM users WHERE id = ?',
      session.active_user_id,
    );
    return updated?.points ?? session.user_points + safePoints;
  }

  await database.runAsync(
    'UPDATE preferences SET guest_points = COALESCE(guest_points, 0) + ? WHERE id = 1',
    safePoints,
  );
  return session.user_points + safePoints;
}

export async function readClassLeaderboard(database: SQLiteDatabase): Promise<ClassLeaderboard | null> {
  const session = await readSession(database);
  if (session.auth_mode !== 'member' || !session.class_code || !session.class_name || session.active_user_id === null) {
    return null;
  }

  const rows = await database.getAllAsync<{ id: number; name: string; points: number }>(
    'SELECT id, name, COALESCE(points, 0) AS points FROM users WHERE class_code = ? ORDER BY points DESC, name ASC',
    session.class_code,
  );

  return {
    class_code: session.class_code,
    class_name: session.class_name,
    entries: rows.map((row, index) => ({
      rank: index + 1,
      username: row.name,
      points: row.points,
      is_self: row.id === session.active_user_id,
    })),
  };
}

export async function markDemoCompleted(database: SQLiteDatabase, gameId: string) {
  if (!VALID_GAME_IDS.has(gameId)) throw new Error('Oyun bulunamadı.');
  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  const existing = await database.getFirstAsync<{ game_id: string }>(
    'SELECT game_id FROM completed_demos WHERE owner_key = ? AND game_id = ?',
    ownerKey,
    gameId,
  );
  if (existing) return;

  await database.runAsync(
    'INSERT OR IGNORE INTO completed_demos (owner_key, game_id) VALUES (?, ?)',
    ownerKey,
    gameId,
  );
  await awardPoints(database, gameId, 100, 'Oyun tamamlama');
}

export async function markLessonProgress(database: SQLiteDatabase, lesson: LessonId, state: LessonProgress) {
  if (!isLessonId(lesson) || (state !== 'seen' && state !== 'completed')) throw new Error('Ders bulunamadı.');
  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  const key = 'lesson:' + state + ':' + lesson;
  const existing = await database.getFirstAsync<{ game_id: string }>(
    'SELECT game_id FROM completed_demos WHERE owner_key = ? AND game_id = ?',
    ownerKey,
    key,
  );
  if (existing) return;

  await database.runAsync(
    'INSERT OR IGNORE INTO completed_demos (owner_key, game_id) VALUES (?, ?)',
    ownerKey,
    key,
  );
  if (state === 'completed') {
    await awardPoints(database, lesson, 150, 'Ders tamamlama');
  }
}

export type ConceptMastery = {
  concept: CodingConcept;
  level: SkillLevel;
  streak: number;
  wrong_streak: number;
  correct_count: number;
  wrong_count: number;
};

export type ConceptAttemptResult = ConceptMastery & {
  leveledUp: boolean;
  leveledDown: boolean;
  awardedPoints: number;
  totalPoints: number;
};

function clampSkillLevel(raw: number): SkillLevel {
  if (raw <= 1) return 1;
  if (raw === 2) return 2;
  if (raw === 3) return 3;
  return 4;
}

export const ALL_CODING_CONCEPTS: readonly CodingConcept[] = [
  'donguler_kosullar',
  'degiskenler',
  'tur_donusumu',
  'listeler',
  'fonksiyonlar',
];

export async function readAllConceptMastery(database: SQLiteDatabase): Promise<ConceptMastery[]> {
  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  const rows = await database.getAllAsync<{
    concept: string;
    level: number;
    streak: number;
    wrong_streak: number;
    correct_count: number;
    wrong_count: number;
  }>(
    'SELECT concept, level, streak, wrong_streak, correct_count, wrong_count FROM concept_mastery WHERE owner_key = ?',
    ownerKey,
  );
  const byConcept = new Map(rows.map((r) => [r.concept, r]));
  return ALL_CODING_CONCEPTS.map((concept) => {
    const row = byConcept.get(concept);
    if (!row) {
      return { concept, level: 1, streak: 0, wrong_streak: 0, correct_count: 0, wrong_count: 0 };
    }
    return {
      concept,
      level: clampSkillLevel(row.level),
      streak: row.streak,
      wrong_streak: row.wrong_streak,
      correct_count: row.correct_count,
      wrong_count: row.wrong_count,
    };
  });
}

export async function readConceptMastery(
  database: SQLiteDatabase,
  concept: CodingConcept,
): Promise<ConceptMastery> {
  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  const row = await database.getFirstAsync<{
    level: number;
    streak: number;
    wrong_streak: number;
    correct_count: number;
    wrong_count: number;
  }>(
    'SELECT level, streak, wrong_streak, correct_count, wrong_count FROM concept_mastery WHERE owner_key = ? AND concept = ?',
    ownerKey,
    concept,
  );
  if (!row) {
    return { concept, level: 1, streak: 0, wrong_streak: 0, correct_count: 0, wrong_count: 0 };
  }
  return {
    concept,
    level: clampSkillLevel(row.level),
    streak: row.streak,
    wrong_streak: row.wrong_streak,
    correct_count: row.correct_count,
    wrong_count: row.wrong_count,
  };
}

export async function recordConceptAttempt(
  database: SQLiteDatabase,
  concept: CodingConcept,
  correct: boolean,
  pointsIfCorrect: number,
  reason = 'Kod sorusu',
): Promise<ConceptAttemptResult> {
  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  const current = await readConceptMastery(database, concept);

  let level: SkillLevel = current.level;
  let streak = current.streak;
  let wrongStreak = current.wrong_streak;
  let correctCount = current.correct_count;
  let wrongCount = current.wrong_count;
  let leveledUp = false;
  let leveledDown = false;

  if (correct) {
    correctCount += 1;
    wrongStreak = 0;
    streak += 1;
    if (streak >= 2 && level < 4) {
      level = clampSkillLevel(level + 1);
      streak = 0;
      leveledUp = true;
    }
  } else {
    wrongCount += 1;
    streak = 0;
    wrongStreak += 1;
    if (wrongStreak >= 2 && level > 1) {
      level = clampSkillLevel(level - 1);
      wrongStreak = 0;
      leveledDown = true;
    }
  }

  const now = new Date().toISOString();
  await database.runAsync(
    `INSERT INTO concept_mastery (owner_key, concept, level, streak, wrong_streak, correct_count, wrong_count, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(owner_key, concept) DO UPDATE SET
       level = excluded.level,
       streak = excluded.streak,
       wrong_streak = excluded.wrong_streak,
       correct_count = excluded.correct_count,
       wrong_count = excluded.wrong_count,
       updated_at = excluded.updated_at`,
    ownerKey,
    concept,
    level,
    streak,
    wrongStreak,
    correctCount,
    wrongCount,
    now,
  );

  let awardedPoints = 0;
  let totalPoints = session.user_points;
  if (correct && pointsIfCorrect > 0) {
    const safePoints = Math.min(5000, Math.max(1, Math.round(pointsIfCorrect)));
    totalPoints = await awardPoints(database, 'codebuddy-soru', safePoints, reason);
    awardedPoints = safePoints;
  }

  return {
    concept,
    level,
    streak,
    wrong_streak: wrongStreak,
    correct_count: correctCount,
    wrong_count: wrongCount,
    leveledUp,
    leveledDown,
    awardedPoints,
    totalPoints,
  };
}
