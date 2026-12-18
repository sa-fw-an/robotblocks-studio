import type { Criterion, LessonCheck } from './checks/lesson-check';
import type { Starter } from './starters/starter';

/** The islands of the quest, in the order the lessons visit them. Each one has a badge for finishing all its lessons. */
export const ISLANDS = ['echo', 'reef', 'bay', 'summit', 'lighthouse', 'stones'] as const;

/** One island's name, like `echo`. Its words are under `islands.<name>` in `text/`. */
export type Island = (typeof ISLANDS)[number];

/** One piece of a lesson's story: words under `levels.<number>.<key>`, or a song-map of action names. */
export type Part =
  | { kind: 'heading' | 'paragraph' | 'item'; key: string }
  | { kind: 'map'; words: readonly string[] };

/** A hint card a learner can open. `hasWhy` says it has a second line under `why`. */
export type HelpCard = { name: string; hasWhy: boolean };

/** A badge of one lesson, by its words' name under `levels.<number>.badges`, and what earns it. */
export type Badge = { name: string; criterion: Criterion };

/** One lesson: its story, hints, goal and badges, and the blocks it starts from. */
export type Lesson = {
  number: number;
  island: Island;
  parts: readonly Part[];
  help: readonly HelpCard[];
  check: LessonCheck;
  // The first badge is the lesson's own: Check my work gives it when the goal is met.
  badges: readonly Badge[];
  // How many lines "Things I learned" has in the journal.
  learnedCount: number;
  // Lessons 1 and 2 use the plain "Lesson complete" title; the others have their own.
  hasDoneTitle: boolean;
  starter: Starter;
};

/** How many quest rewards each lesson lists. */
export const REWARD_COUNT = 3;

/** A story heading. */
export function heading(key: string): Part {
  return { kind: 'heading', key };
}

/** A story paragraph. */
export function paragraph(key: string): Part {
  return { kind: 'paragraph', key };
}

/** One line of a list; lines next to each other show as one list. */
export function item(key: string): Part {
  return { kind: 'item', key };
}

/** The full text key of one of a lesson's own words. */
export function lessonKey(lesson: Lesson, key: string): string {
  return `levels.${String(lesson.number)}.${key}`;
}

/** The numbers 1 to `count` as text, for words numbered like `rewards.1`, `rewards.2`. */
export function numbersUpTo(count: number): string[] {
  return Array.from({ length: count }, (_unused, index) => String(index + 1));
}
