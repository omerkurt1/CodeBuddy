import assert from 'node:assert/strict';
import test from 'node:test';
import {
  answerCargoQuestion,
  findLockTarget,
  newPaperRoute,
  startPaperRoute,
  stepPaperRoute,
  throwPaper,
} from '../src/data/cargo.ts';

const idle = { throttle: false, brake: false, left: false, right: false, drift: false };

test('bike accelerates, drifts to charge turbo boost, and triggers boost on release', () => {
  let state = startPaperRoute(newPaperRoute());
  assert.equal(state.phase, 'run');
  assert.equal(state.mailboxes.length, 7);

  // Accelerate straight up to cruising speed
  for (let i = 0; i < 30; i++) {
    state = stepPaperRoute(state, { ...idle, throttle: true }, 0.04);
  }
  assert.ok(state.bike.speed > 18);

  // Hold drift + right steer to kick out slip angle and charge turbo
  for (let i = 0; i < 20; i++) {
    state = stepPaperRoute(state, { ...idle, throttle: true, right: true, drift: true }, 0.04);
  }
  assert.ok(state.bike.drifting || Math.abs(state.bike.slipAngle) > 0.12);
  assert.ok(state.bike.driftCharge >= 0.78);
  assert.ok(state.skids.length > 0);

  // Release drift -> Drift Turbo Boost fires!
  state = stepPaperRoute(state, { ...idle, throttle: true }, 0.04);
  assert.equal(state.driftCount, 1);
  assert.ok(state.bike.boostTimer > 0.5);
  assert.ok(state.score >= 50);
});

test('throwing newspaper locks onto nearby mailbox and delivers on parabolic landing', () => {
  let state = startPaperRoute(newPaperRoute());
  // Ride forward near the first mailbox (Huş Evi at x=50, z=55)
  for (let i = 0; i < 16; i++) {
    state = stepPaperRoute(state, { ...idle, throttle: true }, 0.04);
  }
  const lock = findLockTarget(state);
  assert.ok(lock);

  state = throwPaper(state);
  assert.equal(state.papers.length, 1);
  assert.equal(state.papers[0].targetId, lock.id);

  // Step flight until paper lands in mailbox
  for (let i = 0; i < 30 && state.delivered === 0; i++) {
    state = stepPaperRoute(state, idle, 0.03);
  }
  assert.equal(state.delivered, 1);
  assert.ok(state.score >= 100);
});

test('running out of time opens Python if rescue question and wrong answer ends the round', () => {
  let state = startPaperRoute(newPaperRoute());
  state = { ...state, timeLeft: 0.02 };
  state = stepPaperRoute(state, idle, 0.04);
  assert.equal(state.phase, 'question');

  const rescued = answerCargoQuestion(state, 'if');
  assert.equal(rescued.phase, 'run');
  assert.equal(rescued.life, false);
  assert.ok(rescued.timeLeft >= 25);

  const failed = answerCargoQuestion(state, 'else');
  assert.equal(failed.phase, 'lost');
  assert.equal(failed.wrongAnswer, true);
});
