import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { LessonCheck } from '../checks/lesson-check';
import { LEVEL_7 } from '../starters/level-7';
import { addStack, fromStarter, snapIn } from './checks-projects';

const LESSON_7: LessonCheck = { kind: 'signalRing' };

// The conductor: forever { arc, broadcast "event" + box1, set box1 to (box1 + 1) mod 12 }.
function solvedLesson7() {
  const project = fromStarter(LEVEL_7);
  project.blocks.b30 = {
    name: 'logic.start',
    slots: { name: 'Mr. Turtle' },
    inside: { do: 'b31' },
  };
  project.blocks.b31 = { name: 'logic.forever', inside: { do: 'b32' } };
  project.blocks.b32 = { name: 'turtle.arc', slots: { angle: 30, radius: 100 }, next: 'b35' };
  project.blocks.b35 = { name: 'logic.broadcast', slots: { name: { block: 'b37' } }, next: 'b43' };
  project.blocks.b37 = { name: 'logic.plus', slots: { left: 'event', right: { block: 'g1' } } };
  project.blocks.g1 = { name: 'logic.get', slots: { name: 'box1' } };
  project.blocks.b43 = { name: 'logic.set', slots: { name: 'box1', value: { block: 'b40' } } };
  project.blocks.b40 = { name: 'logic.mod', slots: { left: { block: 'p1' }, right: 12 } };
  project.blocks.p1 = { name: 'logic.plus', slots: { left: { block: 'g2' }, right: 1 } };
  project.blocks.g2 = { name: 'logic.get', slots: { name: 'box1' } };
  snapIn(project, ['b31', 'b32', 'b35', 'b37', 'b40', 'b43']);
  return project;
}

test('lesson 7 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_7), LESSON_7)).toBe(false);
});

test('lesson 7 is done when the conductor calls each turtle in turn', () => {
  expect(isLessonDone(solvedLesson7(), LESSON_7)).toBe(true);
});

test('lesson 7 is not done when the signal name is typed instead of built with plus', () => {
  const project = solvedLesson7();
  project.blocks.b35 = { name: 'logic.broadcast', slots: { name: 'event0' }, next: 'b43' };
  expect(isLessonDone(project, LESSON_7)).toBe(false);
});

test('lesson 7 is not done when the arc is not in a loop', () => {
  const project = solvedLesson7();
  project.blocks.b30 = { name: 'logic.start', inside: { do: 'b32' } };
  delete project.blocks.b31;
  expect(isLessonDone(project, LESSON_7)).toBe(false);
});

test('completeCircularRhythmRing is earned once the ring plays', () => {
  expect(hasBadgeEvidence(solvedLesson7(), 'completeCircularRhythmRing', LESSON_7)).toBe(true);
});

test('usedOneMinusToggle is earned by setting a box to 1 minus itself', () => {
  const project = fromStarter(LEVEL_7);
  expect(hasBadgeEvidence(project, 'usedOneMinusToggle', LESSON_7)).toBe(false);
  project.blocks.b43 = { name: 'logic.set', slots: { name: 'box1', value: { block: 'b46' } } };
  snapIn(project, ['b46']);
  expect(hasBadgeEvidence(project, 'usedOneMinusToggle', LESSON_7)).toBe(true);
});

test('playedRingDrum is earned once the drum is snapped in', () => {
  const project = solvedLesson7();
  expect(hasBadgeEvidence(project, 'playedRingDrum', LESSON_7)).toBe(false);
  project.blocks.b43 = { ...project.blocks.b43, name: 'logic.set', next: 'b49' };
  snapIn(project, ['b49']);
  expect(hasBadgeEvidence(project, 'playedRingDrum', LESSON_7)).toBe(true);
});

test('builtTurtleRing is earned by three turtles', () => {
  const project = solvedLesson7();
  addStack(project, 's1', { name: 'logic.start', slots: { name: 'one' } });
  expect(hasBadgeEvidence(project, 'builtTurtleRing', LESSON_7)).toBe(false);
  addStack(project, 's2', { name: 'logic.start', slots: { name: 'two' } });
  expect(hasBadgeEvidence(project, 'builtTurtleRing', LESSON_7)).toBe(true);
});

test('readBoxValue is earned by reading a box in a stack', () => {
  expect(hasBadgeEvidence(fromStarter(LEVEL_7), 'readBoxValue', LESSON_7)).toBe(false);
  expect(hasBadgeEvidence(solvedLesson7(), 'readBoxValue', LESSON_7)).toBe(true);
});

test('changedAnimationTurn is earned once the arc is snapped in', () => {
  expect(hasBadgeEvidence(fromStarter(LEVEL_7), 'changedAnimationTurn', LESSON_7)).toBe(false);
  expect(hasBadgeEvidence(solvedLesson7(), 'changedAnimationTurn', LESSON_7)).toBe(true);
});
