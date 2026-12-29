import type { AnySlotValues, BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import arpeggio from '../blocks/arpeggio';
import chord from '../blocks/chord';
import currentInterval from '../blocks/current-interval';
import currentMode from '../blocks/current-mode';
import defineMode from '../blocks/define-mode';
import doubly from '../blocks/doubly';
import hertz from '../blocks/hertz';
import intervalName from '../blocks/interval-name';
import intervalNumber from '../blocks/interval-number';
import key from '../blocks/key';
import measureScalar from '../blocks/measure-scalar';
import measureSemitones from '../blocks/measure-semitones';
import modeLength from '../blocks/mode-length';
import neighbour from '../blocks/neighbour';
import note from '../blocks/note';
import pitch from '../blocks/pitch';
import pitchNumber from '../blocks/pitch-number';
import ratioInterval from '../blocks/ratio-interval';
import rest from '../blocks/rest';
import scalarInterval from '../blocks/scalar-interval';
import semitoneInterval from '../blocks/semitone-interval';
import setKey from '../blocks/set-key';
import stepPitch from '../blocks/step-pitch';
import main from '../main';
import { makeFakeWorld, mouthOf, playedPitches, runBlock } from './fake-world';
import type { FakeWorld } from './fake-world';

test('define-mode collects the pitches inside without playing them, and set-key can use the mode', () => {
  const pentatonic = [0, 2, 4, 7, 9].map((number): [typeof pitchNumber, { number: number }] => [
    pitchNumber,
    { number },
  ]);
  const world = makeFakeWorld({
    mouths: [
      mouthOf(...pentatonic),
      mouthOf([pitch, { pitch: 'mi 4' }]),
      mouthOf([stepPitch, { steps: 1 }]),
    ],
  });

  runBlock(defineMode, world, { name: 'pentatonic' });
  runBlock(setKey, world, { key: 'C', mode: 'pentatonic' });
  runBlock(note, world, { value: '1/4' });
  runBlock(note, world, { value: '1/4' });

  expect(playedPitches(world)).toEqual([['mi 4'], ['sol 4']]);
  expect(runBlock(modeLength, world)).toBe(5);
  expect(runBlock(currentMode, world)).toBe('pentatonic');
});

test('define-mode counts each pitch as its pitch number in the octave and adds 0', () => {
  const world = makeFakeWorld({
    mouths: [
      mouthOf(
        [pitchNumber, { number: 4 }],
        [pitchNumber, { number: 7 }],
        [pitchNumber, { number: 16 }],
      ),
    ],
  });

  runBlock(defineMode, world, { name: 'triad' });
  runBlock(setKey, world, { key: 'C', mode: 'triad' });

  expect(runBlock(modeLength, world)).toBe(3);
});

test('semitone-interval also plays each pitch this many semitones away: 7 above sol 4 is re 5', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: 'sol 4' }])] });

  runBlock(semitoneInterval, world, { semitones: 7 });

  expect(playedPitches(world)).toEqual([['sol 4', 're 5']]);
});

test('a semitone interval of 0 adds no pitch', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: 'sol 4' }])] });

  runBlock(semitoneInterval, world, { semitones: 0 });

  expect(playedPitches(world)).toEqual([['sol 4']]);
});

test('scalar interval and semitone interval start at defaults of 5', () => {
  expect(scalarInterval.slots).toMatchObject({ steps: { default: 5 } });
  expect(semitoneInterval.slots).toMatchObject({ semitones: { default: 5 } });
});

test('ratio-interval also plays each pitch at its hertz times the ratio', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: 'A4' }])] });

  runBlock(ratioInterval, world, { ratio: 1.5 });

  expect(world.sound.notes.map((booking) => booking.hz)).toEqual([440, 660]);
  expect(playedPitches(world)).toEqual([['A 4', 'E 5 +2¢']]);
});

function playHertzInside(holder: BlockDefinition, slots: AnySlotValues, hz: number): FakeWorld {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([hertz, { hz }])],
  });
  runBlock(holder, world, slots);
  return world;
}

test('ratio-interval also plays a pitch given in hertz at its hertz times the ratio', () => {
  const world = playHertzInside(ratioInterval, { ratio: 1.5 }, 440);

  expect(world.sound.notes.map((booking) => booking.hz)).toEqual([440, 660]);
  expect(playedPitches(world)).toEqual([['440 Hz', 'E 5 +2¢']]);
});

test('arpeggio plays a pitch given in hertz once per chord note', () => {
  const world = playHertzInside(arpeggio, { chord: 'major' }, 440);

  expect(playedPitches(world)).toEqual([['440 Hz'], ['C♯ 5'], ['E 5']]);
});

test('neighbour visits the pitch a step away from a pitch given in hertz', () => {
  const world = playHertzInside(neighbour, { steps: 1, value: '1/16' }, 440);

  expect(world.sound.notes).toHaveLength(3);
  expect(world.sound.notes[1]?.hz).toBeCloseTo(440 * 2 ** (2 / 12), 8);
});

test('an interval on a pitch between two semitones keeps its cents: 7 semitones above 450 Hz', () => {
  const world = playHertzInside(semitoneInterval, { semitones: 7 }, 450);

  expect(world.sound.notes[0]?.hz).toBe(450);
  expect(world.sound.notes[1]?.hz).toBeCloseTo(450 * 2 ** (7 / 12), 8);
});

test('chord plays each pitch as the root of the chord, all at the same time', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: 'do 4' }])] });

  runBlock(chord, world, { chord: 'minor' });

  expect(playedPitches(world)).toEqual([['do 4', 'mi♭ 4', 'sol 4']]);
  expect(world.sound.notes.map((booking) => booking.at)).toEqual([0, 0, 0]);
});

// Chord notes are spelled by interval, not by the key's sharps or flats.
test.each([
  { root: 'C 4', chord: 'minor', names: ['C 4', 'E♭ 4', 'G 4'] },
  { root: 'Bb 3', chord: 'major', names: ['B♭ 3', 'D 4', 'F 4'] },
  { root: 'F# 4', chord: 'major', names: ['F♯ 4', 'A♯ 4', 'C♯ 5'] },
  { root: 'B 3', chord: 'diminished-seventh', names: ['B 3', 'D 4', 'F 4', 'A♭ 4'] },
  { root: 'G 4', chord: 'dominant-seventh', names: ['G 4', 'B 4', 'D 5', 'F 5'] },
  { root: 'C 4', chord: 'augmented', names: ['C 4', 'E 4', 'G♯ 4'] },
  { root: 'D 4', chord: 'suspended-fourth', names: ['D 4', 'G 4', 'A 4'] },
  { root: 're 4', chord: 'major', names: ['re 4', 'fa♯ 4', 'la 4'] },
])('a $chord chord on $root is spelled by its intervals', ({ root, chord: chordName, names }) => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: root }])] });

  runBlock(chord, world, { chord: chordName });

  expect(playedPitches(world)).toEqual([names]);
});

test('chord with a name it does not know stops the thread with an error', () => {
  expect(() => runBlock(chord, makeFakeWorld(), { chord: 'cluster' })).toThrow(
    new FakeFailure('noChord', { name: 'cluster' }),
  );
});

test('arpeggio plays each note once per chord note, in a row: do, sol gives do mi sol, sol ti re', () => {
  const doThenSol = mouthOf([note, { value: '1/4' }], [note, { value: '1/4' }]);
  const world = makeFakeWorld({
    mouths: [doThenSol, mouthOf([pitch, { pitch: 'do 4' }]), mouthOf([pitch, { pitch: 'sol 4' }])],
  });

  runBlock(arpeggio, world, { chord: 'major' });

  expect(playedPitches(world)).toEqual([
    ['do 4'],
    ['mi 4'],
    ['sol 4'],
    ['sol 4'],
    ['ti 4'],
    ['re 5'],
  ]);
  expect(world.sound.notes.map((booking) => booking.at)).toEqual([
    0,
    2 / 3,
    4 / 3,
    2,
    8 / 3,
    10 / 3,
  ]);
});

test('a rest inside an arpeggio also repeats once per chord note, as each block does', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([rest])] });

  runBlock(arpeggio, world, { chord: 'major' });

  expect(world.now).toBe(2);
});

test('scalar chords follow the key: a triad on re in C major plays re, fa, la', () => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: 're 4' }])] });

  runBlock(chord, world, { chord: 'triad-root' });

  expect(playedPitches(world)).toEqual([['re 4', 'fa 4', 'la 4']]);
});

test.each([
  ['triad-first-inversion', ['do 4', 'mi 3', 'sol 3']],
  ['triad-second-inversion', ['do 4', 'sol 3', 'mi 4']],
  ['seventh-first-inversion', ['do 4', 'mi 3', 'sol 3', 'ti 3']],
])('%s keeps the root as written and puts the lowest note below it', (name, notes) => {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: 'do 4' }])] });

  runBlock(chord, world, { chord: name });

  expect(playedPitches(world)).toEqual([notes]);
});

test('an arpeggio of a first inversion starts on its lowest note', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: 'do 4' }])],
  });

  runBlock(arpeggio, world, { chord: 'triad-first-inversion' });

  expect(playedPitches(world)).toEqual([['mi 3'], ['sol 3'], ['do 4']]);
});

test('interval name gives the semitones of named intervals: a perfect fifth is 7, an augmented octave 13', () => {
  const world = makeFakeWorld();

  expect(runBlock(intervalName, world, { interval: 'perfect-5' })).toBe(7);
  expect(runBlock(intervalName, world, { interval: 'augmented-8' })).toBe(13);
  expect(() => runBlock(intervalName, world, { interval: 'huge' })).toThrow(
    new FakeFailure('notChoice', { value: 'huge' }),
  );
});

test('doubly doubles a number', () => {
  expect(runBlock(doubly, makeFakeWorld(), { interval: 3 })).toBe(6);
});

// The fake world runs its block as `block1`.
function doublyOfName(interval: string, semitones: number): unknown {
  const world = makeFakeWorld({
    blocks: {
      block1: { name: 'music.doubly', slots: { interval: { block: 'name1' } } },
      name1: { name: 'music.interval-name', slots: { interval } },
    },
  });
  return runBlock(doubly, world, { interval: semitones });
}

test('doubly makes an augmented interval name a semitone wider and a diminished one a semitone narrower', () => {
  expect(doublyOfName('augmented-4', 6)).toBe(7);
  expect(doublyOfName('diminished-5', 6)).toBe(5);
});

test('doubly doubles a perfect, major or minor interval name, which has no doubly form', () => {
  expect(doublyOfName('perfect-5', 7)).toBe(14);
  expect(doublyOfName('minor-3', 3)).toBe(6);
});

test('key and current-mode give the thread’s key, else the settings’', () => {
  const world = makeFakeWorld({ settings: { key: 'F' } });
  expect([runBlock(key, world), runBlock(currentMode, world)]).toEqual(['F', 'major']);

  runBlock(setKey, world, { key: 'D', mode: 'dorian' });

  expect([runBlock(key, world), runBlock(currentMode, world)]).toEqual(['D', 'dorian']);
  expect(runBlock(modeLength, world)).toBe(7);
});

test('set key offers the keys of the key lists, C♭ and G♯, D♯, A♯ too', () => {
  const keys: readonly string[] = setKey.slots?.key.options ?? [];

  expect(['Cb', 'G#', 'D#', 'A#'].every((name) => keys.includes(name))).toBe(true);
});

test('key gives the tonic with ♯ and ♭: B♭', () => {
  const world = makeFakeWorld();

  runBlock(setKey, world, { key: 'Bb', mode: 'major' });

  expect(runBlock(key, world)).toBe('B♭');
});

test('interval-number and current-interval measure the first two pitches of the last note', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: 're 4' }])],
  });
  expect([runBlock(intervalNumber, world), runBlock(currentInterval, world)]).toEqual([
    0,
    'Perfect unison',
  ]);

  runBlock(scalarInterval, world, { steps: 2 });

  expect([runBlock(intervalNumber, world), runBlock(currentInterval, world)]).toEqual([
    3,
    'Minor third',
  ]);
});

test('current-interval says below when the second pitch is below the first', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([note, { value: '1/4' }]), mouthOf([pitch, { pitch: 'do 4' }])],
  });

  runBlock(scalarInterval, world, { steps: -4 });

  expect([runBlock(intervalNumber, world), runBlock(currentInterval, world)]).toEqual([
    7,
    'Perfect fifth below',
  ]);
});

test('measure-semitones and measure-scalar measure from one pitch up to another', () => {
  const world = makeFakeWorld();
  const slots = { from: { name: 'sol', octave: 4 }, to: { name: 'do', octave: 5 } };

  expect(runBlock(measureSemitones, world, slots)).toBe(5);
  expect(runBlock(measureScalar, world, slots)).toBe(3);
  expect(runBlock(measureScalar, world, { from: slots.to, to: slots.from })).toBe(-3);
});

test('set key changes the key and says so, for sheet music', () => {
  const world = makeFakeWorld();

  runBlock(setKey, world, { key: 'G', mode: 'minor' });

  expect(world.sent).toMatchObject([
    { name: 'music.keyChanged', data: { key: 'G', mode: 'minor' } },
  ]);
});

test.each([
  ['minor by its third', 'mine', [0, 2, 3, 5, 7, 8, 11], 'minor'],
  ['major, though its name says minor', 'not minor', [0, 2, 4, 5, 7, 9, 11], 'major'],
  ['major, when it has both thirds', 'both', [0, 3, 4, 5, 7, 8, 11], 'major'],
  ['dorian, when it takes that name', 'dorian', [0, 2, 3, 5, 7, 9, 10], 'dorian'],
])('set key tells sheet music a mode of your own is %s', (_what, name, offsets, written) => {
  const pitches = offsets.map((number): [typeof pitchNumber, { number: number }] => [
    pitchNumber,
    { number },
  ]);
  const world = makeFakeWorld({ mouths: [mouthOf(...pitches)] });
  runBlock(defineMode, world, { name });

  runBlock(setKey, world, { key: 'C', mode: name });

  expect(world.sent).toMatchObject([{ data: { key: 'C', mode: written } }]);
});

test.each([
  'pitch',
  'relative-pitch',
  'pitch-number',
  'scale-degree',
  'nth-modal-pitch',
  'hertz',
  'step-pitch',
])('%s belongs inside the blocks that measure pitches, so it gets no warning there', (name) => {
  const block = main.blocks?.find((made) => made.name === name);

  expect(block?.belongsInside).toEqual(
    expect.arrayContaining(['music.measure-semitones-inside', 'music.measure-scalar-inside']),
  );
});
