import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceDuck, finishX, islands, newDuckRun, obstacles, requestJump, requestSlide, reviveDuck } from '../src/data/bulutParkuru.ts';

test('jumps and slides clear every obstacle and gap and can reach the finish without a question', () => {
  let state = { ...newDuckRun(), phase: 'run' };
  const moves = [
    ...obstacles.map((item) => [item.x - 30, item.kind === 'gate' ? requestSlide : requestJump]),
    ...islands.slice(0, -1).map((item) => [item[1] - 18, requestJump]),
  ].sort(([a], [b]) => a - b);
  for (let step = 0; step < 2500 && state.phase === 'run'; step++) {
    if (state.x >= moves[0]?.[0]) state = moves.shift()[1](state);
    state = advanceDuck(state, .008);
  }
  assert.equal(state.phase, 'won');
  assert.equal(state.x, finishX);
  assert.equal(state.spent, false);
  assert.ok(state.stars.length >= 6);
});

test('a crash pauses once and real type conversion returns to a safe point', () => {
  const crashed = advanceDuck({ ...newDuckRun(), phase: 'run', stars: [0] }, 4);
  assert.equal(crashed.phase, 'question');
  assert.equal(advanceDuck(crashed, 10), crashed);
  assert.equal(reviveDuck(crashed, 'str').phase, 'lost');
  const retry = reviveDuck(crashed, 'int');
  assert.equal(retry.phase, 'revive');
  assert.ok(retry.x < crashed.x - 100);
  assert.deepEqual(retry.stars, [0]);
  const started = advanceDuck(retry, 1.5);
  assert.equal(started.phase, 'run');
  assert.equal(advanceDuck(started, 4).phase, 'lost');
});

test('a low gate requires the smaller slide hitbox and ice extends the slide', () => {
  const gate = obstacles.find((item) => item.kind === 'gate');
  const approaching = { ...newDuckRun(), phase: 'run', x: gate.x - 30 };
  assert.equal(advanceDuck(approaching, .5).phase, 'question');
  assert.equal(advanceDuck(requestSlide(approaching), .5).phase, 'run');
  const descending = requestSlide({ ...approaching, grounded: false, feet: approaching.feet - 8, vy: 110 });
  assert.equal(descending.slide, 0);
  assert.ok(advanceDuck(descending, .1).slide > 0);
  assert.ok(requestSlide({ ...approaching, route: 2 }).slide > requestSlide(approaching).slide);
});
