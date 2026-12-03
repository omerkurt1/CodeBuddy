import type { SQLiteDatabase } from 'expo-sqlite';
import { isLessonId, type LessonId, type LessonProgress } from './lessonIds.ts';

export type AuthMode = 'none' | 'guest' | 'member';

export type Session = {
  welcome_seen: number;
  last_game_id: string | null;
  auth_mode: AuthMode;
  active_user_id: number | null;
  user_name: string | null;
  user_email: string | null;
  completed_game_ids: string[];
  seen_lesson_ids: LessonId[];
  completed_lesson_ids: LessonId[];
};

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
]);

function ownerKeyFor(authMode: AuthMode, userId: number | null) {
  if (authMode === 'member' && userId !== null) return `member:${userId}`;
  return 'guest';
}

export async function initializeDatabase(database: SQLiteDatabase) {
  await database.execAsync(`
    CREATE TABLE IF NOT EXISTS preferences (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      welcome_seen INTEGER NOT NULL DEFAULT 0 CHECK (welcome_seen IN (0, 1)),
      last_game_id TEXT
    );
    INSERT OR IGNORE INTO preferences (id) VALUES (1);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS completed_demos (
      owner_key TEXT NOT NULL,
      game_id TEXT NOT NULL,
      PRIMARY KEY (owner_key, game_id)
    );
  `);

  // Eski veritabanlarından güvenli geçiş için eksik sütunları kontrol et.
  const columns = await database.getAllAsync<{ name: string }>('PRAGMA table_info(preferences)');
  const columnNames = new Set(columns.map((column) => column.name));
  if (!columnNames.has('auth_mode')) {
    await database.execAsync(
      "ALTER TABLE preferences ADD COLUMN auth_mode TEXT NOT NULL DEFAULT 'none'",
    );
  }
  if (!columnNames.has('active_user_id')) {
    await database.execAsync(
      'ALTER TABLE preferences ADD COLUMN active_user_id INTEGER',
    );
  }
}

export async function readSession(database: SQLiteDatabase): Promise<Session> {
  const row = await database.getFirstAsync<{
    welcome_seen: number;
    last_game_id: string | null;
    auth_mode: string | null;
    active_user_id: number | null;
    user_name: string | null;
    user_email: string | null;
  }>(`
    SELECT
      p.welcome_seen,
      p.last_game_id,
      COALESCE(p.auth_mode, 'none') AS auth_mode,
      p.active_user_id,
      u.name AS user_name,
      u.email AS user_email
    FROM preferences p
    LEFT JOIN users u ON u.id = p.active_user_id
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
    user_email: authMode === 'member' ? row.user_email : null,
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
  name: string,
  email: string,
  password: string,
) {
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPassword = password.trim();

  if (cleanName.length < 2) throw new Error('Lütfen en az 2 harfli bir ad yaz.');
  if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
    throw new Error('Geçerli bir e-posta adresi yaz.');
  }
  if (cleanPassword.length < 4) {
    throw new Error('Şifre en az 4 karakter olmalı.');
  }

  const existing = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM users WHERE email = ?',
    cleanEmail,
  );
  if (existing) {
    throw new Error('Bu e-posta adresi zaten kayıtlı. Giriş yapmayı deneyebilirsin.');
  }

  await database.runAsync(
    'INSERT INTO users (name, email, password, created_at) VALUES (?, ?, ?, ?)',
    cleanName,
    cleanEmail,
    cleanPassword,
    new Date().toISOString(),
  );

  const created = await database.getFirstAsync<{ id: number }>(
    'SELECT id FROM users WHERE email = ?',
    cleanEmail,
  );
  if (!created) throw new Error('Üyelik kaydı oluşturulamadı.');

  // Misafirken tamamlanan demo oyunları yeni üyeye aktar.
  await database.runAsync(
    "INSERT OR IGNORE INTO completed_demos (owner_key, game_id) SELECT ?, game_id FROM completed_demos WHERE owner_key = 'guest'",
    `member:${created.id}`,
  );
  await database.runAsync("DELETE FROM completed_demos WHERE owner_key = 'guest'");

  await database.runAsync(
    "UPDATE preferences SET welcome_seen = 1, auth_mode = 'member', active_user_id = ? WHERE id = 1",
    created.id,
  );
}

export async function loginMember(
  database: SQLiteDatabase,
  email: string,
  password: string,
) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPassword = password.trim();

  if (!cleanEmail || !cleanPassword) {
    throw new Error('E-posta ve şifre alanlarını doldur.');
  }

  const user = await database.getFirstAsync<{ id: number; password: string }>(
    'SELECT id, password FROM users WHERE email = ?',
    cleanEmail,
  );
  if (!user || user.password !== cleanPassword) {
    throw new Error('E-posta veya şifre hatalı görünüyor.');
  }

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

export async function markDemoCompleted(database: SQLiteDatabase, gameId: string) {
  if (!VALID_GAME_IDS.has(gameId)) throw new Error('Oyun bulunamadı.');
  const session = await readSession(database);
  const ownerKey = ownerKeyFor(session.auth_mode, session.active_user_id);
  await database.runAsync(
    'INSERT OR IGNORE INTO completed_demos (owner_key, game_id) VALUES (?, ?)',
    ownerKey,
    gameId,
  );
}

export async function markLessonProgress(database: SQLiteDatabase, lesson: LessonId, state: LessonProgress) {
  if (!isLessonId(lesson) || (state !== 'seen' && state !== 'completed')) throw new Error('Ders bulunamadı.');
  const session = await readSession(database);
  await database.runAsync(
    'INSERT OR IGNORE INTO completed_demos (owner_key, game_id) VALUES (?, ?)',
    ownerKeyFor(session.auth_mode, session.active_user_id),
    'lesson:' + state + ':' + lesson,
  );
}
