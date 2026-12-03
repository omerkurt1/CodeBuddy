import layouts from '../../assets/golf/courses.json' with { type: 'json' };
import { runLessonPython } from './lessonPython.ts';

export const courses = layouts;
export type Course = typeof courses[number];
export type Point = { x: number; y: number };
export type Shot = { power: number; direction: Point };
export type GolfBall = Point & { vx: number; vy: number; moving: boolean; holed: boolean };
export const maxPull = 1.15;
const radius = .115;
const stop = .13;
const drag = 6.6;
const maxSpeed = 9.5;

export const golfLesson = {
  topic: 'Tam güç vuruşu nasıl değişir?',
  intro: 'Topu geriye çekip bırak. Tam güce ulaştığında Buddy bir soru sorar. Yüzde hesabı, o vuruşun hızını değiştirir.',
  examples: ['guc = 100\nbonus = guc * 10 // 100', 'vurus = guc + bonus  # 110', 'vurus = guc - bonus  # 90'],
  captions: [
    '100 birimin %10’u 10 birim. // sonucu aşağı yuvarlayarak tam sayı verir.',
    'Doğru cevapta 10 birim eklenir.',
    'Yanlış cevapta 10 birim eksilir. Soru yalnızca tam güçte açılır.',
  ],
};

export const questions = [
  { prompt: 'Vuruş gücüne %10 ekle.', before: 'bonus = guc * ', after: ' // 100\nvurus = guc + bonus', choices: [5, 10, 20], target: 110 },
  { prompt: '%10 artırılmış gücü tek satırda bul.', before: 'vurus = guc * ', after: ' // 100', choices: [110, 100, 90], target: 110 },
  { prompt: 'Gücü %10 azaltan satırı tamamla.', before: 'vurus = guc - ', after: '', choices: [20, 90, 10], target: 90 },
] as const;

export function golfAnswer(index: number, value?: number) {
  const question = questions[index % questions.length];
  if (value === undefined || !question.choices.some((choice) => choice === value)) return false;
  const result = runLessonPython(`${question.before}${value}${question.after}\nprint(vurus)`, { guc: 100 }, 'print');
  return result.status === 'ran' && result.outputs[0]?.value === question.target;
}

export function golfAim(pull: Point): Shot {
  const length = Math.hypot(pull.x, pull.y);
  return {
    power: Math.min(1, length / maxPull),
    direction: length ? { x: -pull.x / length, y: -pull.y / length } : { x: 0, y: -1 },
  };
}

export const isFullShot = (shot: Shot) => shot.power >= 1;

export function golfStart(course: Course): GolfBall {
  return { x: course.start[0], y: course.start[1], vx: 0, vy: 0, moving: false, holed: false };
}

export function strike(ball: GolfBall, shot: Shot, modifier = 1): GolfBall {
  const speed = shot.power * maxSpeed * modifier;
  return { ...ball, vx: shot.direction.x * speed, vy: shot.direction.y * speed, moving: true };
}

function intersectsWall(course: Course, x: number, y: number) {
  return course.walls.some(([left, top, right, bottom]) =>
    x > left - radius && x < right + radius && y > top - radius && y < bottom + radius);
}

export function advanceGolf(ball: GolfBall, course: Course, seconds: number): GolfBall {
  if (!ball.moving || seconds <= 0) return ball;
  let { x, y, vx, vy } = ball;
  const parts = Math.ceil(seconds * 120);
  const dt = seconds / parts;
  for (let index = 0; index < parts; index++) {
    const nextX = x + vx * dt;
    if (nextX < .62 + radius || nextX > 7.38 - radius || intersectsWall(course, nextX, y)) vx *= -.76;
    else x = nextX;
    const nextY = y + vy * dt;
    if (nextY < .84 + radius || nextY > 9.16 - radius || intersectsWall(course, x, nextY)) vy *= -.76;
    else y = nextY;
    const speed = Math.hypot(vx, vy);
    if (speed < 3.9 && Math.hypot(x - course.hole[0], y - course.hole[1]) < .235) {
      return { x: course.hole[0], y: course.hole[1], moving: false, holed: true, vx: 0, vy: 0 };
    }
    const remaining = speed - drag * dt;
    if (remaining < stop) return { x, y, moving: false, holed: false, vx: 0, vy: 0 };
    vx *= remaining / speed;
    vy *= remaining / speed;
  }
  return { x, y, vx, vy, moving: true, holed: false };
}
