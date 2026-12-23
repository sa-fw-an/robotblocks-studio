import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { hasBadgeEvidence, isLessonDone } from '../checks/check-lesson';
import type { LessonCheck } from '../checks/lesson-check';
import { pitchSemitones } from '../checks/song-checks';
import { LEVEL_8 } from '../starters/level-8';
import { addStack, fromStarter, snapIn } from './checks-projects';

const LESSON_8: LessonCheck = {
  kind: 'twinkle',
  actionNames: ['action', 'action1', 'action2', 'action3', 'action4', 'action5'],
};
const A1_PHRASE = ['C', 'C', 'G', 'G', 'A', 'A', 'G'];
const A2_PHRASE = ['F', 'F', 'E', 'E', 'D', 'D', 'C'];
const B_PHRASE = ['G', 'G', 'F', 'F', 'E', 'E', 'D'];

// An action as Save as action writes it: one note per column, each holding a pitch in letters.
function addPhrase(project: Project, name: string, pitches: string[], octave = 4): void {
  const noteIds = pitches.map((_pitch, index) => `${name}-n${String(index)}`);
  addStack(project, name, {
    name: 'logic.action',
    slots: { name },
    inside: { do: noteIds[0] ?? '' },
  });
  pitches.forEach((pitch, index) => {
    const id = noteIds[index] ?? '';
    const note = { name: 'music.note', slots: { value: '1/4' }, inside: { do: `${id}-p` } };
    const next = noteIds[index + 1];
    project.blocks[id] = next === undefined ? note : { ...note, next };
    project.blocks[`${id}-p`] = { name: 'music.pitch', slots: { pitch: { name: pitch, octave } } };
  });
}

function playUnderStart(project: Project, names: string[]): void {
  const ids = names.map((_name, index) => `call${String(index)}`);
  project.blocks.b0 = { name: 'logic.start', inside: { do: ids[0] ?? '' } };
  names.forEach((name, index) => {
    const next = ids[index + 1];
    const call = { name: 'logic.do', slots: { name } };
    project.blocks[ids[index] ?? ''] = next === undefined ? call : { ...call, next };
  });
}

function solvedLesson8() {
  const project = fromStarter(LEVEL_8);
  addPhrase(project, 'action', A1_PHRASE);
  addPhrase(project, 'action1', A2_PHRASE);
  addPhrase(project, 'action2', B_PHRASE);
  playUnderStart(project, ['action', 'action1', 'action2', 'action2', 'action', 'action1']);
  return project;
}

test('lesson 8 is not done from its starter', () => {
  expect(isLessonDone(fromStarter(LEVEL_8), LESSON_8)).toBe(false);
});

test('lesson 8 is done when Start plays A1 A2 B B A1 A2', () => {
  expect(isLessonDone(solvedLesson8(), LESSON_8)).toBe(true);
});

test('lesson 8 is done when calls differ from the actions only in capitals and spaces', () => {
  const project = solvedLesson8();
  playUnderStart(project, ['Action', 'Action1', 'ACTION2', 'Action2 ', 'action', 'action1']);

  expect(isLessonDone(project, LESSON_8)).toBe(true);
});

test('lesson 8 is not done when the phrases play in another order', () => {
  const project = solvedLesson8();
  playUnderStart(project, ['action', 'action2', 'action1', 'action2', 'action', 'action1']);
  expect(isLessonDone(project, LESSON_8)).toBe(false);
});

test('lesson 8 is not done when the song ends late', () => {
  const project = solvedLesson8();
  playUnderStart(project, [
    'action',
    'action1',
    'action2',
    'action2',
    'action',
    'action1',
    'action',
  ]);
  expect(isLessonDone(project, LESSON_8)).toBe(false);
});

test('a phrase typed in solfège counts the same as letters', () => {
  const project = fromStarter(LEVEL_8);
  addPhrase(project, 'action', ['do', 'do', 'sol', 'sol', 'la', 'la', 'sol']);
  addPhrase(project, 'action1', A2_PHRASE);
  addPhrase(project, 'action2', B_PHRASE);
  playUnderStart(project, ['action', 'action1', 'action2', 'action2', 'action', 'action1']);
  expect(isLessonDone(project, LESSON_8)).toBe(true);
});

test('a phrase in another octave is not the song', () => {
  const project = fromStarter(LEVEL_8);
  addPhrase(project, 'action', A1_PHRASE, 5);
  addPhrase(project, 'action1', A2_PHRASE);
  addPhrase(project, 'action2', B_PHRASE);
  playUnderStart(project, ['action', 'action1', 'action2', 'action2', 'action', 'action1']);
  expect(isLessonDone(project, LESSON_8)).toBe(false);
});

test('pitch names read with sharps and flats', () => {
  expect(pitchSemitones('F#', 4)).toBe(pitchSemitones('Gb', 4));
  expect(pitchSemitones('Bb', 4)).toBe(58);
});

test('ti in octave 3 is one semitone below do in octave 4', () => {
  expect(pitchSemitones('ti', 3)).toBe(47);
  expect(pitchSemitones('do', 4)).toBe(48);
});

test('completeTwinkleForm is earned once the song plays', () => {
  expect(hasBadgeEvidence(solvedLesson8(), 'completeTwinkleForm', LESSON_8)).toBe(true);
});

test('renamedChunks is earned by naming a phrase, not by a new default name', () => {
  const project = solvedLesson8();
  addPhrase(project, 'action3', B_PHRASE);
  expect(hasBadgeEvidence(project, 'renamedChunks', LESSON_8)).toBe(false);
  addPhrase(project, 'chorus', B_PHRASE);
  expect(hasBadgeEvidence(project, 'renamedChunks', LESSON_8)).toBe(true);
});

test('changedOctave is earned by a pitch out of octave 4', () => {
  const project = solvedLesson8();
  expect(hasBadgeEvidence(project, 'changedOctave', LESSON_8)).toBe(false);
  addPhrase(project, 'high', ['C'], 5);
  expect(hasBadgeEvidence(project, 'changedOctave', LESSON_8)).toBe(true);
});

test('usedTranspose and changedAnimationTurn are earned once their blocks are snapped in', () => {
  const project = solvedLesson8();
  expect(hasBadgeEvidence(project, 'usedTranspose', LESSON_8)).toBe(false);
  expect(hasBadgeEvidence(project, 'changedAnimationTurn', LESSON_8)).toBe(false);
  project.blocks.call5 = { name: 'logic.do', slots: { name: 'action1' }, next: 'b34' };
  project.blocks.b34 = { name: 'turtle.right', slots: { degrees: 144 }, next: 'b36' };
  snapIn(project, ['b34', 'b36']);
  expect(hasBadgeEvidence(project, 'usedTranspose', LESSON_8)).toBe(true);
  expect(hasBadgeEvidence(project, 'changedAnimationTurn', LESSON_8)).toBe(true);
});

test('addedHarmonyVoice is earned by a second Start stack', () => {
  const project = solvedLesson8();
  expect(hasBadgeEvidence(project, 'addedHarmonyVoice', LESSON_8)).toBe(false);
  addStack(project, 'harmony', { name: 'logic.start' });
  expect(hasBadgeEvidence(project, 'addedHarmonyVoice', LESSON_8)).toBe(true);
});
