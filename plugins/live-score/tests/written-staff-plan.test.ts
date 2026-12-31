import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ScoreKey, ScorePart, ScorePitch, WrittenNote } from '../../score/services';
import { planWrittenStaff } from '../written-staff-plan';
import type { WrittenStaffPlan } from '../written-staff-plan';
import { scoreDrumAt } from './score-drums';

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const G_MAJOR: ScoreKey = { tonic: { step: 'G', alter: 0 }, mode: 'major', fifths: 1 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };
const SIX_EIGHT = { beatsPerBar: 6, beatValue: makeFraction(1, 8), top: 6, bottom: 8 };

// A pitch like `F#4`, `Bb3` or `C5`.
function pitch(name: string): ScorePitch {
  const alter = name.includes('#') ? 1 : name.includes('b') ? -1 : 0;
  return { step: name.charAt(0), alter, octave: Number(name.at(-1)) };
}

function note(bottom: number, names: string[], extra: Partial<WrittenNote> = {}): WrittenNote {
  const value = makeFraction(1, bottom);
  const pitches = names.map(pitch);
  return { pitches, drums: [], value, dots: 0, length: value, isTiedToNext: false, ...extra };
}

function partOf(bars: WrittenNote[][], extra: Partial<ScorePart> = {}): ScorePart {
  const measures = bars.map((notes) => ({ notes }));
  return { name: '', clef: 'treble', key: C_MAJOR, meter: FOUR_FOUR, measures, ...extra };
}

function isFirstStemUp(plan: WrittenStaffPlan): boolean | undefined {
  const first = plan.notes[0];
  return first === undefined ? undefined : plan.stemUp.get(first);
}

function signsOf(part: ScorePart): (number | undefined)[] {
  const plan = planWrittenStaff(part, 'pitch', 90);
  return plan.notes.flatMap((planned) => planned.sounds.map((sound) => sound.sign));
}

test('an accidental lasts to the end of its bar, and a natural cancels it', () => {
  const bar = [note(4, ['F#4']), note(4, ['F#4']), note(4, ['F4']), note(4, ['F4'])];

  expect(signsOf(partOf([bar, [note(4, ['F4'])]]))).toEqual([
    1,
    undefined,
    0,
    undefined,
    undefined,
  ]);
});

test('the key signature counts: in G major an F sharp needs no sign and an F natural does', () => {
  const bar = [note(2, ['F#4']), note(2, ['F4'])];

  expect(signsOf(partOf([bar], { key: G_MAJOR }))).toEqual([undefined, 0]);
});

test('a note tied over a bar line needs no accidental, and the next one in that bar follows the key', () => {
  const bars = [[note(1, ['C#5'], { isTiedToNext: true })], [note(2, ['C#5']), note(2, ['C#5'])]];

  expect(signsOf(partOf(bars))).toEqual([1, undefined, 1]);
});

test('eighth notes are beamed by the beat: twos in 4/4, threes in 6/8 and sixes in 6/4', () => {
  const sixFour = { beatsPerBar: 6, beatValue: makeFraction(1, 4), top: 6, bottom: 4 };
  const beamsOf = (meter: ScorePart['meter'], count: number) => {
    const bar = Array.from({ length: count }, () => note(8, ['C5']));
    const plan = planWrittenStaff(partOf([bar], { meter }), 'pitch', 90);
    return plan.beams.map((group) => group.length);
  };

  expect(beamsOf(FOUR_FOUR, 4)).toEqual([2, 2]);
  expect(beamsOf(SIX_EIGHT, 6)).toEqual([3, 3]);
  expect(beamsOf(sixFour, 12)).toEqual([6, 6]);
});

test('beats shorter than a quarter join in twos, with a three in an odd meter', () => {
  const beamsOf = (beatsPerBar: number, bottom: number) => {
    const meter = { beatsPerBar, beatValue: makeFraction(1, bottom), top: beatsPerBar, bottom };
    const bar = Array.from({ length: beatsPerBar }, () => note(bottom, ['C5']));
    const plan = planWrittenStaff(partOf([bar], { meter }), 'pitch', 90);
    return plan.beams.map((group) => group.length);
  };

  expect(beamsOf(3, 8)).toEqual([3]);
  expect(beamsOf(4, 8)).toEqual([2, 2]);
  expect(beamsOf(5, 8)).toEqual([3, 2]);
  expect(beamsOf(7, 8)).toEqual([2, 2, 3]);
  expect(beamsOf(9, 8)).toEqual([3, 3, 3]);
  expect(beamsOf(11, 16)).toEqual([2, 2, 2, 2, 3]);
});

test('a rest breaks a beam', () => {
  const bar = [note(8, ['C5']), note(8, []), note(8, ['C5']), note(8, ['C5']), note(2, ['C5'])];

  const plan = planWrittenStaff(partOf([bar]), 'pitch', 90);

  expect(plan.beams.map((group) => group.length)).toEqual([2]);
});

test('stems go up below the middle line and down on or above it; a beamed group shares one', () => {
  const bar = [note(4, ['G4']), note(4, ['B4']), note(8, ['E4']), note(8, ['A5']), note(4, ['D5'])];

  const plan = planWrittenStaff(partOf([bar]), 'pitch', 90);

  expect(plan.notes.map((planned) => plan.stemUp.get(planned))).toEqual([
    true,
    false,
    false,
    false,
    false,
  ]);
});

test('a chord has one stem, turned by the note farthest from the middle line', () => {
  const plan = planWrittenStaff(partOf([[note(1, ['E4', 'C5'])]]), 'pitch', 90);

  expect(isFirstStemUp(plan)).toBe(true);
});

test('each drum sits on the line or space the score gives it, with its head and block', () => {
  const snare = scoreDrumAt('drums.snare', 'C5');
  const hiHat = scoreDrumAt('drums.hi-hat', 'G5', 'x');
  const source = { at: 0, seconds: 0.5, block: 'n1', pitchBlocks: [], drumBlocks: ['d1', 'd2'] };
  const hit = { ...note(4, []), drums: [snare, hiHat], source };

  const plan = planWrittenStaff(partOf([[hit]], { clef: 'percussion' }), 'drum', 90);

  expect(plan.notes[0]?.sounds.map(({ step, block, drum }) => [step, block, drum?.head])).toEqual([
    [35, 'd1', 'normal'],
    [39, 'd2', 'x'],
  ]);
  expect(isFirstStemUp(plan)).toBe(true);
});

test('the percussion line is a one-line staff, its sounds on the line with stems up', () => {
  const gong = scoreDrumAt('drums.gong', 'B4');
  const hit = { ...note(4, []), drums: [gong] };

  const plan = planWrittenStaff(partOf([[hit]], { clef: 'percussion-line' }), 'line', 90);

  expect(plan.clef).toBe('line');
  expect(plan.notes[0]?.sounds.map(({ step }) => step)).toEqual([34]);
  expect(isFirstStemUp(plan)).toBe(true);
});

test('a tuplet of one note in the next beat does not join the beam of the note before it', () => {
  const tuplet = { actual: 3, normal: 2, place: 'only' as const };
  const alone = note(8, ['C5'], { length: makeFraction(1, 12), tuplet });
  const bar = [note(8, ['C5']), note(8, ['C5']), alone];

  const plan = planWrittenStaff(partOf([bar]), 'pitch', 90);

  expect(plan.beams.map((group) => group.length)).toEqual([2]);
});

test('the notes of a tuplet group from its first to its last', () => {
  const triplet = (place: 'first' | 'middle' | 'last') =>
    note(8, ['C5'], { length: makeFraction(1, 12), tuplet: { actual: 3, normal: 2, place } });
  const bar = [triplet('first'), triplet('middle'), triplet('last'), note(4, ['C5'])];

  const plan = planWrittenStaff(partOf([bar]), 'pitch', 90);

  expect(plan.tuplets.map((group) => group.length)).toEqual([3]);
  expect(plan.beams.map((group) => group.length)).toEqual([3]);
});

test('a tie on one pitch of a chord joins only that pitch, and the fresh pitch after it keeps its sign', () => {
  const bars = [[note(1, ['C#5', 'E5'], { tiedPitches: [0] })], [note(1, ['C#5', 'G#4'])]];

  const plan = planWrittenStaff(partOf(bars), 'pitch', 90);

  const tiedSounds = plan.ties.map(([from]) => from.sounds.filter((sound) => sound.isTiedOn));
  expect(tiedSounds.map((sounds) => sounds.map((sound) => sound.pitch))).toEqual([[pitch('C#5')]]);
  expect(signsOf(partOf(bars))).toEqual([1, undefined, undefined, 1]);
});

test('a pickup is bar 0 and starts that far before the end of its bar', () => {
  const part = partOf([[note(4, ['C5'])], [note(1, ['D5'])]], { pickup: makeFraction(1, 4) });

  const plan = planWrittenStaff(part, 'pitch', 90);

  expect(plan.notes.map(({ bar, place }) => [bar, place])).toEqual([
    [0, makeFraction(3, 4)],
    [1, makeFraction(0, 1)],
  ]);
});
