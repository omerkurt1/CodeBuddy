import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceFight, answerFight, canDash, enterChapter, newFight, nextFightWave, specialReward, startWave } from '../src/data/stickFight.ts';

const tick = (state, action) => advanceFight(state, 1 / 60, 0, action);

function wait(state, seconds) {
  for (let i = 0; i < Math.round(seconds * 60); i++) state = tick(state);
  return state;
}

test('three arenas progress independently and their comparison questions grant the right rewards', () => {
  const answers = [['>=', '>'], ['>', '=='], ['<=', '<']];
  for (const seed of [0, 1]) {
    let game = startWave(newFight(seed));
    let boostedHits = 0;
    let chapterClears = 0;
    let slashes = 0;

    for (let i = 0; i < 6000 && !['won', 'lost'].includes(game.phase); i++) {
      if (game.phase === 'chapter') {
        chapterClears++;
        game = enterChapter(game);
        assert.equal(game.chapter, chapterClears);
        assert.equal(game.wave, 1);
        assert.equal(game.health, 4);
      }
      if (game.phase === 'question') {
        const chosen = answerFight(game, answers[game.chapter][game.wave - 1], 1400);
        assert.equal(chosen.phase, 'reward');
        const reward = specialReward(chosen);
        if (game.chapter === 0 && game.wave === 1) {
          const wrong = answerFight(game, '>', 2200);
          assert.equal(wrong.phase, 'round');
          assert.equal(wrong.wave, 2);
          assert.equal(wrong.aura, false);
          assert.deepEqual(wrong.answers, [{ chapter: 0, wave: 1, choice: '>', correct: false, elapsedMs: 2200 }]);
          assert.equal(answerFight(wrong, '>=', 500), wrong);
          assert.equal(nextFightWave({ ...chosen, health: 2 }, 'health').health, 3);
        }
        game = nextFightWave(chosen, reward);
        if (reward === 'sword') assert.equal(game.sword, 3);
        else assert.equal(game.aura, true);
      }
      const target = game.bots.filter((bot) => bot.health > 0)
        .sort((a, b) => Math.abs(a.x - game.x) - Math.abs(b.x - game.x))[0];
      const gap = target ? target.x - game.x : 0;
      const previous = game;
      const slash = game.sword > 0 && Math.abs(gap) > 0 && Math.abs(gap) <= 92;
      game = advanceFight(game, 1 / 60, !slash && Math.abs(gap) > 62 ? Math.sign(gap) : 0,
        slash ? 'slash' : Math.abs(gap) > 0 && Math.abs(gap) < 67 ? 'kick' : undefined);
      if (previous.aura && !game.aura) {
        assert.equal(game.defeated, previous.defeated + 1);
        boostedHits++;
      }
      if (game.sword < previous.sword) slashes++;
    }

    assert.equal(game.phase, 'won', JSON.stringify({ chapter: game.chapter, wave: game.wave, defeated: game.defeated }));
    assert.equal(game.defeated, 37);
    assert.equal(chapterClears, 2);
    assert.equal(boostedHits, 4);
    assert.equal(slashes, 6);
    assert.equal(game.answers.length, 6);
    assert(game.answers.every((answer) => answer.correct && answer.elapsedMs === 1400));
    const retry = enterChapter({ ...game, phase: 'lost' });
    assert.equal(retry.answers.length, 4);
    assert(retry.answers.every((answer) => answer.chapter < retry.chapter));
  }
});

test('three immediate dashes lock stamina until full, but a partial bar can be reused', () => {
  const ready = { ...newFight(), phase: 'fight', health: 50 };
  const partial = wait(tick(wait(tick(ready, 'dash'), .32), 'dash'), .55);
  assert.equal(partial.stamina, 1);
  assert.equal(canDash(partial), true);

  const empty = tick(partial, 'dash');
  assert.equal(empty.stamina, 0);
  assert.equal(empty.dashLocked, true);
  const recoveredOne = wait(empty, 2.5);
  assert(recoveredOne.stamina >= 1 && recoveredOne.stamina < 3);
  assert.equal(canDash(recoveredOne), false);
  assert.equal(tick(recoveredOne, 'dash').move, null);
  const full = wait(recoveredOne, 2);
  assert.equal(canDash(full), true);
  assert.equal(tick(full, 'dash').stamina, 2);
});

test('armed punches and kicks use sword charges, dashing keeps the blade, and a broken sword returns to unarmed attacks', () => {
  let game = { ...newFight(), chapter: 1, phase: 'fight', sword: 3, health: 50 };
  game = tick(game, 'dash');
  assert.equal(game.move.kind, 'dash');
  assert.equal(game.sword, 3);
  game = wait(game, .34);
  for (const [i, action] of ['punch', 'kick', 'slash'].entries()) {
    game = tick(game, action);
    assert.equal(game.move.kind, 'slash');
    assert.equal(game.sword, 2 - i);
    assert.equal(game.move.variation, i);
    assert.equal(tick(game, 'dash').move.kind, 'slash');
    game = wait(game, .69);
  }
  assert(game.swordBroken > 0 && game.clock >= game.swordBroken);
  assert.equal(tick(game, 'slash').move, null);
  assert.equal(tick(game, 'punch').move.kind, 'punch');
  assert.equal(tick(game, 'kick').move.kind, 'kick');
});

test('later chapter bots run in from beyond either arena edge', () => {
  for (const chapter of [1, 2]) {
    for (const seed of [0, 1]) {
      let game = { ...newFight(seed), chapter, phase: 'fight' };
      while (!game.bots.length) game = tick(game);
      const initial = game.bots[0];
      assert(initial.x < 0 || initial.x > 640);
      game = wait(game, .25);
      const approaching = game.bots[0];
      assert(approaching.x > initial.x && approaching.x < 0 || approaching.x < initial.x && approaching.x > 640);
      game = wait(game, .9);
      assert(game.bots[0].x > 0 && game.bots[0].x < 640);
    }
  }
});

test('the second kick only launches an opponent on contact and sends it back smoothly', () => {
  const ready = { ...newFight(), phase: 'fight', spawned: 1, kicks: 1 };
  const bot = { id: 0, x: 370, side: -1, health: 3, windup: 0, wait: 1, hurt: 0, fallen: 0, recoil: null };
  const missed = wait(tick({ ...ready, bots: [{ ...bot, x: 590 }] }, 'kick'), .25);
  assert.equal(missed.bots[0].recoil, null);
  const landed = wait(tick({ ...ready, bots: [bot] }, 'kick'), .25);
  const struck = landed.bots[0];
  assert.equal(struck.health, 1);
  assert.equal(struck.recoil.lift, .12);
  assert.equal(struck.recoil.to - struck.recoil.from, 77);
  assert(struck.x >= struck.recoil.from && struck.x < struck.recoil.to);
  assert(wait(landed, .23).bots[0].x > struck.x);
});
