import { expect, test } from 'vitest';
import crescendo from '../blocks/crescendo';
import decrescendo from '../blocks/decrescendo';
import movableDo from '../blocks/movable-do';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import scalarInterval from '../blocks/scalar-interval';
import setInstrument from '../blocks/set-instrument';
import setInstrumentVolume from '../blocks/set-instrument-volume';
import setKey from '../blocks/set-key';
import setMasterVolume from '../blocks/set-master-volume';
import setVolume from '../blocks/set-volume';
import slur from '../blocks/slur';
import staccato from '../blocks/staccato';
import vibrato from '../blocks/vibrato';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const NOTE_OF_SOL = [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: SOL_4 }])];

test('set key and movable do make do the first note of the key, G3 for do 4 in G major as in v3', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'G', mode: 'major' });
  runBlock(movableDo, world, { on: true });

  runBlock(pitch, world, { pitch: { name: 'do', octave: 4 } });

  expect(Math.round(world.sound.notes[0]?.hz ?? 0)).toBe(196);
});

test('Movable do on vs off: changes what "sol" means', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'D', mode: 'major' });
  runBlock(pitch, world, { pitch: SOL_4 });
  runBlock(movableDo, world, { on: true });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => Math.round(booking.hz))).toEqual([392, 440]);
});

test('Key changes mid-song: the next notes use it; notes already booked keep theirs', () => {
  const world = makeFakeWorld();
  runBlock(movableDo, world, { on: true });
  runBlock(pitch, world, { pitch: SOL_4 });
  runBlock(setKey, world, { key: 'D', mode: 'major' });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => Math.round(booking.hz))).toEqual([392, 440]);
});

test('scalar interval adds the pitch that many scale steps away: 4 steps up from sol is re', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(scalarInterval, world, { steps: 4 });

  expect(world.sent[0]?.data).toMatchObject({ pitches: ['sol 4', 're 5'] });
});

test('set instrument plays the notes inside with that instrument, on its own channel', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(setInstrument, world, { instrument: 'sound.piano' });

  expect(world.sound.notes).toMatchObject([
    { instrument: 'sound.piano', channel: '1/sound.piano' },
  ]);
});

test('vibrato wobbles the notes inside once every rate note value', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(vibrato, world, { intensity: 10, rate: '1/16' });

  expect(world.sound.notes).toMatchObject([{ vibrato: { depth: 10, rateHz: 6 } }]);
});

test('staccato makes each note sound only for its length, but keeps the note time', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(staccato, world, { length: '1/32' });

  expect(world.sound.notes).toMatchObject([{ length: 1 / 12 }]);
  expect(world.now).toBe(2 / 3);
});

test('slur makes each note sound longer, so it runs into the next', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(slur, world, { length: '1/16' });

  expect(world.sound.notes).toMatchObject([{ length: 2 / 3 + 1 / 6 }]);
  expect(world.now).toBe(2 / 3);
});

test('set volume plays the notes inside at that volume, and puts it back after', () => {
  const world = makeFakeWorld({ mouths: NOTE_OF_SOL });

  runBlock(setVolume, world, { volume: 80 });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([80, 50]);
});

test('crescendo makes each note louder than the one before, and a negative change softer', () => {
  const louder = makeFakeWorld({
    mouths: [
      mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }]),
    ],
  });
  runBlock(crescendo, louder, { change: 10 });
  const softer = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }])],
  });
  runBlock(crescendo, softer, { change: -60 });

  expect(louder.sound.notes.map((booking) => booking.volume)).toEqual([50, 60, 70]);
  expect(softer.sound.notes.map((booking) => booking.volume)).toEqual([50, 0]);
});

test("inside a crescendo each note swells over its length to the next note's volume, as in v3", () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }])],
  });

  runBlock(crescendo, world, { change: 10 });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.endVolume)).toEqual([60, 70, undefined]);
});

test('after a crescendo the volume goes back to what it was before, as in v3', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }])],
  });

  runBlock(crescendo, world, { change: 10 });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([50, 60, 50]);
});

test('crescendo also makes an instrument with its own volume louder each note, as in v3', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }])],
  });
  runBlock(setInstrumentVolume, world, { instrument: 'sound.electronic-synth', volume: 30 });

  runBlock(crescendo, world, { change: 10 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([30, 40]);
});

test('decrescendo makes each note softer than the one before, like v3 decrescendo', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }], [pitch, { pitch: SOL_4 }])],
  });

  runBlock(decrescendo, world, { change: 5 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([50, 45]);
});

test('master volume sets the volume of every sound from this thread time on', () => {
  const world = makeFakeWorld();
  world.now = 2;

  runBlock(setMasterVolume, world, { volume: 30 });

  expect(world.sound.masterVolumes).toEqual([{ volume: 30, at: 2 }]);
});
