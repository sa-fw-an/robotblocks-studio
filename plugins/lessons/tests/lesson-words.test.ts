import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { lessonKey, numbersUpTo, REWARD_COUNT } from '../lesson';
import type { Lesson } from '../lesson';
import { LESSONS } from '../lessons';
import english from '../text/en.json' with { type: 'json' };

function hasWords(key: string): boolean {
  let found: PlainValue = english;
  for (const part of key.split('.')) {
    if (!isPlainObject(found)) return false;
    found = found[part] ?? null;
  }
  return typeof found === 'string' && found !== '';
}

function keysOf(lesson: Lesson): string[] {
  const own = (key: string) => lessonKey(lesson, key);
  return [
    own('title'),
    own('journalTitle'),
    own('notYet.title'),
    own('notYet.text'),
    ...(lesson.hasDoneTitle ? [own('doneTitle')] : []),
    ...lesson.parts.flatMap((part) => (part.kind === 'map' ? [] : [own(part.key)])),
    ...lesson.help.flatMap((card) => [
      own(`help.${card.name}.title`),
      own(`help.${card.name}.text`),
      ...(card.hasWhy ? [own(`help.${card.name}.why`)] : []),
    ]),
    ...lesson.badges.flatMap((badge) => [
      own(`badges.${badge.name}.label`),
      own(`badges.${badge.name}.message`),
    ]),
    ...numbersUpTo(REWARD_COUNT).map((number) => own(`rewards.${number}`)),
    ...numbersUpTo(lesson.learnedCount).map((number) => own(`learned.${number}`)),
    `islands.${lesson.island}.name`,
    `islands.${lesson.island}.badge`,
    `islands.${lesson.island}.message`,
  ];
}

test('every word a lesson shows has English words', () => {
  const missing = LESSONS.flatMap(keysOf).filter((key) => !hasWords(key));

  expect(missing).toEqual([]);
});

test('the lessons are numbered 1 to 10 in order', () => {
  expect(LESSONS.map((lesson) => lesson.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});
