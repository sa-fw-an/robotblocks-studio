import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { LessonCheck } from '../checks/lesson-check';
import { matchesPattern } from '../checks/pattern-checks';
import { LEVEL_1 } from '../starters/level-1';
import { LEVEL_2 } from '../starters/level-2';
import { fromStarter, makeProject, snapIn } from './checks-projects';

const LESSON_1: LessonCheck = {
  kind: 'pattern',
  pattern: ['A', 'A', 'B', 'A'],
  actionNames: ['A', 'B'],
  octaves: [4, 4, 4, 4, 4],
};
const SAKURA_PHRASE = ['Sakura', 'yayoi', 'miwatasu', 'yayoi', 'miwatasu', 'Sakura', 'miniyukan'];
const LESSON_2: LessonCheck = {
  kind: 'pattern',
  pattern: [...SAKURA_PHRASE, ...SAKURA_PHRASE, ...SAKURA_PHRASE, ...SAKURA_PHRASE],
  actionNames: ['Sakura', 'yayoi', 'miwatasu', 'miniyukan'],
  octaves: [3, ...Array.from({ length: 23 }, () => 4), 5],
};

// Start, then repeat 2 { A }, then B, then A: the bridge's A A B A.
function solvedLesson1() {
  const project = fromStarter(LEVEL_1);
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'b56' } };
  project.blocks.b56 = {
    name: 'logic.repeat',
    slots: { times: 2 },
    inside: { do: 'b59' },
    next: 'b58',
  };
  project.blocks.b58 = { name: 'logic.do', slots: { name: 'B' }, next: 'b60' };
  snapIn(project, ['b56', 'b58', 'b59', 'b60']);
  return project;
}

function solvedLesson2() {
  const project = fromStarter(LEVEL_2);
  const chain = ['b31', 'b107', 'b183', 'b184', 'b185', 'b186', 'b251'];
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'b254' } };
  project.blocks.b254 = { name: 'logic.repeat', slots: { times: 4 }, inside: { do: 'b31' } };
  chain.slice(0, -1).forEach((id, index) => {
    const block = project.blocks[id];
    if (block !== undefined) block.next = chain[index + 1];
  });
  snapIn(project, ['b254', ...chain]);
  return project;
}

test('lesson 1 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_1), LESSON_1)).toBe(false);
});

test('lesson 1 is done when Start calls A A B A with a repeat', () => {
  expect(isLessonDone(solvedLesson1(), LESSON_1)).toBe(true);
});

test('a call that differs from the action only in capitals and spaces still counts, as it plays', () => {
  const project = solvedLesson1();
  project.blocks.b60 = { name: 'logic.do', slots: { name: ' a' } };

  expect(isLessonDone(project, LESSON_1)).toBe(true);
});

test('lesson 1 is not done when the repeat runs less than once', () => {
  const project = solvedLesson1();
  project.blocks.b56 = { ...project.blocks.b56, name: 'logic.repeat', slots: { times: 0.5 } };
  expect(isLessonDone(project, LESSON_1)).toBe(false);
});

test('a repeat of 2.7 runs twice', () => {
  const project = solvedLesson1();
  project.blocks.b56 = { ...project.blocks.b56, name: 'logic.repeat', slots: { times: 2.7 } };
  expect(isLessonDone(project, LESSON_1)).toBe(true);
});

test('lesson 2 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_2), LESSON_2)).toBe(false);
});

test('lesson 2 is done when Start repeats the Sakura phrase 4 times', () => {
  expect(isLessonDone(solvedLesson2(), LESSON_2)).toBe(true);
});

test('a pattern matches with other names that keep its shape', () => {
  expect(matchesPattern(['x', 'x', 'y', 'x'], ['A', 'A', 'B', 'A'])).toBe(true);
});

test('a pattern does not match when two of its names share one action', () => {
  expect(matchesPattern(['x', 'x', 'x', 'x'], ['A', 'A', 'B', 'A'])).toBe(false);
});

test('completePattern is earned once the pattern plays', () => {
  expect(hasBadgeEvidence(solvedLesson1(), 'completePattern', LESSON_1)).toBe(true);
});

test('renamedChunks is earned when an action gets a new name', () => {
  const project = solvedLesson1();
  expect(hasBadgeEvidence(project, 'renamedChunks', LESSON_1)).toBe(false);
  project.blocks.b1 = { ...project.blocks.b1, name: 'logic.action', slots: { name: 'echo' } };
  expect(hasBadgeEvidence(project, 'renamedChunks', LESSON_1)).toBe(true);
});

test('a new default action name is not a rename when the lesson starts from default names', () => {
  const project = makeProject(
    {
      a1: { name: 'logic.action', slots: { name: 'action' } },
      a2: { name: 'logic.action', slots: { name: 'action3' } },
    },
    ['a1', 'a2'],
  );
  const twinkle: LessonCheck = { kind: 'twinkle', actionNames: ['action', 'action1'] };
  expect(hasBadgeEvidence(project, 'renamedChunks', twinkle)).toBe(false);
});

test('changedOctave is earned when a note moves to another octave', () => {
  const project = solvedLesson1();
  expect(hasBadgeEvidence(project, 'changedOctave', LESSON_1)).toBe(false);
  project.blocks.b12 = { name: 'music.pitch', slots: { pitch: { name: 'ti', octave: 5 } } };
  expect(hasBadgeEvidence(project, 'changedOctave', LESSON_1)).toBe(true);
});

test('changedOctave is not earned by only deleting a note', () => {
  const project = solvedLesson2();
  delete project.blocks.b6;
  expect(hasBadgeEvidence(project, 'changedOctave', LESSON_2)).toBe(false);
});

test('usedTranspose is earned once the transpose block is snapped in', () => {
  const project = solvedLesson1();
  expect(hasBadgeEvidence(project, 'usedTranspose', LESSON_1)).toBe(false);
  project.blocks.b60 = { name: 'logic.do', slots: { name: 'A' }, next: 'b61' };
  snapIn(project, ['b61']);
  expect(hasBadgeEvidence(project, 'usedTranspose', LESSON_1)).toBe(true);
});

test('createdVariation is earned when more calls follow the pattern', () => {
  const project = solvedLesson1();
  expect(hasBadgeEvidence(project, 'createdVariation', LESSON_1)).toBe(false);
  project.blocks.b60 = { name: 'logic.do', slots: { name: 'A' }, next: 'x1' };
  project.blocks.x1 = { name: 'logic.do', slots: { name: 'B' } };
  expect(hasBadgeEvidence(project, 'createdVariation', LESSON_1)).toBe(true);
});
