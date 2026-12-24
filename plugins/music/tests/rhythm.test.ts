import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import dot from '../blocks/dot';
import note from '../blocks/note';
import noteValue from '../blocks/note-value';
import pitch from '../blocks/pitch';
import rhythm from '../blocks/rhythm';
import setPan from '../blocks/set-pan';
import setVolume from '../blocks/set-volume';
import tie from '../blocks/tie';
import tremolo from '../blocks/tremolo';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';
import type { FakeWorld } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const LA_4 = { name: 'la', octave: 4 };
const MI_4 = { name: 'mi', octave: 4 };
const DO_4 = { name: 'do', octave: 4 };
// At the default 90 beats per minute: a whole note is 8/3 s, so 3/8 of one is 1 s and 7/16 is 7/6 s.
const QUARTER_SECONDS = 2 / 3;
const HALF_SECONDS = 4 / 3;

function notesPlayed(world: FakeWorld) {
  return world.sent.filter((sent) => sent.name === 'music.notePlayed').map((sent) => sent.data);
}

test('a dotted 1/4 lasts 3/8, and two dots make it 7/16', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: SOL_4 }])],
  });
  runBlock(dot, world, { dots: 1 });
  const twoDots = makeFakeWorld({ mouths: [mouthOf([note, { value: '1/4' }])] });
  runBlock(dot, twoDots, { dots: 2 });

  expect(notesPlayed(world)).toMatchObject([{ noteValue: '3/8' }]);
  expect(world.now).toBe(1);
  expect(twoDots.now).toBe(7 / 6);
});

test('a dot inside a dot adds up to two dots: a 1/4 lasts 7/16, not 9/16', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([dot, { dots: 1 }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(dot, world, { dots: 1 });

  expect(notesPlayed(world)).toMatchObject([{ noteValue: '7/16' }]);
});

test('tie joins back-to-back notes of the same pitch into one long note', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/8' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes).toMatchObject([{ at: 0, length: 1 }]);
  expect(notesPlayed(world)).toMatchObject([{ noteValue: '3/8' }]);
  expect(world.now).toBe(1);
});

test('tie keeps notes of different pitches apart, each booked and told at its own time', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([pitch, { pitch: LA_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes.map((booking) => booking.at)).toEqual([0, QUARTER_SECONDS]);
  expect(world.sent.map((sent) => sent.runTime)).toEqual([0, QUARTER_SECONDS]);
});

test('tie joins notes of the same pitch even when the second is louder, as only pitches are compared', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [setVolume, { volume: 80 }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes).toMatchObject([{ at: 0, length: HALF_SECONDS, volume: 80 }]);
});

test('a tied note sounds like the second note, which plays the pair: its pan and effects', () => {
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* runInside(note, ctx, { value: '1/4' });
        yield* runInside(setPan, ctx, { pan: 100 });
        yield* runInside(tremolo, ctx, { rate: 10, depth: 50 });
        return undefined;
      },
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes).toMatchObject([
    { at: 0, pan: 100, effects: [{ kind: 'tremolo', rateHz: 10, depth: 50 }] },
  ]);
});

test("known limit: blocks inside a tie run at the tie's start, and only its notes wait", () => {
  const timesSeen: number[] = [];
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* runInside(note, ctx, { value: '1/4' });
        timesSeen.push(ctx.now());
        yield* runInside(note, ctx, { value: '1/4' });
        return undefined;
      },
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([pitch, { pitch: LA_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(timesSeen).toEqual([0]);
  expect(world.sound.notes.map((booking) => booking.at)).toEqual([0, QUARTER_SECONDS]);
});

test('a tie holds the pitch two chords share and strikes the others', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: MI_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: DO_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes.map(({ at, length }) => [at, length])).toEqual([
    [0, HALF_SECONDS],
    [0, QUARTER_SECONDS],
    [QUARTER_SECONDS, QUARTER_SECONDS],
  ]);
  expect(notesPlayed(world)).toMatchObject([
    { pitches: ['sol 4', 'mi 4'], noteValue: '1/4' },
    { pitches: ['sol 4', 'do 4'], noteValue: '1/4' },
  ]);
});

test('the note after a held pitch says which hertz it holds on, so sheet music can tie it', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: MI_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: DO_4 }]),
    ],
  });

  runBlock(tie, world);

  const [first, second] = notesPlayed(world);
  expect(first).not.toHaveProperty('heldHz');
  expect(second).toMatchObject({ heldHz: [world.sound.notes[0]?.hz] });
});

test('a pitch held through three chords names the pitch blocks it is held on from', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: MI_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: DO_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: LA_4 }]),
    ],
  });

  runBlock(tie, world);

  // The fake world names every block block1, so the third chord's sol is held on from two of them.
  const [first, second, third] = notesPlayed(world);
  expect(first).not.toHaveProperty('heldFromBlocks');
  expect(second).toMatchObject({ heldFromBlocks: [['block1'], []] });
  expect(third).toMatchObject({ heldFromBlocks: [['block1', 'block1'], []] });
});

test('a pitch three chords share in a tie is struck once and sounds until the last chord ends', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: MI_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: DO_4 }]),
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: LA_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes).toHaveLength(4);
  expect(world.sound.notes[0]).toMatchObject({ at: 0, length: 3 * QUARTER_SECONDS });
});

test('a tie inside a tie joins all the notes as one tie', () => {
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* runInside(note, ctx, { value: '1/4' });
        yield* runInside(tie, ctx);
        return undefined;
      },
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(tie, world);

  expect(world.sound.notes).toMatchObject([{ length: HALF_SECONDS }]);
});

test('note value gives the value of the note it is inside, and 0 outside a note', () => {
  let inside: unknown;
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        inside = yield* runInside(noteValue, ctx);
        return undefined;
      },
    ],
  });

  runBlock(note, world, { value: '1/8' });

  expect(inside).toEqual(makeFraction(1, 8));
  expect(runBlock(noteValue, makeFakeWorld())).toBe(0);
});

test('a rhythm with a count of 20,000 from a file plays at most 10,000 notes', () => {
  const world = makeFakeWorld();

  runBlock(rhythm, world, { count: 20_000, value: '1/8' });

  expect(notesPlayed(world)).toHaveLength(10_000);
});
