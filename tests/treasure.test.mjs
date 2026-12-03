import assert from 'node:assert/strict';
import test from 'node:test';
import { starterPython, runTreasurePython } from '../src/data/treasure.ts';

test('the starter program digs once then stops on the rock at the wrong line', () => {
  const run = runTreasurePython(starterPython);
  assert.equal(run.status, 'rock');
  assert.deepEqual(run.moves.map(({ type, line, position, target }) => ({ type, line, position, target })), [
    { type: 'dig', line: 2, position: { x: 1, y: 1 }, target: { x: 1, y: 1 } },
    { type: 'blocked', line: 3, position: { x: 1, y: 1 }, target: { x: 2, y: 1 } },
  ]);
});

test('a corrected direction or a Python loop reaches the chest', () => {
  const loop = "for _ in range(3,):\n    kaz('aşağı',)\nkaz('sağ')\nkaz('sağ')";
  for (const source of [starterPython.replace('kaz("sağ")', 'kaz("aşağı")'), loop]) {
    const run = runTreasurePython(source);
    assert.equal(run.status, 'found');
    assert.equal(run.moves.length, 5);
    assert.deepEqual(run.moves.at(-1).position, { x: 3, y: 3 });
  }
  assert.deepEqual(runTreasurePython(loop).moves.map(({ line }) => line), [2, 2, 2, 3, 4]);
});

test('diagnoses Python syntax, argument count and invalid directions separately', () => {
  const examples = [
    ['kaz("sağ"\n', 'syntax'],
    ['   kaz("sağ")', 'indentation'],
    ['kaz\n', 'parentheses'],
    ['kazz("sağ")\n', 'name'],
    ['kaz()\n', 'arguments'],
    ['kaz("sağ", "sol")\n', 'arguments'],
    ['kaz(2)\n', 'arguments'],
    ['kaz("ileri")\n', 'direction'],
    ['import os\n', 'unsupported'],
    ['for _ in range(999):\n    kaz("aşağı")\n', 'limit'],
  ];
  for (const [source, error] of examples) {
    const run = runTreasurePython(source);
    assert.deepEqual(run, { status: 'error', error, line: 1, moves: [] }, source);
  }
});

test('reports edge, surface, revisiting a tunnel and incomplete routes', () => {
  assert.equal(runTreasurePython('kaz("yukarı")').status, 'edge');
  assert.equal(runTreasurePython('kaz("sağ")').status, 'surface');
  assert.equal(runTreasurePython('kaz("aşağı")\nkaz("aşağı")\nkaz("yukarı")').status, 'tunnel');
  assert.equal(runTreasurePython('').status, 'unfinished');
  assert.deepEqual(runTreasurePython('for _ in range(0):\n    kaz("aşağı")').moves, []);
});
