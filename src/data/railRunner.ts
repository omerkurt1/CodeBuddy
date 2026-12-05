import { runLessonPython } from './lessonPython.ts';

type Lane = -1 | 0 | 1;
export type TrackItem = { at: number; lane: Lane; kind: 'barrier' | 'train' | 'star' };
const track = (at: number, lane: Lane, kind: TrackItem['kind']): TrackItem => ({ at, lane, kind });
export const sections = [
  [track(2000, 0, 'barrier'), track(2300, -1, 'star'), track(3750, 1, 'train'), track(4250, -1, 'star'), track(5150, 0, 'barrier')],
  [track(1950, -1, 'train'), track(2200, 0, 'star'), track(3550, 1, 'barrier'), track(4000, 0, 'star'), track(5100, -1, 'train')],
  [track(1850, 0, 'train'), track(2200, 1, 'star'), track(3500, -1, 'train'), track(3850, 1, 'star'), track(5000, 0, 'barrier')],
  [track(1850, -1, 'barrier'), track(2250, 1, 'star'), track(3700, 0, 'train'), track(4500, 1, 'star')],
] as const;
export const approach = 1750;
export const sectionDuration = 6400;
export const railWarningDuration = 3000;
export const eventDuration = 12000;
export const jumpDuration = 690;
const feedbackDuration = 1300;
export const answers = ['>', '>=', '=='] as const;
type Answer = typeof answers[number];

export const runnerLesson = {
  topic: 'Makas ne zaman açılır?',
  intro: 'Üç parkur sonra kestirme yolun makasına varacaksın. Kumanda, hızın eşik değere ulaşıp ulaşmadığını kontrol ediyor.',
  examples: ['5 > 5   # False', '5 >= 5  # True', '6 == 5  # False'],
  captions: [
    '> işareti soldaki sayının daha büyük olmasını ister.',
    '>= işareti daha büyük ve eşit değerleri kabul eder.',
    '== işareti iki sayının aynı olup olmadığına bakar.',
  ],
} as const;

export type Runner = {
  section: number; time: number; lane: Lane; jumpAt: number; world: number;
  phase: 'run' | 'warning' | 'event' | 'feedback' | 'crash' | 'finish';
  elapsed: number; score: number; checkpoint: number;
  answer?: Answer; passed?: boolean;
};
export const startRunner = (): Runner => ({
  section: 0, time: 0, lane: 0, jumpAt: -jumpDuration, world: 0, phase: 'run',
  elapsed: 0, score: 0, checkpoint: 0,
});

export function steer(state: Runner, move: 'left' | 'right' | 'jump'): Runner {
  if (state.phase !== 'run' && state.phase !== 'warning') return state;
  if (move === 'jump') return state.time - state.jumpAt < jumpDuration ? state : { ...state, jumpAt: state.time };
  const lane = Math.max(-1, Math.min(1, state.lane + (move === 'left' ? -1 : 1))) as Lane;
  return lane === state.lane ? state : { ...state, lane };
}

export function answerEvent(state: Runner, answer?: Answer): Runner {
  if (state.phase !== 'event') return state;
  const source = answer ? `if hiz ${answer} 5:\n    makasi_ac()` : '';
  const passed = !!answer && [4, 5, 6].every((hiz) => {
    let opened = false;
    const result = runLessonPython(source, { hiz }, 'print', undefined, {
      makasi_ac: () => { opened = true; return null; },
    });
    return result.status === 'ran' && opened === (hiz >= 5);
  });
  return { ...state, phase: 'feedback', elapsed: 0, answer, passed, score: state.score + (passed ? 3 : 0) };
}

export function retrySection(state: Runner): Runner {
  return { ...state, phase: 'run', time: 0, lane: 0, jumpAt: -jumpDuration, score: state.checkpoint };
}

export function advanceRunner(state: Runner, dt: number): Runner {
  if (state.phase === 'warning') {
    const elapsed = state.elapsed + dt;
    const time = state.time + Math.min(dt, railWarningDuration - state.elapsed);
    return { ...state, time, elapsed: elapsed >= railWarningDuration ? 0 : elapsed,
      world: state.world + time - state.time, phase: elapsed >= railWarningDuration ? 'event' : 'warning' };
  }
  if (state.phase === 'event') {
    const next = { ...state, elapsed: state.elapsed + dt, world: state.world + dt * .16 };
    return next.elapsed >= eventDuration ? answerEvent(next) : next;
  }
  if (state.phase === 'feedback') {
    const next = { ...state, elapsed: state.elapsed + dt, world: state.world + dt * .35 };
    return next.elapsed >= feedbackDuration
      ? { ...retrySection(next), section: 3, lane: next.passed ? 1 : 0, checkpoint: next.score }
      : next;
  }
  if (state.phase !== 'run') return state;

  const time = state.time + dt;
  let score = state.score;
  for (const item of sections[state.section]) {
    if (item.lane !== state.lane || item.at <= state.time || item.at > time) continue;
    const air = (item.at - state.jumpAt) / jumpDuration;
    if (item.kind === 'star') {
      score += 1;
    } else if (item.kind === 'train' || air < .16 || air > .88) {
      return { ...state, time: item.at, score, phase: 'crash' };
    }
  }
  const next = { ...state, time, score, world: state.world + dt };
  if (time < (state.section === 3 && state.passed ? 5300 : sectionDuration)) return next;
  if (state.section === 2) return { ...next, phase: 'warning', elapsed: 0 };
  if (state.section === 3) return { ...next, phase: 'finish' };
  return { ...retrySection({ ...next, checkpoint: score }), section: state.section + 1, lane: state.lane };
}
