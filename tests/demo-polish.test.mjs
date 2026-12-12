import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newRace, advanceDrag, dragQuestion, answerDrag, dragCarIds, dragCars, rpm, shift } from '../src/data/dragRace.ts';
import { newDuckRun, advanceDuck, routes, requestJump, requestSlide } from '../src/data/bulutParkuru.ts';
import { newFight, advanceFight, botProfiles } from '../src/data/stickFight.ts';

test('automatic cars shift and displayed RPM follows a change without snapping', () => {
  const before = { ...newRace('automatic'), phase: 'race', speed: 59, revs: 7400 };
  const after = advanceDrag(before, .016, true, 0);
  assert.equal(after.gear, 2);
  assert.ok(Math.abs(rpm(after) - 7400) < 450);
});

test('a full Python statement explains and applies the nitro gain', () => {
  const race = { ...newRace(), phase: 'question', speed: 82.4 };
  const question = dragQuestion(0, race.speed);
  assert.equal(question.target, 97);
  assert.equal(answerDrag(race, 0, 'hiz = nitro').speed, race.speed);
  assert.equal(answerDrag(race, 0, 'hiz = hiz + nitro').speed, 97.4);
});

test('each parkour has its own layout and an unearned star stays uncollected', () => {
  assert.equal(routes.length, 3);
  for (const [index, route] of routes.entries()) {
    const star = route.stars[0];
    const state = { ...newDuckRun(index), phase: 'run', x: star.x - .5, feet: star.y + 15, grounded: false };
    assert.deepEqual(advanceDuck({ ...state, feet: star.y + 82 }, .005).stars, []);
    assert.deepEqual(advanceDuck(state, .005).stars, [star.id]);
  }
});

test('each parkour can be cleared, with an optional platform in the forest', () => {
  for (const [index, route] of routes.entries()) {
    let game = { ...newDuckRun(index), phase: 'run' };
    const moves = [
      ...route.obstacles.filter((obstacle) => obstacle.kind !== 'stomper')
        .map((obstacle) => [obstacle.x - 30, obstacle.kind === 'gate' ? requestSlide : requestJump]),
      ...route.islands.slice(0, -1).map((island) => [island[1] - 18, requestJump]),
    ].sort(([a], [b]) => a - b);
    for (let frame = 0; frame < 2600 && game.phase === 'run'; frame++) {
      if (game.x >= moves[0]?.[0]) game = moves.shift()[1](game);
      game = advanceDuck(game, .008);
    }
    assert.equal(game.phase, 'won', route.name);
    assert.equal(game.stars.length, route.stars.length - (route.ledge ? 1 : 0), route.name);
  }

  const [left, right, top] = routes[1].ledge;
  const approach = { ...newDuckRun(1), phase: 'run', x: left - 50, feet: 211 };
  const landed = advanceDuck(requestJump(approach), .65);
  assert.equal(landed.feet, top);
  assert.equal(landed.grounded, true);
  const beyond = advanceDuck(landed, (right - landed.x) / 162);
  assert.ok(beyond.stars.includes(routes[1].stars.at(-1).id));
});

test('garage includes five choices with distinct tuning and automatic or manual shifts', () => {
  assert.equal(dragCarIds.length, 5);
  for (const id of dragCarIds) {
    const race = newRace(dragCars[id].transmission, id);
    assert.equal(race.car, id);
    assert.equal(race.transmission, dragCars[id].transmission);
  }
  const sedan = { ...newRace('manual', 'sedan'), phase: 'race', revs: 5700 };
  const formula = { ...newRace('manual', 'formula'), phase: 'race', revs: 5700 };
  assert.equal(shift(sedan, 1, true).message, 'Tam zamanında!');
  assert.equal(shift(formula, 1, true).message, 'Erken vites');
  const future = { ...newRace('automatic', 'future'), phase: 'race' };
  const hatchback = { ...newRace('automatic'), phase: 'race' };
  assert.ok(advanceDrag(future, .05, true, 0).speed > advanceDrag(hatchback, .05, true, 0).speed);
});

test('later chapters spawn visually and mechanically distinct opponents', () => {
  assert.ok(botProfiles.guard.windup > botProfiles.brawler.windup);
  const kinds = [0, 1, 2].map(chapter => advanceFight({ ...newFight(), chapter, phase: 'fight' }, .2, 0).bots[0].kind);
  assert.deepEqual(kinds, ['brawler', 'guard', 'swordsman']);
});


test('a guard blocks a light punch while braced and takes damage during recovery', () => {
  const guard = {
    id: 0, kind: 'guard', combo: 0, x: 362, side: -1, health: 2,
    windup: 0, wait: 0, hurt: 0, fallen: 0, recoil: null,
  };
  function landPunch(wait) {
    let fight = { ...newFight(), chapter: 1, phase: 'fight', spawned: 1, bots: [{ ...guard, wait }] };
    for (let frame = 0; frame < 11 && !fight.burst; frame++) {
      fight = advanceFight(fight, 1 / 60, 0, frame === 0 ? 'punch' : undefined);
    }
    return fight;
  }
  const blocked = landPunch(0);
  assert.equal(blocked.burst?.blocked, true);
  assert.equal(blocked.bots[0].health, 2);
  assert.equal(landPunch(.8).bots[0].health, 1);
});
