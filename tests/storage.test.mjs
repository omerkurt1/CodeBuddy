import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { parseClassQrPayload } from '../src/data/security.ts';
import {
  awardPoints,
  createClass,
  enterGuest,
  initializeDatabase,
  joinClass,
  leaveClass,
  loginMember,
  logoutSession,
  markDemoCompleted,
  markLessonProgress,
  readClassLeaderboard,
  readSession,
  registerMember,
  saveLastGame,
  saveWelcome,
} from '../src/data/storage.ts';

function openMemoryDb() {
  const sqlite = new DatabaseSync(':memory:');
  const database = {
    execAsync: async (sql) => sqlite.exec(sql),
    runAsync: async (sql, ...parameters) => sqlite.prepare(sql).run(...parameters),
    getFirstAsync: async (sql, ...parameters) => sqlite.prepare(sql).get(...parameters),
    getAllAsync: async (sql, ...parameters) => sqlite.prepare(sql).all(...parameters),
  };
  return { sqlite, database };
}

test('SQLite gizlilik odakli PBKDF2 hesap kaydi, misafir aktarimi ve hiz siniri calisir', async () => {
  const { sqlite, database } = openMemoryDb();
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
    await markLessonProgress(database, 'yem-sayaci', 'completed');
    await awardPoints(database, 'mahalle-kargo', 150, 'Drift turu');

    const guestSession = await readSession(database);
    assert.equal(guestSession.auth_mode, 'guest');
    assert.equal(guestSession.user_points, 400); // 100 demo + 150 lesson + 150 game

    // E-posta iceren kullanici adi gizlilik sebebiyle reddedilir.
    await assert.rejects(registerMember(database, 'deniz@ornek.com', 'guclu123'));

    // Misafir ilerlemesi ve puanlar yeni uyeye aktarilir; sifre duz metin saklanmaz.
    await registerMember(database, 'Deniz_5A', 'guclu123');
    const memberSession = await readSession(database);
    assert.equal(memberSession.auth_mode, 'member');
    assert.equal(memberSession.user_name, 'Deniz_5A');
    assert.equal(memberSession.user_email, null);
    assert.equal(memberSession.user_points, 400);
    assert.deepEqual(memberSession.completed_game_ids, ['kiyi-pusulasi']);
    assert.deepEqual(memberSession.completed_lesson_ids, ['yem-sayaci']);

    const dbUser = await database.getFirstAsync(
      'SELECT password, password_hash, email FROM users WHERE username = ?',
      'deniz_5a',
    );
    assert.equal(dbUser.password, '');
    assert.ok(!dbUser.email.includes('@'));
    assert.ok(dbUser.password_hash.startsWith('pbkdf2$100000$'));

    // Ayni oyuncu adi (kucuk/buyuk harf farketmeksizin) reddedilir.
    await assert.rejects(registerMember(database, 'deniz_5a', 'baska123'));

    // Gecersiz oyun kimligi reddedilir.
    await assert.rejects(saveLastGame(database, "bilinmeyen'; DROP TABLE preferences; --"));

    await logoutSession(database);
    const loggedOut = await readSession(database);
    assert.equal(loggedOut.auth_mode, 'none');
    assert.equal(loggedOut.user_name, null);

    // 5 hatali giris denemesinden sonra gecici kilit devreye girer.
    for (let i = 0; i < 5; i++) {
      await assert.rejects(loginMember(database, 'Deniz_5A', 'yanlis'));
    }
    await assert.rejects(loginMember(database, 'Deniz_5A', 'guclu123'), /saniye sonra/);

    // Baska bir hesapla temiz giris dogrulanir.
    await registerMember(database, 'Kapibara_99', 'parola99');
    await logoutSession(database);
    await loginMember(database, 'kapibara_99', 'parola99');
    const reauthed = await readSession(database);
    assert.equal(reauthed.auth_mode, 'member');
    assert.equal(reauthed.user_name, 'Kapibara_99');
  } finally {
    sqlite.close();
  }
});

test('QR payload dogrulayicisi zararsiz sinif kodlarini kabul eder ve enjeksiyonlari reddeder', () => {
  assert.equal(parseClassQrPayload('CODEBUDDY:CLASS:ORMAN5'), 'ORMAN5');
  assert.equal(parseClassQrPayload('codebuddy:class:sahil-6'), 'SAHIL6');
  assert.equal(parseClassQrPayload('orman5'), 'ORMAN5');
  assert.equal(parseClassQrPayload('javascript:alert(1)'), null);
  assert.equal(parseClassQrPayload('<script>alert(1)</script>'), null);
  assert.equal(parseClassQrPayload('https://evil.example/ORMAN5'), null);
  assert.equal(parseClassQrPayload("ORMAN5'; DROP TABLE users;--"), null);
  assert.equal(parseClassQrPayload('ab'), null);
});

test('Sinifa katilma, sinif olusturma ve sinifa izole siralama calisir', async () => {
  const { sqlite, database } = openMemoryDb();
  try {
    await initializeDatabase(database);
    await registerMember(database, 'Yildiz_5A', 'sifre123');
    await awardPoints(database, 'mahalle-kargo', 600, 'Drift ustasi');

    const joined = await joinClass(database, 'CODEBUDDY:CLASS:ORMAN5');
    assert.equal(joined.code, 'ORMAN5');
    assert.equal(joined.name, '5-A Kod Ormanı');

    const board = await readClassLeaderboard(database);
    assert.ok(board);
    assert.equal(board.class_code, 'ORMAN5');
    // ORMAN5 disindaki SAHIL6 ogrencileri siralama listesine sizmaz.
    assert.ok(!board.entries.some((e) => e.username === 'Ada_Sahil'));
    assert.ok(board.entries.some((e) => e.username === 'Yildiz_5A' && e.is_self && e.points === 600));
    assert.equal(board.entries[0].username, 'Atlas_5A');
    assert.equal(board.entries[1].username, 'Yildiz_5A');

    const custom = await createClass(database, '5-C Kodcular');
    assert.equal(custom.name, '5-C Kodcular');
    assert.match(custom.code, /^[A-Z0-9]{6}$/);

    const customBoard = await readClassLeaderboard(database);
    assert.equal(customBoard?.entries.length, 1);
    assert.equal(customBoard?.entries[0].username, 'Yildiz_5A');

    await leaveClass(database);
    assert.equal(await readClassLeaderboard(database), null);
  } finally {
    sqlite.close();
  }
});
