import assert from 'node:assert/strict';
import test from 'node:test';
import { farmRoutine, farmStarter, runFarmPython } from '../src/data/farm.ts';

test('farm reports the missing call, preserves the expected order, and accepts the repaired routine', () => {
  assert.deepEqual(runFarmPython(farmStarter), { status: 'error', line: 3, error: 'parentheses', steps: [] });
  const fixed = farmStarter.replace('koyunu_agila_al', 'koyunu_agila_al()');
  const complete = runFarmPython(fixed);
  assert.equal(complete.status, 'served');
  assert.deepEqual(complete.steps.map(({ command }) => command), farmRoutine);
  assert.equal(runFarmPython(fixed.split('\n').slice(0, -1).join('\n')).status, 'unfinished');
  assert.equal(runFarmPython('inegi_yemlige_gotur()').status, 'recipe');
  assert.equal(runFarmPython('import os').status, 'error');
});
