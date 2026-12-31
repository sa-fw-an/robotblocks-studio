import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import dot from '../blocks/dot';
import note from '../blocks/note';
import noteSeconds from '../blocks/note-seconds';
import noteValue from '../blocks/note-value';
import pitch from '../blocks/pitch';
import onEveryNote from '../blocks/on-every-note';
import rhythm from '../blocks/rhythm';
import simpleTuplet from '../blocks/simple-tuplet';
import swing from '../blocks/swing';
import tie from '../blocks/tie';
import waitBeats from '../blocks/wait-beats';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';

const PITCH_OF_SOL = mouthOf([pitch, { pitch: { name: 'sol', octave: 4 } }]);
// At the default 90 beats per minute a 1/4 note lasts 2/3 s.
const QUARTER_SECONDS = 2 / 3;

test('rhythm plays that many notes of one value on sol 4, one after another', () => {
  const world = makeFakeWorld();

  runBlock(rhythm, world, { count: 3, value: '1/8' });

  expect(world.sound.notes.map((booking) => booking.at)).toEqual([
    0,
    QUARTER_SECONDS / 2,
    QUARTER_SECONDS,
  ]);
  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['sol 4'], noteValue: '1/8' },
    { pitches: ['sol 4'], noteValue: '1/8' },
    { pitches: ['sol 4'], noteValue: '1/8' },
  ]);
});

test('note in seconds lasts that many seconds and leaves the place in the music where it was', () => {
  const world = makeFakeWorld({ mouths: [PITCH_OF_SOL, PITCH_OF_SOL] });

  runBlock(noteSeconds, world, { seconds: 1.5 });
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toMatchObject([{ at: 0, length: 1.5 }, { at: 1.5 }]);
  expect(world.now).toBe(1.5 + QUARTER_SECONDS);
  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { wholeNotesPlayed: '0', noteValue: '0' },
    { wholeNotesPlayed: '0', noteValue: '1/4' },
  ]);
});

test('note value gives 0 inside a note in seconds, which has no note value', () => {
  let inside: unknown;
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        inside = yield* runInside(noteValue, ctx);
        return undefined;
      },
    ],
  });

  runBlock(noteSeconds, world, { seconds: 1 });

  expect(inside).toEqual(makeFraction(0, 1));
});

test('wait beats inside a tie is a rest, so the note after it keeps its place', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [waitBeats, { beats: 1 }], [note, { value: '1/4' }]),
      PITCH_OF_SOL,
      PITCH_OF_SOL,
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes).toMatchObject([{ at: 0 }, { at: QUARTER_SECONDS * 2 }]);
});

test('wait beats waits that many beats of the meter, plays nothing and tells nothing', () => {
  const world = makeFakeWorld({ settings: { meter: '6/8' }, mouths: [PITCH_OF_SOL] });

  runBlock(waitBeats, world, { beats: makeFraction(3, 1) });
  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toMatchObject([{ at: QUARTER_SECONDS * 1.5 }]);
  expect(world.sent).toMatchObject([{ data: { wholeNotesPlayed: '3/8' } }]);
});

test('note value outside a note gives the last note value, and 0 before any note', () => {
  const world = makeFakeWorld({ mouths: [PITCH_OF_SOL] });
  expect(runBlock(noteValue, world)).toBe(0);

  runBlock(note, world, { value: '1/8' });

  expect(runBlock(noteValue, world)).toEqual(makeFraction(1, 8));
});

test('note value inside a swung note gives its value before swing', () => {
  const values: unknown[] = [];
  const readValue = function* (ctx: Parameters<typeof runInside>[1]) {
    values.push(yield* runInside(noteValue, ctx));
    return undefined;
  };
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/8' }], [note, { value: '1/8' }]), readValue, readValue],
  });

  runBlock(swing, world, { amount: '1/24', value: '1/8' });

  expect(values).toEqual([makeFraction(1, 8), makeFraction(1, 8)]);
});

test('rhythm ignores the dots around it', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([rhythm, { count: 2, value: '1/8' }])] });

  runBlock(dot, world, { dots: 1 });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { noteValue: '1/8' },
    { noteValue: '1/8' },
  ]);
});

test('rhythm starts no beat hooks', () => {
  const world = makeFakeWorld({
    stacks: { 'logic.action': [{ id: 'clap', slots: { name: 'Clap' } }] },
  });
  runBlock(onEveryNote, world, { action: 'Clap' });

  runBlock(rhythm, world, { count: 2, value: '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(world.ran.map((ran) => ran.runTime)).toEqual([4 / 3]);
});

test('simple tuplet plays that many notes in one value: 3 in a 1/2 are 1/6 each', () => {
  const world = makeFakeWorld();

  runBlock(simpleTuplet, world, { count: 3, value: '1/2' });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['sol 4'], noteValue: '1/6' },
    { pitches: ['sol 4'], noteValue: '1/6' },
    { pitches: ['sol 4'], noteValue: '1/6' },
  ]);
  expect(world.now).toBe(2 * QUARTER_SECONDS);
});
