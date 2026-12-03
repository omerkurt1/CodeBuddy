import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceGolf, courses, golfAim, golfAnswer, golfStart, isFullShot, maxPull, strike } from '../src/data/golf.ts';

function play(ball, course) {
  for (let i = 0; i < 450 && ball.moving; i++) ball = advanceGolf(ball, course, .01);
  assert.equal(ball.moving, false);
  return ball;
}

test('pulling backwards aims forwards and only saturation triggers a power question', () => {
  assert.equal(isFullShot(golfAim({ x: 0, y: maxPull - .001 })), false);
  const full = golfAim({ x: -2, y: 0 });
  assert.equal(full.direction.x, 1);
  assert.equal(isFullShot(full), true);
  assert.equal(golfAnswer(0, 10), true);
  assert.equal(golfAnswer(1, 110), true);
  assert.equal(golfAnswer(2, 10), true);
  assert.equal(golfAnswer(0, 20), false);
  assert.equal(golfAnswer(0), false);
});

test('the ball drops on a controlled putt, bounces off the blocker and rewards power through the tight gate', () => {
  const straight = courses[0];
  const putt = strike(golfStart(straight), golfAim({ x: 0, y: maxPull * .89 }));
  assert.equal(play(putt, straight).holed, true);

  const bank = courses[1];
  const collision = advanceGolf(strike(golfStart(bank), golfAim({ x: 0, y: maxPull })), bank, .49);
  assert.ok(collision.vy > 0);
  assert.ok(collision.y > 4.75);

  const gate = courses[2];
  const start = golfStart(gate);
  const through = golfAim({ x: start.x - gate.hole[0], y: start.y - gate.hole[1] });
  const rewarded = strike(start, through, 1.1);
  const penalized = strike(start, through, .9);
  assert.ok(Math.abs(Math.hypot(rewarded.vx, rewarded.vy) - 10.45) < 1e-8);
  assert.ok(Math.abs(Math.hypot(penalized.vx, penalized.vy) - 8.55) < 1e-8);
  assert.equal(play(rewarded, gate).holed, true);
  assert.equal(play(penalized, gate).holed, false);
});
