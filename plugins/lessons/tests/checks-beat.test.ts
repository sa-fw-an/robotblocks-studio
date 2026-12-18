import type { Project, ProjectBlock } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { Criterion, LessonCheck } from '../checks/lesson-check';
import { LEVEL_9 } from '../starters/level-9';
import { LEVEL_10 } from '../starters/level-10';
import { addStack, fromStarter } from './checks-projects';

const LESSON_9: LessonCheck = { kind: 'metronome' };
const LESSON_10: LessonCheck = { kind: 'pianoKeys' };

// A second note in the forever loop, ticking on the kick after the snare.
function solvedLesson9() {
  const project = fromStarter(LEVEL_9);
  project.blocks.b2 = {
    name: 'music.note',
    slots: { value: '1/4' },
    inside: { do: 'b8' },
    next: 'n2',
  };
  project.blocks.n2 = { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'd2' } };
  project.blocks.d2 = { name: 'drums.play-drum', slots: { drum: 'kick' } };
  return project;
}

// Puts a block under the metronome's Start, above the loop.
function putAboveLoop(project: Project, block: ProjectBlock): void {
  project.blocks.b0 = { name: 'logic.start', inside: { do: 'added' } };
  project.blocks.added = { ...block, next: 'b1' };
}

// A second key: a copy of the Start, the click stack and the action, for the note la.
function solvedLesson10(keyName = 'la') {
  const project = fromStarter(LEVEL_10);
  addStack(project, 'k1', { name: 'logic.start', slots: { name: keyName } });
  addStack(project, 'k2', {
    name: 'sensors.when-turtle-clicked',
    slots: { turtle: keyName },
    inside: { do: 'k3' },
  });
  project.blocks.k3 = { name: 'logic.do', slots: { name: 'la' } };
  addStack(project, 'k4', { name: 'logic.action', slots: { name: 'la' }, inside: { do: 'k5' } });
  project.blocks.k5 = { name: 'music.note', slots: { value: '1/4' }, inside: { do: 'k6' } };
  project.blocks.k6 = { name: 'music.pitch', slots: { pitch: { name: 'la', octave: 4 } } };
  return project;
}

test('lesson 9 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_9), LESSON_9)).toBe(false);
});

test('lesson 9 is done when the loop plays two different drums', () => {
  expect(isLessonDone(solvedLesson9(), LESSON_9)).toBe(true);
});

test('lesson 9 is not done when the second drum is outside the loop', () => {
  const project = fromStarter(LEVEL_9);
  putAboveLoop(project, { name: 'drums.play-drum', slots: { drum: 'kick' } });
  expect(isLessonDone(project, LESSON_9)).toBe(false);
});

test('completeMetronome is earned once the metronome ticks and tocks', () => {
  expect(hasBadgeEvidence(solvedLesson9(), 'completeMetronome', LESSON_9)).toBe(true);
});

test('swungThePendulum is earned by a set-heading block in a stack', () => {
  const project = solvedLesson9();
  expect(hasBadgeEvidence(project, 'swungThePendulum', LESSON_9)).toBe(false);
  putAboveLoop(project, { name: 'turtle.set-heading', slots: { degrees: 45 } });
  expect(hasBadgeEvidence(project, 'swungThePendulum', LESSON_9)).toBe(true);
});

test('changedTempo is earned by a tempo block in a stack', () => {
  const project = solvedLesson9();
  expect(hasBadgeEvidence(project, 'changedTempo', LESSON_9)).toBe(false);
  putAboveLoop(project, { name: 'music.master-tempo', slots: { bpm: 120, 'beat-value': '1/4' } });
  expect(hasBadgeEvidence(project, 'changedTempo', LESSON_9)).toBe(true);
});

test('setTheMeter is earned by a set-meter block in a stack', () => {
  const project = solvedLesson9();
  expect(hasBadgeEvidence(project, 'setTheMeter', LESSON_9)).toBe(false);
  putAboveLoop(project, { name: 'music.set-meter', slots: { beats: 3, value: '1/4' } });
  expect(hasBadgeEvidence(project, 'setTheMeter', LESSON_9)).toBe(true);
});

test('paintedTheBeat is earned by reading the beat count', () => {
  const project = solvedLesson9();
  expect(hasBadgeEvidence(project, 'paintedTheBeat', LESSON_9)).toBe(false);
  putAboveLoop(project, { name: 'turtle.set-hue', slots: { hue: { block: 'beat' } } });
  project.blocks.beat = { name: 'music.beat-count' };
  expect(hasBadgeEvidence(project, 'paintedTheBeat', LESSON_9)).toBe(true);
});

test('lesson 10 is not done with only one key', () => {
  expect(isLessonDone(fromStarter(LEVEL_10), LESSON_10)).toBe(false);
});

test('lesson 10 is done with a second key that plays a note', () => {
  expect(isLessonDone(solvedLesson10(), LESSON_10)).toBe(true);
});

test('completePianoKeys is earned once there are two keys', () => {
  expect(hasBadgeEvidence(solvedLesson10(), 'completePianoKeys', LESSON_10)).toBe(true);
});

test('namedTheKeys is earned when the keys have different names', () => {
  expect(hasBadgeEvidence(solvedLesson10('sol'), 'namedTheKeys', LESSON_10)).toBe(false);
  expect(hasBadgeEvidence(solvedLesson10('la'), 'namedTheKeys', LESSON_10)).toBe(true);
});

test('a set-name block in the Start stack names the key', () => {
  const project = solvedLesson10('sol');
  project.blocks.k1 = { name: 'logic.start', slots: { name: 'sol' }, inside: { do: 'n1' } };
  project.blocks.n1 = { name: 'ensemble.set-name', slots: { name: 'la' } };
  expect(hasBadgeEvidence(project, 'namedTheKeys', LESSON_10)).toBe(true);
});

test('spacedTheKeys, playedRingDrum and usedAvatarAnimation are earned by blocks under a key', () => {
  const project = solvedLesson10();
  const badges: Criterion[] = ['spacedTheKeys', 'playedRingDrum', 'usedAvatarAnimation'];
  for (const badge of badges) expect(hasBadgeEvidence(project, badge, LESSON_10)).toBe(false);
  project.blocks.k1 = { name: 'logic.start', slots: { name: 'la' }, inside: { do: 'x1' } };
  project.blocks.x1 = { name: 'turtle.set-xy', slots: { x: 100, y: 0 }, next: 'x2' };
  project.blocks.x2 = { name: 'drums.play-drum', slots: { drum: 'snare' }, next: 'x3' };
  project.blocks.x3 = { name: 'media.costume', slots: { size: 55 } };
  for (const badge of badges) expect(hasBadgeEvidence(project, badge, LESSON_10)).toBe(true);
});
