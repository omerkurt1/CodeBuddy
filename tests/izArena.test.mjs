import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arenaAnswer, columns, newArena, queueTurn, stepArena } from '../src/data/izArena.ts';

test('trails, walls and same-cell collisions use a shared snapshot of the board', () => {
  const fresh = newArena();
  const run = { ...fresh, phase: 'run' };
  const turn = stepArena(queueTurn(run, -1));
  assert.equal(turn.bikes[0].dir, 0);
  assert.equal(turn.bikes[0].y, 11);
  assert.ok(turn.trails.some(({ x, y, id }) => x === 3 && y === 12 && id === 0));

  const ownTrail = { x: 4, y: 12, id: 0, from: 3, to: 1, expires: 3 };
  assert.equal(stepArena({ ...run, trails: [ownTrail] }).phase, 'question');
  assert.equal(stepArena({ ...run, trails: [{ ...ownTrail, expires: 1 }] }).bikes[0].alive, true);
  const crash = stepArena({ ...run, bikes: [{ ...run.bikes[0], x: columns - 1 }, ...run.bikes.slice(1)] });
  assert.equal(crash.phase, 'question');

  const [player, bot, ...rest] = run.bikes;
  const collision = stepArena({ ...run, bikes: [
    { ...player, x: 3, y: 0, dir: 1 }, { ...bot, x: 5, y: 0, dir: 3 }, ...rest,
  ], trails: [{ x: 5, y: 1, id: 2, from: 0, to: 2, expires: 7 }] });
  assert.equal(collision.bikes[0].alive, false);
  assert.equal(collision.bikes[1].alive, false);
});

test('the Python question gives one safe return and keeps eliminated bots out', () => {
  const fresh = newArena();
  const [player, first, second, third] = fresh.bikes;
  const question = { ...fresh, phase: 'question', bikes: [{ ...player, alive: false }, { ...first, alive: false }, second, third] };
  assert.equal(arenaAnswer(question, 'or').phase, 'lost');
  const respawn = arenaAnswer(question, 'and');
  assert.equal(respawn.phase, 'countdown');
  assert.equal(respawn.life, false);
  assert.equal(respawn.bikes[0].alive, true);
  assert.equal(respawn.bikes[1].alive, false);
  const returned = stepArena(stepArena(respawn));
  assert.equal(returned.phase, 'run');
  assert.equal(stepArena(returned).bikes[0].alive, true);
  const last = { ...returned.bikes[0], x: columns - 1, dir: 1 };
  assert.equal(stepArena({ ...returned, bikes: [last, ...returned.bikes.slice(1)] }).phase, 'lost');
});
