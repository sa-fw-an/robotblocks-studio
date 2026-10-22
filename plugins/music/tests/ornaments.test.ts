import { makeFraction } from '@rbs/plugin-api';
import type { BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import glide from '../blocks/glide';
import dot from '../blocks/dot';
import neighbour from '../blocks/neighbour';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import semitoneNeighbour from '../blocks/semitone-neighbour';
import setTemperament from '../blocks/set-temperament';
import slur from '../blocks/slur';
import slurFactor from '../blocks/slur-factor';
import staccato from '../blocks/staccato';
import staccatoFactor from '../blocks/staccato-factor';
import { C4_SEMITONE, hertzOf } from '../pitch-hertz';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const LA_4 = { name: 'la', octave: 4 };
// At the default 90 beats per minute a 1/16 note lasts 1/6 s.
const SIXTEENTH_SECONDS = 1 / 6;

function readInside(holder: BlockDefinition, valueBlock: BlockDefinition, length: string) {
  let inside: unknown;
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        inside = yield* runInside(valueBlock, ctx);
        return undefined;
      },
    ],
  });
  runBlock(holder, world, { length });
  return inside;
}

test('neighbour plays each note as one note with three parts, as v3 does: the note, a step away, the note', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: SOL_4 }])],
  });

  runBlock(neighbour, world, { steps: 1, value: '1/16' });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['sol 4'], noteValue: '1/4' },
  ]);
  expect(world.sound.notes.map((booking) => [booking.at, booking.length])).toEqual([
    [0, SIXTEENTH_SECONDS],
    [SIXTEENTH_SECONDS, SIXTEENTH_SECONDS],
    [SIXTEENTH_SECONDS * 2, SIXTEENTH_SECONDS * 2],
  ]);
  expect(world.sound.notes[1]?.hz).toBeCloseTo(440);
});

test('the neighbour parts are made longer by a dot around them, as v3 scales them by the dot', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([dot, { dots: 1 }]),
      mouthOf([note, { value: '1/2' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(neighbour, world, { steps: 1, value: '1/16' });

  expect(world.sound.notes[1]?.at).toBeCloseTo(SIXTEENTH_SECONDS * 1.5);
});

test('semitone neighbour visits the pitch a semitone away, like v3 semitone neighbor', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: SOL_4 }])],
  });

  runBlock(semitoneNeighbour, world, { steps: 1, value: '1/16' });

  expect(world.sound.notes[1]?.hz).toBeCloseTo(440 * 2 ** (-1 / 12));
});

test("the neighbour pitch is tuned in the thread's temperament, like the note", () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: SOL_4 }])],
  });
  runBlock(setTemperament, world, { temperament: 'just', base: { name: 'C', octave: 4 } });

  runBlock(neighbour, world, { steps: 1, value: '1/16' });

  const c4Hertz = hertzOf(C4_SEMITONE, 440);
  expect(world.sound.notes[1]?.hz).toBeCloseTo((c4Hertz * 5) / 3, 10);
});

test('a note too short for its neighbour plays as it is', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/16' }]), mouthOf([pitch, { pitch: SOL_4 }])],
  });

  runBlock(neighbour, world, { steps: 1, value: '1/16' });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([{ pitches: ['sol 4'] }]);
});

test('glide slides each note in from the first pitch of the note before it', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([pitch, { pitch: LA_4 }]),
    ],
  });

  runBlock(glide, world, { length: '1/16' });

  const [first, second] = world.sound.notes;
  expect(first?.glide).toBeUndefined();
  expect(second?.glide).toEqual({ fromHz: first?.hz, seconds: SIXTEENTH_SECONDS });
});

test('staccato factor gives 1 over the staccato length, as v3 does: 32 for 1/32, and 0 outside', () => {
  expect(readInside(staccato, staccatoFactor, '1/32')).toEqual(makeFraction(32, 1));
  expect(runBlock(staccatoFactor, makeFakeWorld())).toBe(0);
});

test('slur factor gives 1 over the slur length, as v3 does: 16 for 1/16, and 0 outside', () => {
  expect(readInside(slur, slurFactor, '1/16')).toEqual(makeFraction(16, 1));
  expect(runBlock(slurFactor, makeFakeWorld())).toBe(0);
});

test('inside a slur, staccato factor is minus the slur factor, as on the one v3 list', () => {
  expect(readInside(slur, staccatoFactor, '1/16')).toEqual(makeFraction(-16, 1));
});

test('the innermost of staccato and slur decides, as in v3: a slur inside a staccato slurs', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([slur, { length: '1/16' }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(staccato, world, { length: '1/32' });

  expect(world.sound.notes[0]?.length).toBeCloseTo((2 / 3) * (5 / 4));
});
