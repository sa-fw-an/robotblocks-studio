import { ECHO_LESSONS } from './echo-lessons';
import type { Lesson } from './lesson';
import { SEA_LESSONS } from './sea-lessons';

/** Every lesson of the quest, in order. */
export const LESSONS: readonly Lesson[] = [...ECHO_LESSONS, ...SEA_LESSONS];

/** The lesson with this number, if there is one. */
export function findLesson(number: number): Lesson | undefined {
  return LESSONS.find((lesson) => lesson.number === number);
}
