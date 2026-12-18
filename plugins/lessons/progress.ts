import { ISLANDS } from './lesson';
import type { Badge, Island, Lesson } from './lesson';

/** What a learner has done in one lesson: whether its goal was met, and the names of the badges found. */
export type LessonRecord = { isDone: boolean; badges: readonly string[] };

/** A learner's progress through the quest, kept in this browser, never in the project. */
export type Progress = {
  lessons: Readonly<Record<string, LessonRecord>>;
  islands: readonly Island[];
};

/** What a check gave: the progress after it, and what is new since before. */
export type Awards = {
  progress: Progress;
  newBadges: readonly Badge[];
  newIslands: readonly Island[];
};

/** Progress with nothing done. */
export const NO_PROGRESS: Progress = { lessons: {}, islands: [] };

const NOT_STARTED: LessonRecord = { isDone: false, badges: [] };

/** The record of one lesson; an untouched lesson has nothing done. */
export function recordOf(progress: Progress, lesson: Lesson): LessonRecord {
  return progress.lessons[String(lesson.number)] ?? NOT_STARTED;
}

function withRecord(progress: Progress, lesson: Lesson, record: LessonRecord): Progress {
  return { ...progress, lessons: { ...progress.lessons, [String(lesson.number)]: record } };
}

/** Gives the badges not found before, and keeps them in the lesson's record. */
export function awardBadges(progress: Progress, lesson: Lesson, earned: readonly Badge[]): Awards {
  const record = recordOf(progress, lesson);
  const newBadges = earned.filter((badge) => !record.badges.includes(badge.name));
  const badges = [...record.badges, ...newBadges.map((badge) => badge.name)];
  return {
    progress: withRecord(progress, lesson, { ...record, badges }),
    newBadges,
    newIslands: [],
  };
}

function isIslandDone(progress: Progress, island: Island, lessons: readonly Lesson[]): boolean {
  const onIsland = lessons.filter((lesson) => lesson.island === island);
  return onIsland.every((lesson) => recordOf(progress, lesson).isDone);
}

/** Marks the lesson done, gives its badges, and gives the island's badge once all its lessons are done. */
export function completeLesson(
  progress: Progress,
  lesson: Lesson,
  earned: readonly Badge[],
  lessons: readonly Lesson[],
): Awards {
  const done = withRecord(progress, lesson, { ...recordOf(progress, lesson), isDone: true });
  const awarded = awardBadges(done, lesson, earned);
  const island = lesson.island;
  const isNewIsland =
    !awarded.progress.islands.includes(island) && isIslandDone(awarded.progress, island, lessons);
  if (!isNewIsland) return awarded;
  const islands = ISLANDS.filter(
    (each) => each === island || awarded.progress.islands.includes(each),
  );
  return { ...awarded, progress: { ...awarded.progress, islands }, newIslands: [island] };
}
