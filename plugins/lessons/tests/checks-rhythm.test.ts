import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { LessonCheck } from '../checks/lesson-check';
import { LEVEL_3 } from '../starters/level-3';
import { LEVEL_6 } from '../starters/level-6';
import { addStack, fromStarter, snapIn } from './checks-projects';

const LESSON_3: LessonCheck = { kind: 'rhythmMaker' };
const LESSON_6: LessonCheck = { kind: 'polyrhythm' };

// The action Save rhythms writes, called after the starter's song under Start.
function solvedLesson3() {
  const project = fromStarter(LEVEL_3);
  addStack(project, 'rm1', {
    name: 'logic.action',
    slots: { name: 'rhythm' },
    inside: { do: 'rm2' },
  });
  project.blocks.rm2 = { name: 'music.rhythm', slots: { count: 1, value: 1 } };
  project.blocks.b1 = { ...project.blocks.b1, name: 'music.set-instrument', next: 'd1' };
  project.blocks.d1 = { name: 'logic.do', slots: { name: 'rhythm' } };
  return project;
}

// The on-every-note and costume blocks snapped under Start, and the turn put in the action they call.
function solvedLesson6() {
  const project = fromStarter(LEVEL_6);
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'b21' } };
  project.blocks.b21 = { name: 'music.on-every-note', slots: { action: 'action' }, next: 'b23' };
  snapIn(project, ['b21', 'b23']);
  return project;
}

test('lesson 3 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_3), LESSON_3)).toBe(false);
});

test('lesson 3 is done when Start calls the saved rhythm action', () => {
  expect(isLessonDone(solvedLesson3(), LESSON_3)).toBe(true);
});

test('lesson 3 is not done when the saved rhythm action is never called', () => {
  const project = solvedLesson3();
  project.blocks.d1 = { name: 'logic.do', slots: { name: 'something else' } };
  expect(isLessonDone(project, LESSON_3)).toBe(false);
});

test('completeRhythmWorkflow is earned once Start plays the rhythm', () => {
  expect(hasBadgeEvidence(solvedLesson3(), 'completeRhythmWorkflow', LESSON_3)).toBe(true);
});

test('changedRhythmLength is earned when a rhythm plays more than one whole note', () => {
  const project = fromStarter(LEVEL_3);
  expect(hasBadgeEvidence(project, 'changedRhythmLength', LESSON_3)).toBe(false);
  project.blocks.b34 = { name: 'music.rhythm', slots: { count: 4, value: '1/4' } };
  expect(hasBadgeEvidence(project, 'changedRhythmLength', LESSON_3)).toBe(true);
});

test('changedDrumSound is earned when the drum is no longer the snare', () => {
  const project = fromStarter(LEVEL_3);
  expect(hasBadgeEvidence(project, 'changedDrumSound', LESSON_3)).toBe(false);
  project.blocks.b32 = { ...project.blocks.b32, name: 'drums.set-drum', slots: { drum: 'kick' } };
  expect(hasBadgeEvidence(project, 'changedDrumSound', LESSON_3)).toBe(true);
});

test('savedDrumMachine is earned when an action plays a drum', () => {
  const project = fromStarter(LEVEL_3);
  expect(hasBadgeEvidence(project, 'savedDrumMachine', LESSON_3)).toBe(false);
  addStack(project, 'rm1', {
    name: 'logic.action',
    slots: { name: 'snare action' },
    inside: { do: 'rm2' },
  });
  project.blocks.rm2 = { name: 'music.note', slots: { value: 1 }, inside: { do: 'rm3' } };
  project.blocks.rm3 = { name: 'drums.play-drum', slots: { drum: 'snare' } };
  expect(hasBadgeEvidence(project, 'savedDrumMachine', LESSON_3)).toBe(true);
});

test('lesson 6 is not done while its blocks lie loose', () => {
  expect(isLessonDone(fromStarter(LEVEL_6), LESSON_6)).toBe(false);
});

test('lesson 6 is done when the costume and on-every-note blocks are under Start', () => {
  expect(isLessonDone(solvedLesson6(), LESSON_6)).toBe(true);
});

test('completeAnimatedPolyrhythm is earned once the turtle moves with the rhythms', () => {
  expect(hasBadgeEvidence(solvedLesson6(), 'completeAnimatedPolyrhythm', LESSON_6)).toBe(true);
});

test('createdExtraPolyrhythmDivisor is earned by a rhythm in 5', () => {
  const project = solvedLesson6();
  expect(hasBadgeEvidence(project, 'createdExtraPolyrhythmDivisor', LESSON_6)).toBe(false);
  project.blocks.b4 = { name: 'music.simple-tuplet', slots: { count: 5, value: '1/4' } };
  expect(hasBadgeEvidence(project, 'createdExtraPolyrhythmDivisor', LESSON_6)).toBe(true);
});

test('usedAvatarAnimation is earned once the costume block is snapped in', () => {
  expect(hasBadgeEvidence(fromStarter(LEVEL_6), 'usedAvatarAnimation', LESSON_6)).toBe(false);
  expect(hasBadgeEvidence(solvedLesson6(), 'usedAvatarAnimation', LESSON_6)).toBe(true);
});

test('changedAnimationTurn and usedNoteValueMotion are earned by turning by the note value', () => {
  const project = solvedLesson6();
  expect(hasBadgeEvidence(project, 'changedAnimationTurn', LESSON_6)).toBe(false);
  addStack(project, 'a1', {
    name: 'logic.action',
    slots: { name: 'action' },
    inside: { do: 'b27' },
  });
  project.blocks.b27 = { name: 'turtle.right', slots: { degrees: { block: 'v1' } } };
  project.blocks.v1 = { name: 'music.note-value' };
  snapIn(project, ['b27']);
  expect(hasBadgeEvidence(project, 'changedAnimationTurn', LESSON_6)).toBe(true);
  expect(hasBadgeEvidence(project, 'usedNoteValueMotion', LESSON_6)).toBe(true);
});

test('createdPitchPolyrhythm is earned when a rhythm sings a pitch', () => {
  const project = solvedLesson6();
  expect(hasBadgeEvidence(project, 'createdPitchPolyrhythm', LESSON_6)).toBe(false);
  project.blocks.b4 = { name: 'music.rhythm', slots: { count: 1, value: '1/2' }, next: 'p1' };
  project.blocks.p1 = { name: 'music.pitch', slots: { pitch: { name: 'sol', octave: 4 } } };
  expect(hasBadgeEvidence(project, 'createdPitchPolyrhythm', LESSON_6)).toBe(true);
});
