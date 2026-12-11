import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import {
  applyCargoBoostReward,
  applyCargoRescueResult,
  applyCargoWarmupBonus,
  formatCargoLiveCode,
  newPaperRoute,
  startPaperRoute,
} from '../src/data/cargo.ts';
import {
  evaluateCodingQuestion,
  levelMeta,
  parseDifficulty,
  pickQuestionByIndex,
  pickQuestionForDifficulty,
  pickQuestionForLevel,
  QUESTION_BANK,
} from '../src/data/questionBank.ts';
import {
  initializeDatabase,
  readAllConceptMastery,
  readConceptMastery,
  recordConceptAttempt,
  registerMember,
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

test('4 seviyeli soru bankasi tum seviyelerde dogru ve yanlis cevaplari ayirt eder', () => {
  // Seviye 1 (Oku & Tahmin Et)
  const q1 = pickQuestionForLevel('donguler_kosullar', 1);
  assert.equal(q1.id, 'dk-l1-1');
  assert.equal(evaluateCodingQuestion(q1, 'At!').correct, true);
  assert.equal(evaluateCodingQuestion(q1, 'Pas gec').correct, false);

  // Seviye 2 (Boslugu Doldur)
  const q2 = pickQuestionForLevel('donguler_kosullar', 2);
  assert.equal(q2.id, 'dk-l2-1');
  assert.equal(evaluateCodingQuestion(q2, 'if').correct, true);
  assert.equal(evaluateCodingQuestion(q2, 'for').correct, false);

  // Seviye 3 (Hatayi Bul - gercek Python kontrolu)
  const q3 = pickQuestionForLevel('donguler_kosullar', 3);
  assert.equal(q3.id, 'dk-l3-1');
  assert.equal(evaluateCodingQuestion(q3, q3.code).correct, false);
  assert.equal(evaluateCodingQuestion(q3, q3.pythonCheck.solution).correct, true);

  const q3b = QUESTION_BANK.find((q) => q.id === 'dk-l3-2');
  assert.ok(q3b);
  assert.equal(evaluateCodingQuestion(q3b, q3b.code).correct, false);
  assert.equal(evaluateCodingQuestion(q3b, q3b.pythonCheck.solution).correct, true);

  // Seviye 4 (Kendin Yaz - gercek Python kontrolu)
  const q4 = pickQuestionForLevel('donguler_kosullar', 4);
  assert.equal(q4.id, 'dk-l4-1');
  assert.equal(evaluateCodingQuestion(q4, q4.code).correct, false);
  assert.equal(evaluateCodingQuestion(q4, q4.pythonCheck.solution).correct, true);

  const q4b = QUESTION_BANK.find((q) => q.id === 'dk-l4-2');
  assert.ok(q4b);
  assert.equal(evaluateCodingQuestion(q4b, q4b.code).correct, false);
  assert.equal(evaluateCodingQuestion(q4b, q4b.pythonCheck.solution).correct, true);
});

test('SQLite concept_mastery 2 dogruda seviye atlar, 2 yanlista seviye dusurur ve seviyeli puan verir', async () => {
  const { sqlite, database } = openMemoryDb();
  try {
    await initializeDatabase(database);
    await registerMember(database, 'pilot_ogrenci', 'kod1234');

    const initial = await readConceptMastery(database, 'donguler_kosullar');
    assert.equal(initial.level, 1);
    assert.equal(initial.streak, 0);

    // Lv.1 -> 20 puan
    const a1 = await recordConceptAttempt(database, 'donguler_kosullar', true, levelMeta(1).points);
    assert.equal(a1.level, 1);
    assert.equal(a1.streak, 1);
    assert.equal(a1.leveledUp, false);
    assert.equal(a1.totalPoints, 20);

    // 2. ardisik dogru -> Lv.2'ye yukselir (+20 p)
    const a2 = await recordConceptAttempt(database, 'donguler_kosullar', true, levelMeta(1).points);
    assert.equal(a2.level, 2);
    assert.equal(a2.streak, 0);
    assert.equal(a2.leveledUp, true);
    assert.equal(a2.totalPoints, 40);

    // 2 ardisik yanlis -> Lv.1'e duser
    const w1 = await recordConceptAttempt(database, 'donguler_kosullar', false, 0);
    assert.equal(w1.level, 2);
    assert.equal(w1.wrong_streak, 1);
    const w2 = await recordConceptAttempt(database, 'donguler_kosullar', false, 0);
    assert.equal(w2.level, 1);
    assert.equal(w2.leveledDown, true);
    assert.equal(w2.totalPoints, 40);

    const allMastery = await readAllConceptMastery(database);
    assert.equal(allMastery.length, 5);
    const dk = allMastery.find((m) => m.concept === 'donguler_kosullar');
    assert.ok(dk);
    assert.equal(dk.level, 1);
    assert.equal(dk.correct_count, 2);
    assert.equal(dk.wrong_count, 2);
  } finally {
    sqlite.close();
  }
});

test('Mahalle Kargo hazirlik/boost/kurtarma odulleri ve canli kod formati duzgun calisir', () => {
  const ready = startPaperRoute(newPaperRoute());
  const warmup = applyCargoWarmupBonus(ready);
  assert.equal(warmup.score, 50);
  assert.ok(warmup.bike.boostTimer >= 1.8);

  const boosted = applyCargoBoostReward(warmup, true);
  assert.equal(boosted.score, 200);
  assert.ok(boosted.timeLeft > ready.timeLeft);

  const liveLv1 = formatCargoLiveCode('deliver', { ...boosted, delivered: 3 }, 1);
  assert.equal(liveLv1.code, 'teslimat = 3');

  const liveLv3 = formatCargoLiveCode('deliver', { ...boosted, delivered: 3 }, 3);
  assert.equal(liveLv3.code, 'if kutu == "bos": teslimat = 3');

  // Kolay sadece Lv.1, Orta sadece Lv.2, Zor Lv.3-4 secer
  assert.equal(parseDifficulty(undefined), 'kolay');
  for (const concept of ['donguler_kosullar', 'degiskenler', 'tur_donusumu', 'listeler']) {
    const kolayQ = pickQuestionByIndex(concept, 'kolay', 0);
    const ortaQ = pickQuestionByIndex(concept, 'orta', 0);
    const zorQ = pickQuestionByIndex(concept, 'zor', 0);
    assert.equal(kolayQ.level, 1);
    assert.equal(ortaQ.level, 2);
    assert.ok(zorQ.level === 3 || zorQ.level === 4);
    assert.equal(evaluateCodingQuestion(kolayQ, kolayQ.answer).correct, true);
    assert.equal(evaluateCodingQuestion(ortaQ, ortaQ.answer).correct, true);
    const hardQuestions = QUESTION_BANK.filter((q) => q.concept === concept && (q.level === 3 || q.level === 4));
    assert.ok(hardQuestions.length >= 4);
    for (const hq of hardQuestions) {
      assert.equal(evaluateCodingQuestion(hq, hq.code).correct, false);
      assert.equal(evaluateCodingQuestion(hq, hq.pythonCheck.solution).correct, true);
    }
  }

  const paused = { ...boosted, phase: 'question', hearts: 0, timeLeft: 0 };
  const rescued = applyCargoRescueResult(paused, true);
  assert.equal(rescued.phase, 'run');
  assert.equal(rescued.hearts, 1);
});

test('1. yanlis denemede cevap ifsa edilmez, fill tanisi ve debug failedCase uretilir', () => {
  // Predict sorusunda hintMessage dogru cevabi icermemeli
  const q1 = pickQuestionForLevel('donguler_kosullar', 1);
  const wrongPredict = evaluateCodingQuestion(q1, 'Pas gec');
  assert.equal(wrongPredict.correct, false);
  assert.ok(wrongPredict.hintMessage);
  assert.equal(wrongPredict.hintMessage.includes('At!'), false);

  // Fill sorusunda '=' yerine '==' yazilmadiginda ozel tani mesaji donmeli
  const q2Eq = QUESTION_BANK.find((q) => q.id === 'dk-l2-3');
  assert.ok(q2Eq);
  const wrongEq = evaluateCodingQuestion(q2Eq, '=');
  assert.equal(wrongEq.correct, false);
  assert.ok(wrongEq.hintMessage?.includes('çift işaret'));
  assert.equal(wrongEq.hintMessage?.includes('Doğru parça'), false);

  // Debug sorusunda basarisiz test durumu yapilandirilmis failedCase dondurmeli
  const q3 = pickQuestionForLevel('donguler_kosullar', 3);
  const wrongDebug = evaluateCodingQuestion(q3, q3.code);
  assert.equal(wrongDebug.correct, false);
  assert.ok(wrongDebug.failedCase);
  assert.equal(wrongDebug.failedCase.expected, 'at');
  assert.equal(wrongDebug.failedCase.actual, 'gec');
});
