import assert from 'node:assert/strict';
import test from 'node:test';
import { launchStarter, runLaunchPython } from '../src/data/launch.ts';

test('requires clearance exactly from 60 percent and executes both branches', () => {
  const initial = runLaunchPython(launchStarter);
  assert.equal(initial.status, 'check');
  assert.deepEqual(initial.cases.map(({ energy, outcome, passed }) => [energy, outcome, passed]), [
    [40, 'warning', true], [59, 'warning', true], [60, 'warning', false], [85, 'launch', true],
  ]);
  const fixed = runLaunchPython(launchStarter.replace('> 60', '>= 60'));
  assert.equal(fixed.status, 'complete');
  assert.equal(runLaunchPython(launchStarter.replace('enerji > 60', '60 <= enerji')).status, 'complete');
  assert.equal(runLaunchPython(launchStarter.replace('> 60', '>= 59')).status, 'check');
  assert.deepEqual(fixed.cases.map(({ outcome }) => outcome), ['warning', 'warning', 'launch', 'launch']);
});

test('reports syntax, wrong variable and unsupported branches before playback', () => {
  assert.equal(runLaunchPython(launchStarter.replace('> 60', '=> 60')).status, 'error');
  assert.deepEqual(runLaunchPython(launchStarter.replace('enerji', 'yakit')), { status: 'error', line: 2, error: 'condition' });
  assert.deepEqual(runLaunchPython(launchStarter.replace('pil_uyarisi_ver()', 'baska()')), { status: 'error', line: 5, error: 'command' });
  assert.equal(runLaunchPython('import os').status, 'error');
});
