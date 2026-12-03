import assert from 'node:assert/strict';
import test from 'node:test';
import { danceStarter, runDancePython } from '../src/data/dance.ts';

test('the incorrect loop plays an early finish and the fixed loop performs all four phrases', () => {
  const early = runDancePython(danceStarter);
  assert.equal(early.status, 'recipe');
  assert.deepEqual(early.steps.map(({ command }) => command), ['giris', 'ayak_oyunu', 'final_pozu']);
  assert.deepEqual(runDancePython(danceStarter.replace('ayak_oyunu()', 'ayak_oyunu')), {
    status: 'error', line: 4, error: 'parentheses', steps: [],
  });
  const fixed = danceStarter.replace('range(1)', 'range(2)');
  const result = runDancePython(fixed);
  assert.equal(result.status, 'served');
  assert.deepEqual(result.steps.map(({command, line}) => [command, line]), [
    ['giris', 2], ['ayak_oyunu', 4], ['ayak_oyunu', 4], ['final_pozu', 5],
  ]);
  assert.equal(runDancePython(fixed.replace('range(2)', 'range(1)')).status, 'recipe');
  assert.equal(runDancePython(fixed.replace('range(2)', 'range(10000)')).error, 'limit');
  assert.equal(runDancePython('import os').error, 'unsupported');
});
