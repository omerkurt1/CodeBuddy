import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceRunner, answerEvent, eventDuration, retrySection, sectionDuration, startRunner, steer } from '../src/data/railRunner.ts';

test('the runner collides, can jump a barrier and only sees the event after three full sections', () => {
  const start = startRunner();
  const crashed = advanceRunner(start, 2000);
  assert.equal(crashed.phase, 'crash');
  assert.equal(retrySection(crashed).time, 0);
  const jumped = steer(advanceRunner(start, 1720), 'jump');
  assert.equal(advanceRunner(jumped, 400).phase, 'run');
  const second = advanceRunner(steer(start, 'left'), sectionDuration);
  assert.equal(second.section, 1);
  assert.equal(second.phase, 'run');
  const third = advanceRunner(steer(second, 'right'), sectionDuration);
  assert.equal(third.section, 2);
  assert.equal(third.phase, 'run');
  const warning = advanceRunner(steer(third, 'right'), sectionDuration);
  assert.equal(warning.phase, 'warning');
  assert.equal(steer(warning, 'left').lane, 0);
  assert.equal(advanceRunner(warning, 2999).phase, 'warning');
  const event = advanceRunner(advanceRunner(warning, 2999), 1);
  assert.equal(event.elapsed, 0);
  assert.equal(event.phase, 'event');
  assert.equal(steer(event, 'left'), event);
  assert.ok(advanceRunner(event, 1000).world - event.world < 1000);
  for (const answer of ['>', '>=', '==']) {
    const result = answerEvent(event, answer);
    assert.equal(result.passed, answer === '>=');
    assert.equal(result.score - event.score, answer === '>=' ? 3 : 0);
    assert.equal(answerEvent(result, answer), result);
    const final = advanceRunner(result, 1300);
    assert.equal(final.section, 3);
    assert.equal(advanceRunner(steer(final, 'right'), sectionDuration).phase, 'finish');
  }
  const timedOut = advanceRunner(event, eventDuration);
  assert.equal(timedOut.phase, 'feedback');
  assert.equal(timedOut.passed, false);
  assert.equal(advanceRunner(timedOut, 1300).phase, 'run');
});
