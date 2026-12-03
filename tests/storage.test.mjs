import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import {
  enterGuest,
  initializeDatabase,
  loginMember,
  markDemoCompleted,
  markLessonProgress,
  readSession,
  registerMember,
  saveLastGame,
  saveWelcome,
  logoutSession,
} from '../src/data/storage.ts';

test('SQLite ilk açılışı, misafir/üye oturumlarını ve demo ilerlemesini tutar', async () => {
  const sqlite = new DatabaseSync(':memory:');
  const database = {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, ...parameters) => sqlite.prepare(sql).run(...parameters),
    getFirstAsync: async (sql, ...parameters) => sqlite.prepare(sql).get(...parameters),
    getAllAsync: async (sql, ...parameters) => sqlite.prepare(sql).all(...parameters),
  };

  try {
    await initializeDatabase(database);
    const initial = await readSession(database);
    assert.equal(initial.welcome_seen, 0);
    assert.equal(initial.auth_mode, 'none');
    assert.deepEqual(initial.completed_game_ids, []);

    await saveWelcome(database, true);
    await enterGuest(database);
    await saveLastGame(database, 'kiyi-pusulasi');
    await markDemoCompleted(database, 'kiyi-pusulasi');
    await markLessonProgress(database, 'yem-sayaci', 'seen');

    const guestSession = await readSession(database);
    assert.equal(guestSession.auth_mode, 'guest');
    assert.equal(guestSession.last_game_id, 'kiyi-pusulasi');
    assert.deepEqual(guestSession.completed_game_ids, ['kiyi-pusulasi']);
    assert.deepEqual(guestSession.seen_lesson_ids, ['yem-sayaci']);
    assert.deepEqual(guestSession.completed_lesson_ids, []);
    await markLessonProgress(database, 'yem-sayaci', 'completed');
    await markLessonProgress(database, 'yem-sayaci', 'completed');

    // Misafir üye olduğunda tamamladığı demo yeni üyeye aktarılır.
    await registerMember(database, 'Deniz', 'deniz@ornek.com', '1234');
    const memberSession = await readSession(database);
    assert.equal(memberSession.auth_mode, 'member');
    assert.equal(memberSession.user_name, 'Deniz');
    assert.deepEqual(memberSession.completed_game_ids, ['kiyi-pusulasi']);
    assert.deepEqual(memberSession.seen_lesson_ids, ['yem-sayaci']);
    assert.deepEqual(memberSession.completed_lesson_ids, ['yem-sayaci']);

    // Aynı e-posta ile ikinci kayıt reddedilir.
    await assert.rejects(registerMember(database, 'Deniz 2', 'deniz@ornek.com', '9999'));

    // Geçersiz oyun kimliği reddedilir.
    await assert.rejects(saveLastGame(database, "bilinmeyen'; DROP TABLE preferences; --"));

    await logoutSession(database);
    const loggedOut = await readSession(database);
    assert.equal(loggedOut.auth_mode, 'none');
    assert.equal(loggedOut.user_name, null);
    assert.deepEqual(loggedOut.completed_lesson_ids, []);

    await loginMember(database, 'deniz@ornek.com', '1234');
    const loggedInAgain = await readSession(database);
    assert.equal(loggedInAgain.auth_mode, 'member');
    assert.equal(loggedInAgain.user_name, 'Deniz');
  } finally {
    sqlite.close();
  }
});
