import { expect, test } from 'vitest';
import { addLessonPage, addMemory, addNotePage, changeMemories, EMPTY_JOURNAL } from '../journal';
import { LESSONS } from '../lessons';
import { awardBadges, completeLesson, NO_PROGRESS } from '../progress';
import { readKept } from '../read-kept';

const ECHO = LESSONS.filter((lesson) => lesson.island === 'echo');

test('a badge already found is not given again', () => {
  const lesson = LESSONS[0];
  if (lesson === undefined) throw new Error('No lessons');
  const once = awardBadges(NO_PROGRESS, lesson, lesson.badges.slice(1, 2));

  const twice = awardBadges(once.progress, lesson, lesson.badges.slice(1, 2));

  expect(twice.newBadges).toEqual([]);
});

test('finishing the last lesson of an island gives the island badge, once', () => {
  let progress = NO_PROGRESS;
  const newIslands = ECHO.map((lesson) => {
    const awards = completeLesson(progress, lesson, [], LESSONS);
    progress = awards.progress;
    return awards.newIslands;
  });

  expect(newIslands).toEqual([[], [], [], ['echo']]);
  expect(progress.islands).toEqual(['echo']);
});

test('a lesson page is made once, and memories are added to it', () => {
  const journal = changeMemories(addLessonPage(EMPTY_JOURNAL, 3), 3, (memories) =>
    addMemory(memories, 'The cave blinks'),
  );

  const again = addLessonPage(journal, 3);

  expect(again.lessonPages['3']?.memories.map((memory) => memory.text)).toEqual([
    'The cave blinks',
  ]);
});

test('what was kept reads back the same', () => {
  const [lesson] = LESSONS;
  if (lesson === undefined) throw new Error('No lessons');
  const journal = addNotePage(EMPTY_JOURNAL, 'Ideas', 'More drums');
  const progress = completeLesson(NO_PROGRESS, lesson, [], LESSONS).progress;
  const drafts = { newNoteTitle: 'Half a na' };

  expect(readKept(JSON.parse(JSON.stringify({ progress, journal, drafts })))).toEqual({
    progress,
    journal,
    drafts,
  });
});

test('broken kept data reads as a fresh start', () => {
  expect(readKept({ progress: 'oops', journal: [1, 2], drafts: { a: 1 } })).toEqual({
    progress: NO_PROGRESS,
    journal: EMPTY_JOURNAL,
    drafts: {},
  });
});
