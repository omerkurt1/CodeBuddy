import assert from 'node:assert/strict';
import { test } from 'node:test';
import { railCourse, railSolution, railStarter, roomOrders, roomSolution, roomStarter, runRail, runRoom } from '../src/data/playground.ts';

test('the room records the wrong piece, and reading the order works on all six requests', () => {
  for (const order of roomOrders) {
    const wrong = runRoom(roomStarter, order);
    assert.equal(wrong.success, false);
    assert.equal(wrong.frames.length, 1);
    assert.equal(wrong.frames[0].correct, false);
    const right = runRoom(roomSolution, order);
    assert.equal(right.success, true);
    assert.deepEqual(right.frames.map((frame) => frame.item), order);
  }
  assert.match(runRoom('yerlestir("toString")', roomOrders[0]).message, /1\. satır/);
  assert.match(runRoom(roomSolution + '\nyerlestir("lamba")', roomOrders[0]).message, /Fazladan/);
});

test('the rail runner loses on a wagon when always jumping and reaches all four finishes with a condition', () => {
  for (let index = 0; index < 4; index++) {
    const course = railCourse(index);
    const wrong = runRail(railStarter, course);
    assert.equal(wrong.success, false);
    assert.equal(wrong.frames.at(-1).obstacle.kind, 'vagon');
    const right = runRail(railSolution, course);
    assert.equal(right.success, true);
    assert.equal(right.frames.length, course.length);
    assert.ok(right.frames.every((frame) => frame.correct));
    assert.ok(right.frames.filter(({ jump }) => !jump).every((frame) => frame.lane === frame.obstacle.open));
  }
  assert.match(runRail('serit_sec("north")', railCourse(0)).message, /1\. satır/);
  assert.match(runRail(railSolution + '\nzipla()', railCourse(0)).message, /Finişten sonra/);
});
