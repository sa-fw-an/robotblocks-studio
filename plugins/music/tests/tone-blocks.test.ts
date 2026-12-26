import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import chorus from '../blocks/chorus';
import distortion from '../blocks/distortion';
import harmonic from '../blocks/harmonic';
import note from '../blocks/note';
import phaser from '../blocks/phaser';
import pitch from '../blocks/pitch';
import setDefaultInstrument from '../blocks/set-default-instrument';
import setInstrument from '../blocks/set-instrument';
import tremolo from '../blocks/tremolo';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const NOTE_OF_SOL = [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: SOL_4 }])];

test('set default instrument plays every later note with that instrument', () => {
  const world = makeFakeWorld();

  runBlock(setDefaultInstrument, world, { instrument: 'sound.piano' });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes).toMatchObject([{ instrument: 'sound.piano' }]);
});

test('set instrument still picks the instrument for the notes inside it', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(setDefaultInstrument, world, { instrument: 'sound.piano' });
  runBlock(setInstrument, world, { instrument: 'sound.flute' });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.instrument)).toEqual([
    'sound.flute',
    'sound.piano',
  ]);
});

test('set default instrument stops the thread when its value is not an instrument name', () => {
  expect(() => runBlock(setDefaultInstrument, makeFakeWorld(), { instrument: 5 })).toThrow(
    new FakeFailure('notInstrument', { value: 5 }),
  );
});

test('set default instrument inside set instrument changes only the notes after it, at the bottom of the list', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([setDefaultInstrument, { instrument: 'sound.piano' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(setInstrument, world, { instrument: 'sound.flute' });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.instrument)).toEqual([
    'sound.flute',
    'sound.piano',
  ]);
});

test('harmonic 1 swaps each pitch for its 2nd partial: sol 4 plays twice its hertz alone', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(harmonic, world, { harmonic: 1 });

  const sol = 440 * 2 ** (-2 / 12);
  expect(world.sound.notes.map((booking) => booking.hz)).toEqual([sol * 2]);
});

test('only the innermost harmonic counts', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([harmonic, { harmonic: 2 }]), ...NOTE_OF_SOL] });

  runBlock(harmonic, world, { harmonic: 1 });

  const sol = 440 * 2 ** (-2 / 12);
  expect(world.sound.notes.map((booking) => booking.hz)).toEqual([sol * 3]);
});

test('tremolo and distortion inside it put both effects on the note, in a fixed order: distortion first', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([distortion, { amount: 40 }]), ...NOTE_OF_SOL],
  });

  runBlock(tremolo, world, { rate: 10, depth: 50 });

  expect(world.sound.notes[0]?.effects).toEqual([
    { kind: 'distortion', amount: 40 },
    { kind: 'tremolo', rateHz: 10, depth: 50 },
  ]);
});

test('a tremolo inside a tremolo replaces it, as only the innermost of each effect counts', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([tremolo, { rate: 4, depth: 20 }]), ...NOTE_OF_SOL],
  });

  runBlock(tremolo, world, { rate: 10, depth: 50 });

  expect(world.sound.notes[0]?.effects).toEqual([{ kind: 'tremolo', rateHz: 4, depth: 20 }]);
});

test('chorus books its rate, delay and depth with each note inside', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(chorus, world, { rate: 1.5, delay: 3.5, depth: 70 });

  expect(world.sound.notes[0]?.effects).toEqual([
    { kind: 'chorus', rateHz: 1.5, delayMs: 3.5, depth: 70 },
  ]);
});

test('phaser books its rate, octaves and base frequency with each note inside', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(phaser, world, { rate: 0.5, octaves: 3, base: 392 });

  expect(world.sound.notes[0]?.effects).toEqual([
    { kind: 'phaser', rateHz: 0.5, octaves: 3, baseHz: 392 },
  ]);
});

test('a note outside every effect block books no effects', () => {
  const world = makeFakeWorld();

  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes[0]).not.toHaveProperty('effects');
});
