import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { ScoreKey, ScorePart, ScorePitch, WrittenNote } from '../../score/services';
import { planCondensedScore, TREBLE_LOWEST_STEP } from '../condensed-score';
import type { CondensedGrandStaff, CondensedInput } from '../condensed-score';
import { TREBLE_MIDDLE } from '../staff-layout';
import { scoreDrumAt } from './score-drums';

const C_MAJOR: ScoreKey = { tonic: { step: 'C', alter: 0 }, mode: 'major', fifths: 0 };
const FOUR_FOUR = { beatsPerBar: 4, beatValue: makeFraction(1, 4), top: 4, bottom: 4 };
const THREE_FOUR = { beatsPerBar: 3, beatValue: makeFraction(1, 4), top: 3, bottom: 4 };

// A pitch like `C5` or `F#3`.
function pitch(name: string): ScorePitch {
  const alter = name.includes('#') ? 1 : 0;
  return { step: name.charAt(0), alter, octave: Number(name.at(-1)) };
}

// A note of one value whose pitch blocks are named after the part and the pitch, like `a-C5`.
function note(part: string, bottom: number, names: string[], at = 0): WrittenNote {
  const value = makeFraction(1, bottom);
  const pitchBlocks = names.map((name) => `${part}-${name}`);
  return {
    pitches: names.map(pitch),
    drums: [],
    value,
    dots: 0,
    length: value,
    isTiedToNext: false,
    source: { at, seconds: 0.5, block: `${part}-note`, pitchBlocks, drumBlocks: [] },
  };
}

function partOf(notes: WrittenNote[], meter = FOUR_FOUR): ScorePart {
  return { name: '', clef: 'treble', key: C_MAJOR, meter, measures: [{ notes }] };
}

function pitched(thread: number, part: ScorePart): CondensedInput {
  return { thread, written: { pitch: part, tempo: 90 } };
}

function grandOf(threads: CondensedInput[]): CondensedGrandStaff {
  const condensed = planCondensedScore(threads);
  if (!condensed.isAvailable || condensed.grand === undefined) throw new Error('no grand staff');
  return condensed.grand;
}

// Each head's block, with whether its stem points up and whether it moved right.
function headsOf(grand: CondensedGrandStaff) {
  return grand.voices.flatMap((voice) =>
    voice.notes.flatMap((written) =>
      (voice.heads.get(written) ?? []).map((head) => ({
        block: head.sound.block,
        thread: head.thread,
        step: head.sound.step,
        isUp: voice.stemUp.get(written),
        isShifted: voice.shifted.has(written),
      })),
    ),
  );
}

test('two parts high and low land on the treble and bass staves', () => {
  const high = partOf([note('a', 1, ['E5'])]);
  const low = partOf([note('b', 1, ['C3'])]);

  const heads = headsOf(grandOf([pitched(1, high), pitched(2, low)]));

  expect(heads.find((head) => head.block === 'a-E5')?.step).toBeGreaterThan(TREBLE_MIDDLE);
  expect(heads.find((head) => head.block === 'b-C3')?.step).toBeLessThan(TREBLE_LOWEST_STEP);
  expect(grandOf([pitched(1, high), pitched(2, low)]).plan.clef).toBe('grand');
});

test('two parts on one staff get up and down stems by height', () => {
  const low = partOf([note('a', 4, ['E4'])]);
  const high = partOf([note('b', 4, ['C5'])]);

  const heads = headsOf(grandOf([pitched(1, low), pitched(2, high)]));

  expect(heads.find((head) => head.block === 'b-C5')?.isUp).toBe(true);
  expect(heads.find((head) => head.block === 'a-E4')?.isUp).toBe(false);
});

test('a unison of one value shares a head, with both stems', () => {
  const first = partOf([note('a', 4, ['G4'])]);
  const second = partOf([note('b', 4, ['G4'])]);

  const heads = headsOf(grandOf([pitched(1, first), pitched(2, second)]));

  expect(heads.map(({ isUp, isShifted }) => ({ isUp, isShifted }))).toEqual([
    { isUp: true, isShifted: false },
    { isUp: false, isShifted: false },
  ]);
});

test('a unison of two values moves the lower voice a head to the right', () => {
  const first = partOf([note('a', 2, ['G4'])]);
  const second = partOf([note('b', 4, ['G4'])]);

  const heads = headsOf(grandOf([pitched(1, first), pitched(2, second)]));

  expect(heads.filter((head) => head.isShifted).map((head) => head.isUp)).toEqual([false]);
});

test('a part crossing middle C moves from the treble to the bass staff', () => {
  const crossing = partOf([note('a', 2, ['D4'], 0), note('a', 2, ['B3'], 1)]);

  const heads = headsOf(grandOf([pitched(1, crossing)]));

  // Alone on its staff, each note points its stem by the staff it is on: up below each middle line, down at B3.
  expect(heads.map(({ step, isUp }) => ({ step, isUp }))).toEqual([
    { step: 29, isUp: true },
    { step: 27, isUp: false },
  ]);
});

test('three parts with one rhythm on a staff: the upper two share one up stem as a chord', () => {
  const parts = [
    pitched(1, partOf([note('a', 4, ['E5'])])),
    pitched(2, partOf([note('b', 4, ['C5'])])),
    pitched(3, partOf([note('c', 4, ['E4'])])),
  ];

  const grand = grandOf(parts);

  expect(grand.voices.map((voice) => voice.notes[0]?.sounds.length)).toEqual([2, 1]);
  expect(headsOf(grand).map(({ thread, isUp }) => ({ thread, isUp }))).toEqual([
    { thread: 1, isUp: true },
    { thread: 2, isUp: true },
    { thread: 3, isUp: false },
  ]);
});

test('drums stay on their own staves, off the grand staff', () => {
  const kit = partOf([{ ...note('d', 4, []), drums: [scoreDrumAt('drums.snare', 'C5')] }]);
  const drummer: CondensedInput = { thread: 2, written: { kit, tempo: 90 } };

  const condensed = planCondensedScore([pitched(1, partOf([note('a', 4, ['C5'])])), drummer]);

  expect(condensed.isAvailable && condensed.drumThreads).toEqual([drummer]);
  const grand = condensed.isAvailable ? condensed.grand : undefined;
  expect(grand === undefined ? [] : headsOf(grand).map(({ block }) => block)).toEqual(['a-C5']);
});

test('parts in different meters make the condensed score unavailable', () => {
  const inFour = partOf([note('a', 4, ['C5'])]);
  const inThree = partOf([note('b', 4, ['C3'])], THREE_FOUR);

  expect(planCondensedScore([pitched(1, inFour), pitched(2, inThree)])).toEqual({
    isAvailable: false,
  });
});

test('an accidental from one part carries to another part on the same staff in that bar', () => {
  const sharp = partOf([note('a', 2, ['F#5'], 0), note('a', 2, ['A5'], 1)]);
  const natural = partOf([note('b', 2, ['C5'], 0), note('b', 2, ['F5'], 1)]);

  const grand = grandOf([pitched(1, sharp), pitched(2, natural)]);

  const signs = grand.voices.flatMap((voice) => voice.notes.flatMap((each) => each.sounds));
  expect(signs.find((sound) => sound.block === 'b-F5')?.sign).toBe(0);
});
