import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceDrag, answerDrag, distance, newRace, nitroGain, rpm, shift, startRace } from '../src/data/dragRace.ts';

test('throttle and well-timed shifts beat the rival, with one real Python warning before the Python check', () => {
  let race = advanceDrag(startRace(newRace()), 3, false, 0);
  assert.equal(race.phase, 'race');
  assert.equal(advanceDrag(race, .2, false, 0).speed, 0);
  assert.equal(shift(race, 1, true).message, 'Erken vites');
  let events = 0;
  for (let step = 0; step < 2000 && race.phase !== 'finish'; step++) {
    if (race.phase === 'question') {
      events++;
      assert.ok(race.x > distance / 2);
      assert.equal(race.questionTime, 10);
      const slow = advanceDrag(race, 1, true, 0);
      assert.equal(slow.rivalX, race.rivalX);
      assert.equal(slow.sceneX, race.sceneX);
      assert.equal(slow.x, race.x);
      assert.equal(slow.elapsed, race.elapsed);
      assert.equal(answerDrag(race, 0, 'hiz = hiz - nitro').speed, race.speed);
      assert.equal(advanceDrag(race, 11, true, 0).phase, 'race');
      const boosted = answerDrag(race, 0, 'hiz = hiz + nitro');
      assert.equal(boosted.speed - race.speed, nitroGain);
      assert.equal(answerDrag(boosted, 0, 'hiz = hiz + nitro'), boosted);
      race = boosted;
    }
    if (race.gear < 5 && rpm(race) >= 6200 && !race.nitro) race = shift(race, 1, true);
    race = advanceDrag(race, .02, true, 0);
  }
  assert.equal(events, 1);
  assert.equal(race.phase, 'finish');
  assert.equal(race.won, true);
  assert.equal(race.x, distance);
});
