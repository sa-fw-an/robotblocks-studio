import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { LessonCheck } from '../checks/lesson-check';
import { LEVEL_4 } from '../starters/level-4';
import { addStack, fromStarter } from './checks-projects';

const LESSON_4: LessonCheck = { kind: 'phraseMakerDrums', leastDrums: 6 };

// An action as Save as action writes it: one note per column, each playing a drum.
function addPhrase(project: Project, name: string, drums: string[]): void {
  const noteIds = drums.map((_drum, index) => `${name}-n${String(index)}`);
  addStack(project, name, {
    name: 'logic.action',
    slots: { name },
    inside: { do: noteIds[0] ?? '' },
  });
  drums.forEach((drum, index) => {
    const id = noteIds[index] ?? '';
    project.blocks[id] = {
      name: 'music.note',
      slots: { value: '1/8' },
      inside: { do: `${id}-d` },
      next: noteIds[index + 1],
    };
    project.blocks[`${id}-d`] = { name: 'drums.play-drum', slots: { drum } };
  });
}

// Two saved halves, both called in a repeat under Start.
function solvedLesson4() {
  const project = fromStarter(LEVEL_4);
  addPhrase(project, 'action', ['kick', 'snare', 'kick']);
  addPhrase(project, 'action1', ['tom', 'snare', 'ride-bell']);
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'r1' } };
  project.blocks.r1 = { name: 'logic.repeat', slots: { times: 2 }, inside: { do: 'd1' } };
  project.blocks.d1 = { name: 'logic.do', slots: { name: 'action' }, next: 'd2' };
  project.blocks.d2 = { name: 'logic.do', slots: { name: 'action1' } };
  return project;
}

test('lesson 4 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_4), LESSON_4)).toBe(false);
});

test('lesson 4 is done when Start repeats two saved drum phrases', () => {
  expect(isLessonDone(solvedLesson4(), LESSON_4)).toBe(true);
});

test('lesson 4 is not done without a repeat under Start', () => {
  const project = solvedLesson4();
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'd1' } };
  expect(isLessonDone(project, LESSON_4)).toBe(false);
});

test('lesson 4 is not done with fewer drum hits than the lesson asks for', () => {
  const project = solvedLesson4();
  expect(isLessonDone(project, { kind: 'phraseMakerDrums', leastDrums: 7 })).toBe(false);
});

test('completePhraseWorkflow is earned once the lesson is done', () => {
  expect(hasBadgeEvidence(solvedLesson4(), 'completePhraseWorkflow', LESSON_4)).toBe(true);
});

test('completedTwoPartForm is earned when Start calls two drum phrases', () => {
  const project = solvedLesson4();
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'd1' } };
  expect(hasBadgeEvidence(project, 'completedTwoPartForm', LESSON_4)).toBe(true);
});

test('usedRepeatLoop is earned once a repeat is snapped in', () => {
  expect(hasBadgeEvidence(fromStarter(LEVEL_4), 'usedRepeatLoop', LESSON_4)).toBe(false);
  expect(hasBadgeEvidence(solvedLesson4(), 'usedRepeatLoop', LESSON_4)).toBe(true);
});

test('changedPhraseDrums is earned by a drum the lesson did not start with', () => {
  const project = solvedLesson4();
  expect(hasBadgeEvidence(project, 'changedPhraseDrums', LESSON_4)).toBe(false);
  addPhrase(project, 'action2', ['clap']);
  expect(hasBadgeEvidence(project, 'changedPhraseDrums', LESSON_4)).toBe(true);
});

test('createdPhraseVariation is earned by a third drum phrase', () => {
  const project = solvedLesson4();
  expect(hasBadgeEvidence(project, 'createdPhraseVariation', LESSON_4)).toBe(true);
  project.blocks.r1 = { name: 'logic.repeat', slots: { times: 1 }, inside: { do: 'd1' } };
  expect(hasBadgeEvidence(project, 'createdPhraseVariation', LESSON_4)).toBe(false);
  addPhrase(project, 'action2', ['kick']);
  expect(hasBadgeEvidence(project, 'createdPhraseVariation', LESSON_4)).toBe(true);
});
