import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateExercise, exercises } from '../src/data/lessons.ts';
import { runLessonPython } from '../src/data/lessonPython.ts';
import { explainPythonLine } from '../src/data/pythonExplain.ts';
import { launchStarter, lessonLaunchChecks, runLaunchPython } from '../src/data/launch.ts';
import { danceStarter, runDancePython } from '../src/data/dance.ts';

test('the four new exercises distinguish starter bugs, working solutions, and fixed guesses', () => {
  const solutions = {
    'yem-sayaci': 'yem_dok(sayac)',
    'yem-hesabi': 'yem_dok(2 + int(input()))',
    'pizza-listesi': 'pizza_yap(ekstra + ["peynir"])',
    'sushi-fonksiyonu': 'def miktar(n):\n    return n + n\nsushi_hazirla(miktar(kisi))',
  };
  for (const [id, exercise] of Object.entries(exercises)) {
    assert.equal(evaluateExercise(id, exercise.starter).every(({ passed }) => passed), false, id);
    assert.ok(evaluateExercise(id, solutions[id]).every(({ passed }) => passed), id);
    const guess = exercise.command + '(' + JSON.stringify(exercise.cases[0].expected) + ')';
    assert.equal(evaluateExercise(id, guess).every(({ passed }) => passed), false, id);
  }
  assert.equal(evaluateExercise('yem-hesabi', exercises['yem-hesabi'].starter)[0].status, 'runtime');
  assert.equal(evaluateExercise('sushi-fonksiyonu', 'sushi_hazirla(kisi * 2)')[0].needsFunction, true);
});

test('lesson Python preserves supported semantics, reports errors and caps evaluation', () => {
  const run = (source) => runLessonPython(source, {}, 'cikti');
  assert.deepEqual(run('cikti("3" * 2)').outputs, [{ value: '33', line: 1 }]);
  assert.equal(run('cikti(int("3") * 2)').outputs[0].value, 6);
  assert.equal(run('cikti(-3 + (8 - 1))').outputs[0].value, 4);
  assert.equal(run('cikti("3" + 2)').status, 'runtime');
  assert.equal(run('cikti(').status, 'syntax');
  assert.equal(run('  cikti(3)').status, 'syntax');
  assert.equal(run('import os').status, 'unsupported');
  assert.equal(run('def f(x):\n    return f(x)\ncikti(f(1))').status, 'limit');
  assert.equal(run('cikti("3" * 9999999999999)').status, 'limit');
});

test('launch lesson tests both sides of the boundary and dance plays extra repetitions', () => {
  const checks = runLaunchPython(launchStarter, lessonLaunchChecks);
  assert.deepEqual(checks.cases.slice(0, 3).map(({ energy, passed }) => [energy, passed]), [[59, true], [60, false], [61, true]]);
  const extra = runDancePython(danceStarter.replace('range(1)', 'range(4)'));
  assert.equal(extra.status, 'recipe');
  assert.equal(extra.steps.filter((step) => step.command === 'ayak_oyunu').length, 4);
});

test('syntax diagnostics give child-friendly Turkish hints and explainPythonLine translates Python', () => {
  const run = (source) => runLessonPython(source, { x: 1 }, 'cikti');
  assert.match(run('if x == 1\n    cikti(x)').message, /iki nokta \(:\)/);
  assert.match(run('if x = 1:\n    cikti(x)').message, /çift ==/);
  assert.match(run('cikti("merhaba)').message, /tırnak/);
  assert.match(run('If x == 1:\n    cikti(x)').message, /küçük harfle/);
  assert.match(run('cikti(1').message, /parantezi/);

  assert.equal(explainPythonLine('for kutu in kutular:'), 'kutular içindeki her kutu için:');
  assert.equal(explainPythonLine('if sarj >= 80:'), 'eğer sarj büyük veya eşitse 80 ise:');
  assert.equal(explainPythonLine('else:'), 'değilse:');
  assert.equal(explainPythonLine('def porsiyon(adet):'), 'porsiyon adlı komutu tanımla (girdi: adet):');
  assert.equal(explainPythonLine('return adet * 2'), 'adet * 2 sonucunu geri ver');
  assert.equal(explainPythonLine('print("Turbo")'), '"Turbo" değerini ekrana yaz');
  assert.equal(explainPythonLine('hiz = hiz + 15'), 'hiz değerini 15 artır');
});
