import { expect, test } from 'vitest';
import { drumOf, drumOfKeyAt, instrumentOf } from '../general-midi';

// What the MIDI exporter writes for each of our instruments with a General MIDI program of its own.
const EXPORTED_PROGRAMS: [string, number][] = [
  ['sound.piano', 0],
  ['sound.violin', 40],
  ['sound.viola', 41],
  ['sound.cello', 42],
  ['sound.double-bass', 43],
  ['sound.bass', 32],
  ['sound.sitar', 104],
  ['sound.guitar', 24],
  ['sound.acoustic-guitar', 25],
  ['sound.electric-guitar', 27],
  ['sound.flute', 73],
  ['sound.clarinet', 71],
  ['sound.saxophone', 65],
  ['sound.tuba', 58],
  ['sound.trumpet', 56],
  ['sound.oboe', 68],
  ['sound.trombone', 57],
  ['sound.banjo', 105],
  ['sound.koto', 107],
  ['sound.dulcimer', 15],
  ['sound.bassoon', 70],
  ['sound.celeste', 8],
  ['sound.xylophone', 13],
  ['sound.square', 80],
  ['sound.vibraphone', 11],
  ['sound.harmonium', 20],
];

test.each(EXPORTED_PROGRAMS)(
  '%s, written as program %i, comes back as itself',
  (instrument, program) => {
    expect(instrumentOf(program)).toBe(instrument);
  },
);

test('every one of the 128 programs plays one of our instruments', () => {
  const programs = Array.from({ length: 128 }, (_unused, program) => instrumentOf(program));

  expect(programs.every((instrument) => instrument.startsWith('sound.'))).toBe(true);
  expect(instrumentOf(19)).toBe('sound.harmonium');
});

test('General MIDI drum keys play the matching kit sound', () => {
  expect([35, 36, 38, 39, 42, 49, 56].map(drumOf)).toEqual([
    'bass-drum',
    'kick',
    'snare',
    'clap',
    'hi-hat',
    'crash',
    'cow-bell',
  ]);
});

test('a drum key no kit sound has plays as the kick', () => {
  expect(drumOf(100)).toBe('kick');
});

test('the General MIDI toms, snares and hi-hats play our drum of the same name', () => {
  expect([40, 44, 45, 46, 47, 50].map(drumOf)).toEqual([
    'hard-snare',
    'pedal-hi-hat',
    'low-tom',
    'open-hi-hat',
    'mid-tom',
    'high-tom',
  ]);
});

test('in a notation file the drum at the place wins when the key is one of its keys', () => {
  expect(drumOfKeyAt(41, 'tom')).toBe('tom');
  expect(drumOfKeyAt(55, 'splash')).toBe('splash');
  expect(drumOfKeyAt(55, 'clang')).toBe('clang');
  expect(drumOfKeyAt(38, 'tom')).toBe('snare');
  expect([41, 55].map(drumOf)).toEqual(['floor-tom', 'splash']);
});
