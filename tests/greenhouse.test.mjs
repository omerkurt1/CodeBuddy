import assert from 'node:assert/strict';
import { test } from 'node:test';
import { greenhouseRounds, greenhouseStarter, runGreenhousePython } from '../src/data/greenhouse.ts';

const repaired = greenhouseStarter.replace('if su > 0:', 'if su > 0 and nem(bitki) < 2:');

test('watering everything exhausts the tank and selective watering finishes each scenario', () => {
  assert.match(runGreenhousePython(greenhouseStarter, greenhouseRounds[0]).error, /3\. gün domates susuz kaldı/);
  for (const [index, round] of greenhouseRounds.entries()) {
    const result = runGreenhousePython(repaired, round);
    assert.equal(result.success, true);
    assert.equal(result.water, [1, 4, 1][index]);
    const days = result.frames.filter(({ action }) => action === 'day');
    assert.deepEqual(days.map(({ day }) => day), [1, 2, 3]);
    assert.ok(days.every(({ plants }) => plants.every((plant) => !plant.thirsty)));
  }
});

test('the late plant enters the Python list only on day three, and watering updates the sensor', () => {
  const result = runGreenhousePython(repaired, greenhouseRounds[2]);
  const days = result.frames.filter(({ action }) => action === 'day');
  assert.deepEqual(days.map(({ plants }) => plants[2].present), [false, false, true]);
  const watered = result.frames.find(({ target }) => target === 2);
  assert.equal(watered.day, 3);
  assert.equal(watered.plants[2].moisture, 2);
  assert.equal(days.at(-1).plants[2].growth, 3);
});

test('game calls enforce their arguments and Python short-circuits boolean operators', () => {
  assert.equal(runGreenhousePython('sula("bilinmeyen")', greenhouseRounds[0]).line, 1);
  assert.match(runGreenhousePython('gunu_bitir(1)', greenhouseRounds[0]).error, /değer/);
  assert.match(runGreenhousePython('gunu_bitir()', greenhouseRounds[0]).error, /her gün bir kez/);
  const source = `for gun in gunler:
    if 0 and nem("olmayan"):
        sula("olmayan")
    gunu_bitir()`;
  assert.match(runGreenhousePython(source, greenhouseRounds[0]).error, /susuz kaldı/);
});
