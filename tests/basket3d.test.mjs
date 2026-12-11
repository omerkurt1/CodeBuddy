import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  IDEAL_POWER,
  newBasketMatch,
  resolveBasketCode,
  shootBasket,
  startBasketMatch,
  stepBasket3D,
} from '../src/data/basket3d.ts';

function simulateShot(state, aimX, power) {
  let cur = shootBasket(state, aimX, power);
  for (let i = 0; i < 240 && cur.phase === 'flight'; i++) {
    cur = stepBasket3D(cur, 1 / 60);
  }
  return cur;
}

function advanceThroughTurnEnd(state) {
  let cur = state;
  for (let i = 0; i < 120 && cur.phase === 'turnEnd'; i++) {
    cur = stepBasket3D(cur, 1 / 60);
  }
  return cur;
}

test('3D FPS basket ideal atista swish yapar, zayif veya yanlis atista kacirir', () => {
  const match = startBasketMatch('1p');
  assert.equal(match.phase, 'aim');

  // Merkez + ideal guc -> Swish +2 puan
  const afterIdeal = simulateShot(match, 0, IDEAL_POWER);
  assert.equal(afterIdeal.phase, 'turnEnd');
  assert.equal(afterIdeal.ball.scored, true);
  assert.equal(afterIdeal.ball.swish, true);
  assert.equal(afterIdeal.players[0].score, 2);
  assert.equal(afterIdeal.players[0].swishes, 1);

  // Asiri yan + zayif atis -> kacar
  const afterMiss = simulateShot(startBasketMatch('1p'), 0.95, 0.35);
  assert.equal(afterMiss.phase, 'turnEnd');
  assert.equal(afterMiss.ball.scored, false);
  assert.equal(afterMiss.players[0].score, 0);
});

test('2 kisilik duelloda sira Turuncu ve Mavi arasinda gecer, 3. turda Altin Top 2x verir', () => {
  let m = startBasketMatch('2p');
  assert.equal(m.currentPlayer, 0);
  assert.equal(m.round, 1);

  // Tur 1 & 2 (4 atis)
  for (let turn = 0; turn < 4; turn++) {
    m = simulateShot(m, 0, IDEAL_POWER);
    m = advanceThroughTurnEnd(m);
  }

  // Tur 3 baslangicinda Turuncu icin Altin Top sorusu acilir
  assert.equal(m.round, 3);
  assert.equal(m.currentPlayer, 0);
  assert.equal(m.phase, 'question');

  // Dogru kod -> Altin Top aktif -> Sag Capraz'dan 2 * 2 = 4 puan
  m = resolveBasketCode(m, true);
  assert.equal(m.phase, 'aim');
  assert.equal(m.players[0].goldenActive, true);
  const beforeScore = m.players[0].score;
  m = simulateShot(m, 0, IDEAL_POWER);
  assert.equal(m.players[0].score, beforeScore + 4);
});

test('5. tur sonunda skor esitse ani olum uzatmasina gider, fark varsa mac biter', () => {
  let m = newBasketMatch('2p');
  m = startBasketMatch('2p');
  assert.equal(m.round, 1);

  // 5 tur boyunca her iki oyuncu da isabet bulsun -> skorlar esit kalir -> overtime = true
  for (let i = 0; i < 10; i++) {
    if (m.phase === 'question') m = resolveBasketCode(m, false);
    m = simulateShot(m, 0, IDEAL_POWER);
    m = advanceThroughTurnEnd(m);
  }

  assert.equal(m.overtime, true);
  assert.equal(m.phase, 'aim');
  assert.equal(m.players[0].score, m.players[1].score);

  // Uzatmada Turuncu atsin, Mavi kacirsin -> Turuncu kazanir
  m = simulateShot(m, 0, IDEAL_POWER);
  m = advanceThroughTurnEnd(m);
  m = simulateShot(m, 0.9, 0.35);
  m = advanceThroughTurnEnd(m);
  assert.equal(m.phase, 'finished');
  assert.ok(m.banner.includes('Turuncu'));
});
