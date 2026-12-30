import type { AnySlotValues, BlockDefinition } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { FakeFailure } from '../../../base/kernel/tests/run-block';
import accidental from '../blocks/accidental';
import hertz from '../blocks/hertz';
import invert from '../blocks/invert';
import nthModalPitch from '../blocks/nth-modal-pitch';
import pitch from '../blocks/pitch';
import pitchNumber from '../blocks/pitch-number';
import ratioTranspose from '../blocks/ratio-transpose';
import scalarTranspose from '../blocks/scalar-transpose';
import scaleDegree from '../blocks/scale-degree';
import semitoneInterval from '../blocks/semitone-interval';
import setKey from '../blocks/set-key';
import setOctave from '../blocks/set-octave';
import setPitchNumberOffset from '../blocks/set-pitch-number-offset';
import transpose from '../blocks/transpose';
import { makeFakeWorld, mouthOf, playedPitches, runBlock } from './fake-world';

const QUARTER_SECONDS = 2 / 3; // a 1/4 note at the default 90 beats per minute

// Runs a Holder around one pitch block, which plays as a 1/4 note on its own.
function holderAroundPitch(holder: BlockDefinition, slots: AnySlotValues, pitchText: string) {
  const world = makeFakeWorld({ mouths: [mouthOf([pitch, { pitch: pitchText }])] });
  runBlock(holder, world, slots);
  return world;
}

test('scale-degree 5 in octave 4 of C major adds sol 4, as a 1/4 note outside a note', () => {
  const world = makeFakeWorld();

  runBlock(scaleDegree, world, { degree: 5, octave: 4 });

  expect(playedPitches(world)).toEqual([['sol 4']]);
  expect(world.now).toBe(QUARTER_SECONDS);
});

test('scale-degree follows the key: degree 1 of G major is sol, degree 8 is sol an octave up', () => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key: 'G', mode: 'major' });

  runBlock(scaleDegree, world, { degree: 1, octave: 4 });
  runBlock(scaleDegree, world, { degree: 8, octave: 4 });

  expect(playedPitches(world)).toEqual([['sol 4'], ['sol 5']]);
});

// Every degree above the tonic must climb from it, none an octave out.
test.each([
  { key: 'C', names: ['do 4', 're 4', 'mi 4', 'fa 4', 'sol 4', 'la 4', 'ti 4'] },
  { key: 'A', names: ['la 4', 'ti 4', 'do♯ 5', 're 5', 'mi 5', 'fa♯ 5', 'sol♯ 5'] },
  { key: 'F#', names: ['fa♯ 4', 'sol♯ 4', 'la♯ 4', 'ti 4', 'do♯ 5', 're♯ 5', 'mi♯ 5'] },
])('scale degrees 1 to 7 of $key major climb from the tonic in octave 4', ({ key, names }) => {
  const world = makeFakeWorld();
  runBlock(setKey, world, { key, mode: 'major' });

  for (let degree = 1; degree <= 7; degree++) runBlock(scaleDegree, world, { degree, octave: 4 });
  for (let number = 0; number < 7; number++) runBlock(nthModalPitch, world, { number, octave: 4 });

  expect(playedPitches(world)).toEqual([...names, ...names].map((name) => [name]));
});

test('nth-modal-pitch counts the mode from 0 and goes on into the next and last octaves', () => {
  const world = makeFakeWorld();

  runBlock(nthModalPitch, world, { number: 0, octave: 4 });
  runBlock(nthModalPitch, world, { number: 7, octave: 4 });
  runBlock(nthModalPitch, world, { number: -1, octave: 4 });

  expect(playedPitches(world)).toEqual([['do 4'], ['do 5'], ['ti 3']]);
});

test('the three lowest piano keys play where they are written, and lower pitches in octave 1', () => {
  const world = makeFakeWorld();

  for (const name of ['A 0', 'B♭ 0', 'B 0', 'C 0', 'A -1']) runBlock(pitch, world, { pitch: name });

  expect(playedPitches(world)).toEqual([['A 0'], ['B♭ 0'], ['B 0'], ['C 1'], ['A 1']]);
});

test('accidental sets the sign on each pitch inside: natural fa# is fa, sharp fa# stays fa♯, flat ti is ti♭', () => {
  expect(playedPitches(holderAroundPitch(accidental, { accidental: 'natural' }, 'fa# 4'))).toEqual([
    ['fa 4'],
  ]);
  expect(playedPitches(holderAroundPitch(accidental, { accidental: 'sharp' }, 'fa# 4'))).toEqual([
    ['fa♯ 4'],
  ]);
  expect(playedPitches(holderAroundPitch(accidental, { accidental: 'flat' }, 'ti 4'))).toEqual([
    ['ti♭ 4'],
  ]);
});

test('a transpose inside an invert is mirrored, and one outside it is not', () => {
  const center = { name: 'sol', octave: 4 };
  const inside = makeFakeWorld({
    mouths: [mouthOf([transpose, { semitones: 2 }]), mouthOf([pitch, { pitch: 'sol 4' }])],
  });
  runBlock(invert, inside, { pitch: center, style: 'even' });
  const outside = makeFakeWorld({
    mouths: [
      mouthOf([invert, { pitch: center, style: 'even' }]),
      mouthOf([pitch, { pitch: 'sol 4' }]),
    ],
  });
  runBlock(transpose, outside, { semitones: 2 });

  expect([...playedPitches(inside), ...playedPitches(outside)]).toEqual([['fa 4'], ['la 4']]);
});

test('part of a semitone inside an invert is mirrored too: D4 up 0.5 around C4 is 2.5 below C4', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([transpose, { semitones: 0.5 }]), mouthOf([pitch, { pitch: 're 4' }])],
  });

  runBlock(invert, world, { pitch: { name: 'do', octave: 4 }, style: 'even' });

  const c4 = 440 * 2 ** (-9 / 12);
  expect(world.sound.notes[0]?.hz).toBeCloseTo(c4 * 2 ** (-2.5 / 12), 10);
});

test('accidental with a choice it does not know stops the thread with an error', () => {
  expect(() => holderAroundPitch(accidental, { accidental: 'loud' }, 'sol 4')).toThrow(
    new FakeFailure('notChoice', { value: 'loud' }),
  );
});

test('transpose moves pitches by semitones, spelled to suit the key: 2 makes sol into la', () => {
  expect(playedPitches(holderAroundPitch(transpose, { semitones: 2 }, 'sol 4'))).toEqual([
    ['la 4'],
  ]);
  expect(playedPitches(holderAroundPitch(transpose, { semitones: -12 }, 'sol 4'))).toEqual([
    ['sol 3'],
  ]);
});

test('transpose by part of a semitone plays between the semitones: A4 up 1.5 is a quarter tone above A♯4', () => {
  const quarterTone = holderAroundPitch(transpose, { semitones: 1.5 }, 'A4');
  const quarterToneDown = holderAroundPitch(transpose, { semitones: -0.5 }, 'A4');

  expect(quarterTone.sound.notes[0]?.hz).toBeCloseTo(440 * 2 ** (1.5 / 12), 10);
  expect(quarterToneDown.sound.notes[0]?.hz).toBeCloseTo(440 * 2 ** (-0.5 / 12), 10);
});

test('scalar-transpose moves pitches along the scale: 1 makes sol into la, 2 makes ti into re', () => {
  expect(playedPitches(holderAroundPitch(scalarTranspose, { steps: 1 }, 'sol 4'))).toEqual([
    ['la 4'],
  ]);
  expect(playedPitches(holderAroundPitch(scalarTranspose, { steps: 2 }, 'ti 4'))).toEqual([
    ['re 5'],
  ]);
});

test('ratio-transpose multiplies the hertz and names the note by its nearest pitch and cents', () => {
  const world = holderAroundPitch(ratioTranspose, { ratio: 2 }, 'A4');
  const fifth = holderAroundPitch(ratioTranspose, { ratio: 1.5 }, 'A4');

  expect(world.sound.notes.map((booking) => booking.hz)).toEqual([880]);
  expect(playedPitches(world)).toEqual([['A 5']]);
  expect(playedPitches(fifth)).toEqual([['E 5 +2¢']]);
});

test('set-octave moves every later pitch by octaves until it is set back to 0', () => {
  const world = makeFakeWorld();

  runBlock(setOctave, world, { octaves: 1 });
  runBlock(pitch, world, { pitch: 'sol 4' });
  runBlock(setOctave, world, { octaves: 0 });
  runBlock(pitch, world, { pitch: 'sol 4' });

  expect(playedPitches(world)).toEqual([['sol 5'], ['sol 4']]);
});

test('invert mirrors pitches around its pitch: even, odd (half a step up) and by scale steps', () => {
  const center = { name: 'sol', octave: 4 };
  const even = holderAroundPitch(invert, { pitch: center, style: 'even' }, 'la 4');
  const odd = holderAroundPitch(invert, { pitch: center, style: 'odd' }, 'la 4');
  const scalar = holderAroundPitch(invert, { pitch: center, style: 'scalar' }, 'ti 4');

  expect(playedPitches(even)).toEqual([['fa 4']]);
  expect(playedPitches(odd)).toEqual([['fa♯ 4']]);
  expect(playedPitches(scalar)).toEqual([['mi 4']]);
});

test('set-pitch-number-offset makes pitch number 0 its pitch instead of C4', () => {
  const world = makeFakeWorld();

  runBlock(setPitchNumberOffset, world, { pitch: { name: 'G', octave: 4 } });
  runBlock(pitchNumber, world, { number: 0 });
  runBlock(pitchNumber, world, { number: 5 });

  expect(playedPitches(world)).toEqual([['sol 4'], ['do 5']]);
});

test('hertz inside transpose 0.5 moves its intervals by the half semitone too', () => {
  const world = makeFakeWorld({
    mouths: [mouthOf([semitoneInterval, { semitones: 7 }]), mouthOf([hertz, { hz: 440 }])],
  });

  runBlock(transpose, world, { semitones: 0.5 });

  const hertzPlayed = world.sound.notes.map((booking) => booking.hz);
  expect(hertzPlayed[0]).toBeCloseTo(440 * 2 ** (0.5 / 12), 8);
  expect(hertzPlayed[1]).toBeCloseTo(440 * 2 ** (7.5 / 12), 8);
});
