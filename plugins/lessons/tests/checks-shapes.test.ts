import type { Project, ProjectSlotValue } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { LessonCheck } from '../checks/lesson-check';
import { LEVEL_5 } from '../starters/level-5';
import { addStack, fromStarter } from './checks-projects';

const LESSON_5: LessonCheck = { kind: 'shapes' };

// A Start stack drawing a polygon: repeat `sides` { forward 100, right `turn` }.
function addPolygon(project: Project, name: string, sides: number, turn: ProjectSlotValue): void {
  addStack(project, name, { name: 'logic.start', inside: { do: `${name}-r` } });
  project.blocks[`${name}-r`] = {
    name: 'logic.repeat',
    slots: { times: sides },
    inside: { do: `${name}-f` },
  };
  project.blocks[`${name}-f`] = {
    name: 'turtle.forward',
    slots: { steps: 100 },
    next: `${name}-t`,
  };
  project.blocks[`${name}-t`] = { name: 'turtle.right', slots: { degrees: turn } };
}

function solvedLesson5() {
  const project = fromStarter(LEVEL_5);
  addPolygon(project, 'triangle', 3, 120);
  addPolygon(project, 'square', 4, 90);
  addPolygon(project, 'pentagon', 5, 72);
  return project;
}

test('lesson 5 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_5), LESSON_5)).toBe(false);
});

test('lesson 5 is done with a triangle, a square and a pentagon', () => {
  expect(isLessonDone(solvedLesson5(), LESSON_5)).toBe(true);
});

test('a turn within 1 degree still closes the polygon', () => {
  const project = fromStarter(LEVEL_5);
  addPolygon(project, 'triangle', 3, 121);
  addPolygon(project, 'square', 4, 90);
  addPolygon(project, 'pentagon', 5, 72);
  expect(isLessonDone(project, LESSON_5)).toBe(true);
});

test('lesson 5 is not done when a turn misses the polygon', () => {
  const project = fromStarter(LEVEL_5);
  addPolygon(project, 'triangle', 3, 100);
  addPolygon(project, 'square', 4, 90);
  addPolygon(project, 'pentagon', 5, 72);
  expect(isLessonDone(project, LESSON_5)).toBe(false);
});

test('completeBasicShapeSet is earned once all three shapes are drawn', () => {
  expect(hasBadgeEvidence(solvedLesson5(), 'completeBasicShapeSet', LESSON_5)).toBe(true);
});

test('usedGeometryDivision is earned by turning by 360 divided by the sides', () => {
  const project = fromStarter(LEVEL_5);
  expect(hasBadgeEvidence(project, 'usedGeometryDivision', LESSON_5)).toBe(false);
  addPolygon(project, 'pentagon', 5, { block: 'div' });
  project.blocks.div = { name: 'logic.divide', slots: { left: 360, right: 5 } };
  expect(hasBadgeEvidence(project, 'usedGeometryDivision', LESSON_5)).toBe(true);
  expect(hasBadgeEvidence(project, 'createdExtraPolygon', LESSON_5)).toBe(false);
});

test('usedBoxVariable is earned by a set block in a stack', () => {
  const project = solvedLesson5();
  expect(hasBadgeEvidence(project, 'usedBoxVariable', LESSON_5)).toBe(false);
  project.blocks['square-t'] = { name: 'turtle.right', slots: { degrees: 90 }, next: 'set' };
  project.blocks.set = { name: 'logic.set', slots: { name: 'box', value: 4 } };
  expect(hasBadgeEvidence(project, 'usedBoxVariable', LESSON_5)).toBe(true);
});

test('changedShapeColor is earned by a set-color block in a stack', () => {
  const project = solvedLesson5();
  expect(hasBadgeEvidence(project, 'changedShapeColor', LESSON_5)).toBe(false);
  project.blocks['square-t'] = { name: 'turtle.right', slots: { degrees: 90 }, next: 'color' };
  project.blocks.color = { name: 'turtle.set-color', slots: { color: 30 } };
  expect(hasBadgeEvidence(project, 'changedShapeColor', LESSON_5)).toBe(true);
});

test('createdExtraPolygon is earned by a hexagon', () => {
  const project = solvedLesson5();
  expect(hasBadgeEvidence(project, 'createdExtraPolygon', LESSON_5)).toBe(false);
  addPolygon(project, 'hexagon', 6, 60);
  expect(hasBadgeEvidence(project, 'createdExtraPolygon', LESSON_5)).toBe(true);
});
