import { makeFraction } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import currentPitch from '../blocks/current-pitch';
import flat from '../blocks/flat';
import hertz from '../blocks/hertz';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import pitchAs from '../blocks/pitch-as';
import pitchNumber from '../blocks/pitch-number';
import rest from '../blocks/rest';
import scalarDeltaPitch from '../blocks/scalar-delta-pitch';
import setKey from '../blocks/set-key';
import sharp from '../blocks/sharp';
import stepPitch from '../blocks/step-pitch';
import transpose from '../blocks/transpose';
import { makeFakeWorld, mouthOf, runBlock, runInside } from './fake-world';

const SOL_4 = { name: 'sol', octave: 4 };
const QUARTER_SECONDS = 2 / 3; // a 1/4 note at the default 90 beats per minute

test('a note books its pitch at the thread time, for its length in seconds, then waits until it ends', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: SOL_4 }])] });

  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toEqual([
    {
      channel: '1/sound.electronic-synth',
      instrument: 'sound.electronic-synth',
      hz: expect.closeTo(392, 0) as number,
      at: 0,
      length: QUARTER_SECONDS,
      volume: 50,
    },
  ]);
  expect(world.now).toBe(QUARTER_SECONDS);
});

test('a note sends music.notePlayed with its pitches, times and place in the music', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: SOL_4 }])] });

  runBlock(note, world, { value: '1/2' });

  expect(world.sent).toEqual([
    {
      name: 'music.notePlayed',
      runTime: 0,
      data: {
        thread: 1,
        pitches: ['sol 4'],
        drums: [],
        instrument: 'sound.electronic-synth',
        start: 0,
        length: 2 * QUARTER_SECONDS,
        wholeNotesPlayed: '0',
        noteValue: '1/2',
        block: 'block1',
        pitchBlocks: ['block1'],
        drumBlocks: [],
        hz: [expect.closeTo(391.995, 3)],
      },
    },
  ]);
});

test('Many pitches in one note: a chord, every pitch booked at the same time', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: 'C4' }], [pitch, { pitch: 'E4' }], [pitch, { pitch: 'G4' }])],
  });

  runBlock(note, world, { value: 1 });

  expect(world.sound.notes.map((booking) => booking.at)).toEqual([0, 0, 0]);
  expect(world.sent[0]?.data).toMatchObject({ pitches: ['C 4', 'E 4', 'G 4'] });
});

test('A pitch block outside any note: plays as a 1/4 note', () => {
  const world = makeFakeWorld();

  runBlock(pitch, world, { pitch: SOL_4 });

  expect(world.sound.notes).toMatchObject([{ at: 0, length: QUARTER_SECONDS }]);
  expect(world.now).toBe(QUARTER_SECONDS);
});

test('A note with no pitch inside: acts as a rest of that length', () => {
  const world = makeFakeWorld();

  runBlock(note, world, { value: '1/2' });

  expect(world.sound.notes).toEqual([]);
  expect(world.now).toBe(2 * QUARTER_SECONDS);
});

test('rest inside a note keeps it silent; outside a note it does nothing and takes no time', () => {
  const inside = makeFakeWorld({ mouths: [mouthOf([rest])] });
  runBlock(note, inside, { value: 1 });
  const outside = makeFakeWorld();
  runBlock(rest, outside);

  expect(inside.sound.notes).toEqual([]);
  expect(inside.now).toBe(4 * QUARTER_SECONDS);
  expect(outside.now).toBe(0);
  expect(outside.sent).toEqual([]);
});

test('A note inside a note: the inner one plays first, then the outer one plays its own pitches', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([pitch, { pitch: 'C4' }], [note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: 'E4' }]),
    ],
  });

  runBlock(note, world, { value: '1/4' });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['E 4'], start: 0 },
    { pitches: ['C 4'], start: QUARTER_SECONDS },
  ]);
});

test('Note length 0 or negative: an error on that block, "note length must be more than 0"', () => {
  expect(() => runBlock(note, makeFakeWorld(), { value: 0 })).toThrow(FakeFailure);
  expect(() => runBlock(note, makeFakeWorld(), { value: '-1/4' })).toThrow('noteValueNotPositive');
});

test('Note length not a number: an error on that block', () => {
  expect(() => runBlock(note, makeFakeWorld(), { value: 'long' })).toThrow('notNoteValue');
});

test('a pitch slot holding something that is not a pitch stops the thread with a kind error', () => {
  expect(() => runBlock(pitch, makeFakeWorld(), { pitch: 'loud' })).toThrow('notPitch');
});

test('Pitch outside hearing range: not played, and the thread keeps its timing', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([hertz, { hz: 25000 }], [hertz, { hz: 10 }])] });

  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toEqual([]);
  expect(world.now).toBe(QUARTER_SECONDS);
});

test('Very short notes (1/256 at 300 BPM): booked, and the thread time stays exact', () => {
  const world = makeFakeWorld({
    settings: { tempo: 300 },
    mouths: [mouthOf([pitch, { pitch: SOL_4 }])],
  });

  runBlock(note, world, { value: '1/256' });

  expect(world.sound.notes).toMatchObject([{ at: 0, length: 240 / (256 * 300) }]);
  expect(world.now).toBe(240 / (256 * 300));
});

test('hertz inside a transpose moves too, read as its nearest pitch: 440 up 12 is 880', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([hertz, { hz: 440 }])] });

  runBlock(transpose, world, { semitones: 12 });

  expect(world.sound.notes).toMatchObject([{ hz: 880 }]);
});

test('a number up to 12 in the pitch block is a degree of the scale above the tonic in octave 4: 5 is G4, and 4 in G major is C5', () => {
  const world = makeFakeWorld();
  runBlock(pitch, world, { pitch: 5 });
  runBlock(setKey, world, { key: 'G', mode: 'major' });
  runBlock(pitch, world, { pitch: 4 });
  const notes = world.sent.filter((sent) => sent.name === 'music.notePlayed');

  expect(notes.map((sent) => sent.data)).toMatchObject([
    { pitches: ['G 4'] },
    { pitches: ['C 5'] },
  ]);
});

test('a number in the pitch block is hertz from 27.5 to 4186.01, and 392 outside that', () => {
  const world = makeFakeWorld();
  runBlock(pitch, world, { pitch: 440 });
  runBlock(pitch, world, { pitch: 5000 });

  expect(world.sound.notes.map((booking) => booking.hz)).toEqual([440, 392]);
});

test('a named pitch below octave 1 plays in octave 1, as pitches stay in octaves 1 to 10', () => {
  const world = makeFakeWorld();

  runBlock(pitch, world, { pitch: { name: 'do', octave: -2 } });

  expect(world.sent[0]?.data).toMatchObject({ pitches: ['do 1'] });
});

test('hertz adds a pitch given in hertz', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([hertz, { hz: 440 }])] });

  runBlock(note, world, { value: '1/4' });

  expect(world.sound.notes).toMatchObject([{ hz: 440 }]);
  expect(world.sent[0]?.data).toMatchObject({ pitches: ['440 Hz'] });
});

test('pitch number 7 is G4, and is named the same whatever the pitch-names setting', () => {
  const solfege = makeFakeWorld({ mouths: [mouthOf([pitchNumber, { number: 7 }])] });
  runBlock(note, solfege, { value: '1/4' });
  const letters = makeFakeWorld({
    settings: { 'pitch-names': 'letters' },
    mouths: [mouthOf([pitchNumber, { number: 0 }])],
  });
  runBlock(note, letters, { value: '1/4' });

  expect(solfege.sent[0]?.data).toMatchObject({ pitches: ['sol 4'] });
  expect(Math.round(solfege.sound.notes[0]?.hz ?? 0)).toBe(392);
  expect(letters.sent[0]?.data).toMatchObject({ pitches: ['do 4'] });
});

test('pitch number 1 in C major is named re♭ 4, as a natural key spells pitch numbers with flats', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitchNumber, { number: 1 }])] });

  runBlock(note, world, { value: '1/4' });

  expect(world.sent[0]?.data).toMatchObject({ pitches: ['re♭ 4'] });
});

test('sharp raises the letter, so sharp mi is mi♯, not fa', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: { name: 'mi', octave: 4 } }])] });

  runBlock(sharp, world);

  expect(world.sent[0]?.data).toMatchObject({ pitches: ['mi♯ 4'] });
});

test('scalar step outside a note steps from sol 4 every time', () => {
  const world = makeFakeWorld();

  runBlock(stepPitch, world, { steps: 1 });
  runBlock(stepPitch, world, { steps: 1 });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['la 4'] },
    { pitches: ['la 4'] },
  ]);
});

test('the last pitch is the first pitch of the last note played', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([pitch, { pitch: 'do 4' }], [pitch, { pitch: 'mi 4' }]),
      mouthOf([stepPitch, { steps: 1 }], [stepPitch, { steps: 2 }]),
    ],
  });

  runBlock(note, world, { value: '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['do 4', 'mi 4'] },
    { pitches: ['re 4', 'mi 4'] },
  ]);
});

test('scalar step moves along the scale from the last pitch: one step up from sol is la', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([pitch, { pitch: SOL_4 }]), mouthOf([stepPitch, { steps: 1 }])],
  });

  runBlock(note, world, { value: '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['sol 4'] },
    { pitches: ['la 4'] },
  ]);
  expect(world.sound.notes[1]?.hz).toBe(440);
});

test('sharp and flat put a sharp or flat on the pitches inside: flat sol is sol♭, not fa♯', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([note, { value: '1/4' }]),
      mouthOf([pitch, { pitch: SOL_4 }]),
    ],
  });

  runBlock(sharp, world);
  runBlock(flat, world);

  expect(world.sent.map((sent) => sent.data)).toMatchObject([
    { pitches: ['sol♯ 4'] },
    { pitches: ['sol♭ 4'] },
  ]);
});

test('current pitch is the last pitch played, and sol 4 before any', () => {
  const world = makeFakeWorld();
  expect(runBlock(currentPitch, world)).toEqual(SOL_4);

  runBlock(pitch, world, { pitch: 'E5' });

  expect(runBlock(currentPitch, world)).toEqual({ name: 'E', octave: 5 });
});

test('inside a note, after a pitch, current pitch is that note pitch, as drawing in a note sees it', () => {
  let seen: unknown;
  const world = makeFakeWorld({
    mouths: [
      function* (ctx) {
        yield* runInside(stepPitch, ctx, { steps: 1 });
        seen = yield* runInside(currentPitch, ctx);
        return undefined;
      },
    ],
  });
  runBlock(pitch, world, { pitch: 'C4' });

  runBlock(note, world, { value: '1/4' });

  expect(seen).toEqual({ name: 'D', octave: 4 });
});

test('pitch as gives a letter, a solfège name, hertz or a pitch number', () => {
  const world = makeFakeWorld();

  expect(runBlock(pitchAs, world, { pitch: SOL_4, as: 'letter' })).toBe('G 4');
  expect(runBlock(pitchAs, world, { pitch: 'A4', as: 'solfege' })).toBe('la 4');
  expect(runBlock(pitchAs, world, { pitch: 'A4', as: 'hertz' })).toBe(440);
  expect(runBlock(pitchAs, world, { pitch: 440, as: 'pitch-number' })).toBe(9);
  expect(runBlock(pitchAs, world, { pitch: SOL_4, as: 'pitch-number' })).toBe(7);
});

test('pitch as gives pitch facts: fa♯ 4 in G major is scale degree 7, pitch class 6, staff y 37.5', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'G', mode: 'major' });
  const as = (fact: string) => runBlock(pitchAs, world, { pitch: 'F#4', as: fact });

  expect(
    ['alphabet', 'letter-class', 'scale-degree', 'scalar-class', 'nth-degree'].map(as),
  ).toEqual(['F♯', 'F', '7', 7, 6]);
  expect(['pitch-class', 'staff-y', 'pitch-to-shade'].map(as)).toEqual([6, 37.5, 50]);
});

test('pitch as alphabet keeps a named pitch spelling: number to pitch 6 gives G♭', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'B', mode: 'major' });

  expect(runBlock(pitchAs, world, { pitch: { name: 'sol♭', octave: 4 }, as: 'alphabet' })).toBe(
    'G♭',
  );
  expect(runBlock(pitchAs, world, { pitch: 'Bb4', as: 'alphabet' })).toBe('B♭');
});

test('scalar change in pitch counts scale steps between the last two notes: sol to do 5 is 3', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf([pitch, { pitch: SOL_4 }]),
      mouthOf([pitch, { pitch: { name: 'do', octave: 5 } }]),
    ],
  });
  expect(runBlock(scalarDeltaPitch, world)).toBe(0);

  runBlock(note, world, { value: '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(runBlock(scalarDeltaPitch, world)).toBe(3);
});

test('two notes in a row start exactly where the last one ended', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([rest]), mouthOf([pitch, { pitch: SOL_4 }])] });

  runBlock(note, world, { value: makeFraction(1, 3) });
  runBlock(note, world, { value: makeFraction(1, 3) });

  expect(world.sound.notes[0]?.at).toBe((4 * QUARTER_SECONDS) / 3);
});
