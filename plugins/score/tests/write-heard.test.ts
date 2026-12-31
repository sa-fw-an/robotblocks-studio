import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import type { StartingMusic } from '../../music/services';
import { scoreMeter } from '../measures';
import type { HeardNote } from '../services';
import { writeHeard } from '../write-heard';
import { writeDrum } from './drum-names';

// The music settings a project starts with when it changes none: 90, 4/4, C major, A4 at 440 Hz.
const MUSIC: StartingMusic = {
  tempo: 90,
  meter: { beatsPerBar: 4, beatValue: makeFraction(1, 4) },
  key: { tonic: 'C', mode: 'major' },
  a4: 440,
  instrument: 'sound.electronic-synth',
};

// At 60 quarter notes a minute a whole note lasts 4 seconds.
function heard(start: [number, number], value: [number, number], extra: Partial<HeardNote> = {}) {
  const startFraction = makeFraction(...start);
  const valueFraction = makeFraction(...value);
  const note: HeardNote = {
    pitches: [{ text: 'sol 4', block: 'p1' }],
    drums: [],
    block: 'n1',
    start: startFraction,
    value: valueFraction,
    at: (4 * startFraction.top) / startFraction.bottom,
    seconds: (4 * valueFraction.top) / valueFraction.bottom,
  };
  return { ...note, ...extra };
}

test('a heard note that crosses a bar line is two tied heads, each with its share of the time and its blocks', () => {
  const written = writeHeard(MUSIC, [heard([3, 4], [1, 2])], undefined, writeDrum);
  const heads = written.pitch?.measures.flatMap((measure) => measure.notes) ?? [];
  const tied = heads.filter((head) => head.pitches.length > 0);

  expect(tied.map((head) => [head.source?.at, head.source?.seconds, head.isTiedToNext])).toEqual([
    [3, 1, true],
    [4, 1, false],
  ]);
  expect(tied[1]?.source?.pitchBlocks).toEqual(['p1']);
});

test('a silence before a heard note is a rest timed from the end of the note before', () => {
  const notes = [heard([0, 1], [1, 4]), heard([1, 2], [1, 4])];

  const heads = writeHeard(MUSIC, notes, undefined, writeDrum).pitch?.measures[0]?.notes ?? [];

  expect(heads[1]?.pitches).toEqual([]);
  expect([heads[1]?.source?.at, heads[1]?.source?.seconds]).toEqual([1, 1]);
});

test("a drum an action plays over a note is written at the note, and moves neither staff's bars", () => {
  const drums = { pitches: [], drums: [{ instrument: 'drums.snare', block: 'd1' }] };
  const notes = [
    heard([0, 1], [1, 4]),
    heard([0, 1], [1, 8], drums),
    heard([1, 4], [1, 4]),
    heard([1, 4], [1, 8], drums),
  ];

  const { pitch, kit } = writeHeard(MUSIC, notes, undefined, writeDrum);
  const lengths = (part: typeof kit) => part?.measures[0]?.notes.map(({ length }) => length);

  expect(lengths(pitch)).toEqual([makeFraction(1, 4), makeFraction(1, 4)]);
  expect(kit?.measures[0]?.notes.map((note) => note.drums.length)).toEqual([1, 0, 1]);
  expect(lengths(kit)).toEqual([makeFraction(1, 8), makeFraction(1, 8), makeFraction(1, 8)]);
});

test('heard drums split into the kit and the percussion line, each keeping its own blocks', () => {
  const drums = [
    { instrument: 'drums.snare', block: 'd1' },
    { instrument: 'drums.gong', block: 'd2' },
  ];

  const written = writeHeard(
    MUSIC,
    [heard([0, 1], [1, 4], { pitches: [], drums })],
    undefined,
    writeDrum,
  );

  expect(written.kit?.measures[0]?.notes[0]?.source?.drumBlocks).toEqual(['d1']);
  expect(written.line?.measures[0]?.notes[0]?.source?.drumBlocks).toEqual(['d2']);
  expect(written.pitch).toBeUndefined();
});

test('the key, meter and tempo set before the first heard note are where the parts start', () => {
  const change = {
    key: { tonic: 'D', mode: 'major' },
    meter: scoreMeter({ beatsPerBar: 3, beatValue: makeFraction(1, 4) }),
    tempo: 120,
  };

  const written = writeHeard(MUSIC, [heard([0, 1], [1, 4], { change })], undefined, writeDrum);

  expect(written.pitch?.key.fifths).toBe(2);
  expect(written.pitch?.meter.beatsPerBar).toBe(3);
  expect(written.tempo).toBe(120);
});

test('a heard note with a length in seconds only is left out, and its change waits for the next note', () => {
  const change = { tempo: 120 };
  const notes = [
    heard([0, 1], [1, 4]),
    heard([1, 4], [0, 1], { change }),
    heard([1, 4], [1, 4], { at: 3 }),
  ];

  const written = writeHeard(MUSIC, notes, undefined, writeDrum).pitch?.measures[0]?.notes;

  expect(written?.map((note) => note.change)).toEqual([undefined, change]);
});

test('a heard pitch held on from the note before is tied from that note, not written as a new strike', () => {
  const sol = { text: 'sol 4', hz: 392, block: 'p1' };
  const notes = [
    heard([0, 1], [1, 4], { pitches: [sol, { text: 'mi 4', hz: 329.63, block: 'p2' }] }),
    heard([1, 4], [1, 4], { pitches: [{ ...sol, isHeld: true }] }),
  ];

  const written = writeHeard(MUSIC, notes, undefined, writeDrum).pitch?.measures[0]?.notes;

  expect(written?.[0]?.tiedPitches).toEqual([0]);
});

test('a pickup makes the heard part start with a short bar, and bar 1 after it', () => {
  const notes = [heard([0, 1], [1, 4]), heard([1, 4], [1, 1])];

  const written = writeHeard(MUSIC, notes, makeFraction(1, 4), writeDrum).pitch;

  expect(written?.pickup).toEqual(makeFraction(1, 4));
  expect(written?.measures.map((measure) => measure.notes.length)).toEqual([1, 1]);
});
