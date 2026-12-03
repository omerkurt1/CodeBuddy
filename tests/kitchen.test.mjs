import assert from 'node:assert/strict';
import test from 'node:test';
import { kitchenLevels, runKitchenPython } from '../src/data/kitchen.ts';

test('pizza points to the missing parentheses and plays all corrected actions', () => {
  const source = kitchenLevels.pizza.starter;
  assert.deepEqual(runKitchenPython('pizza', source), { status: 'error', line: 3, error: 'parentheses', steps: [] });
  const result = runKitchenPython('pizza', source.replace('peynir_ekle', 'peynir_ekle()'));
  assert.equal(result.status, 'served');
  assert.deepEqual(result.steps.map(({ command }) => command), ['sos_sur', 'peynir_ekle', 'sucuk_ekle', 'pisir', 'kutula']);
});

test('sushi requires Python loop syntax and three fillings', () => {
  const source = kitchenLevels.sushi.starter;
  assert.equal(runKitchenPython('sushi', source).status, 'error');
  const colonOnly = source.replace('range(3)', 'range(3):');
  assert.equal(runKitchenPython('sushi', colonOnly).error, 'indentation');
  const fixed = colonOnly.replace('\nsomon_ekle', '\n    somon_ekle');
  const result = runKitchenPython('sushi', fixed);
  assert.equal(result.status, 'served');
  assert.deepEqual(result.steps.map(({ line }) => line), [2, 4, 4, 4, 5, 6]);
  assert.equal(runKitchenPython('sushi', fixed.replace('range(3)', 'range(2)')).status, 'recipe');
  assert.equal(runKitchenPython('sushi', fixed.replace('range(3)', 'range(999999)')).status, 'error');
  assert.equal(runKitchenPython('sushi', fixed.replace('for parca', 'for a, b')).status, 'error');
});

test('wrong order stops at the offending line and unsupported Python never runs', () => {
  assert.deepEqual(runKitchenPython('pizza', 'pisir()'), { status: 'recipe', line: 1, expected: 'sos_sur', steps: [] });
  assert.equal(runKitchenPython('pizza', 'import os').status, 'error');
  assert.equal(runKitchenPython('pizza', 'sos_sur("x")').status, 'error');
  assert.equal(runKitchenPython('pizza', 'sos_sur()').status, 'unfinished');
});
