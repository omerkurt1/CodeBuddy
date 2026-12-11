export const lessonIds = ['ilk-kod', 'yem-sayaci', 'dans-dongusu'] as const;
export type LessonId = typeof lessonIds[number];
export type LessonProgress = 'seen' | 'completed';

export function isLessonId(value: unknown): value is LessonId {
  return lessonIds.some((id) => id === value);
}
