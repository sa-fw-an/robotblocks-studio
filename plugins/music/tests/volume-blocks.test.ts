import { expect, test } from 'vitest';
import accent from '../blocks/accent';
import changeMasterVolume from '../blocks/change-master-volume';
import instrumentVolume from '../blocks/instrument-volume';
import instrumentVolumeFor from '../blocks/instrument-volume-for';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import setInstrument from '../blocks/set-instrument';
import setInstrumentVolume from '../blocks/set-instrument-volume';
import setMasterVolume from '../blocks/set-master-volume';
import setPan from '../blocks/set-pan';
import setVolume from '../blocks/set-volume';
import volume from '../blocks/volume';
import { MUSIC_TEMPLATES } from '../templates';
import { makeFakeWorld, mouthOf, runBlock } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const NOTE_OF_SOL = mouthOf([note, { value: '1/4' }]);
const PITCH_SOL = mouthOf([pitch, { pitch: SOL_4 }]);

test('accent makes the notes inside louder by a percent, then the volume goes back', () => {
  const world = makeFakeWorld({ mouths: [NOTE_OF_SOL, PITCH_SOL] });

  runBlock(accent, world, { change: 50 });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([75, 50]);
});

test('accent below 0 makes the notes softer, and never louder than 100', () => {
  const world = makeFakeWorld({
    mouths: [PITCH_SOL, mouthOf([accent, { change: 400 }]), PITCH_SOL],
  });

  runBlock(accent, world, { change: -50 });
  runBlock(setVolume, world, { volume: 80 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([25, 100]);
});

test('accent also scales an instrument with its own volume, as accent scales every instrument', () => {
  const world = makeFakeWorld({ mouths: [PITCH_SOL] });
  runBlock(setInstrumentVolume, world, { instrument: 'sound.electronic-synth', volume: 40 });

  runBlock(accent, world, { change: 50 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([60]);
});

test('set pan pans every note this thread plays from then on', () => {
  const world = makeFakeWorld();
  runBlock(pitch, world, { pitch: SOL_4 });

  runBlock(setPan, world, { pan: -60 });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.pan)).toEqual([undefined, -60]);
});

test("set instrument volume plays that instrument at its own volume, and others at the note's", () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf(
        [setInstrumentVolume, { instrument: 'sound.piano', volume: 90 }],
        [pitch, { pitch: SOL_4 }],
      ),
    ],
  });

  runBlock(setInstrument, world, { instrument: 'sound.piano' });
  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([90, 50]);
});

test('set instrument volume of an instrument not in use keeps the notes after it on the same one', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf(
        [setInstrumentVolume, { instrument: 'sound.trumpet', volume: 80 }],
        [pitch, { pitch: SOL_4 }],
      ),
    ],
  });

  runBlock(setInstrument, world, { instrument: 'sound.saxophone' });

  expect(world.sound.notes.map((booking) => booking.instrument)).toEqual(['sound.saxophone']);
});

test('volume gives the master volume: 100 until set master volume runs', () => {
  const world = makeFakeWorld();
  expect(runBlock(volume, world)).toBe(100);

  runBlock(setMasterVolume, world, { volume: 30 });
  runBlock(setVolume, world, { volume: 80 });

  expect(runBlock(volume, world)).toBe(30);
});

test('change master volume adds to the master volume, which stays from 0 to 100', () => {
  const world = makeFakeWorld();
  runBlock(setMasterVolume, world, { volume: 30 });

  runBlock(changeMasterVolume, world, { by: -10 });
  expect(runBlock(volume, world)).toBe(20);

  runBlock(changeMasterVolume, world, { by: 90 });
  expect(runBlock(volume, world)).toBe(100);
  expect(world.sound.masterVolumes.map((change) => change.volume)).toEqual([30, 20, 100]);
});

test('instrument volume gives the volume notes on that instrument play at now', () => {
  const world = makeFakeWorld();
  expect(runBlock(instrumentVolume, world, { instrument: 'sound.piano' })).toBe(50);

  runBlock(setInstrumentVolume, world, { instrument: 'sound.piano', volume: 20 });

  expect(runBlock(instrumentVolume, world, { instrument: 'sound.piano' })).toBe(20);
  expect(runBlock(instrumentVolume, world, { instrument: 'sound.flute' })).toBe(50);
});

test('an instrument slot holding something that is not a name stops the thread', () => {
  const world = makeFakeWorld();

  expect(() => runBlock(setInstrumentVolume, world, { instrument: 3, volume: 20 })).toThrow(
    'notInstrument',
  );
  expect(() => runBlock(instrumentVolume, world, { instrument: 3 })).toThrow('notInstrument');
});

test('the volume quick picks are dynamics, ppp 10 to fff 100', () => {
  expect(setVolume.slots).toMatchObject({
    volume: { quickPicks: [10, 20, 30, 40, 50, 60, 80, 100] },
  });
});

test('instrument volume for plays that instrument at its volume inside, then puts it back', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([setInstrument, { instrument: 'sound.piano' }])],
  });
  runBlock(setInstrumentVolume, world, { instrument: 'sound.piano', volume: 70 });

  runBlock(instrumentVolumeFor, world, { instrument: 'sound.piano', volume: 10 });

  expect(runBlock(instrumentVolume, world, { instrument: 'sound.piano' })).toBe(70);
});

test('instrument volume for changes only the notes on its instrument', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([setInstrument, { instrument: 'sound.piano' }], [pitch, { pitch: SOL_4 }]),
      PITCH_SOL,
    ],
  });

  runBlock(instrumentVolumeFor, world, { instrument: 'sound.piano', volume: 10 });

  expect(world.sound.notes.map((booking) => booking.volume)).toEqual([10, 50]);
});

test('the dynamics ppp to fff are set volume holders from 10 to 100', () => {
  const dynamics = MUSIC_TEMPLATES.filter((template) => template.palette === 'volume');

  expect(dynamics.map((template) => [template.name, template.block])).toEqual([
    ['ppp', { name: 'music.set-volume', slots: { volume: 10 } }],
    ['pp', { name: 'music.set-volume', slots: { volume: 20 } }],
    ['p', { name: 'music.set-volume', slots: { volume: 30 } }],
    ['mp', { name: 'music.set-volume', slots: { volume: 40 } }],
    ['mf', { name: 'music.set-volume', slots: { volume: 50 } }],
    ['f', { name: 'music.set-volume', slots: { volume: 60 } }],
    ['ff', { name: 'music.set-volume', slots: { volume: 80 } }],
    ['fff', { name: 'music.set-volume', slots: { volume: 100 } }],
  ]);
});
