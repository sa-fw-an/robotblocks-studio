import { expect, test } from 'vitest';
import type { ImportSongService } from '../../../plugins/import-song/services';
import type { ScoreService } from '../../../plugins/score/services';
import { startTestBase } from './test-base';

const base = await startTestBase(['score', 'drums', 'import-song']);
const score = base.kernel.apiFor('score').services.get<ScoreService>('score');
const song = base.kernel.apiFor('import-song').services.get<ImportSongService>('import-song');

function placeOf(instrument: string) {
  const { step, octave, head, staff } = score.placeDrum(instrument);
  return `${step}${String(octave)} ${head} ${staff}`;
}

test('the drum kit follows the standard drum key, bottom to top', () => {
  const kit = [
    'drums.kick',
    'drums.bass-drum',
    'drums.floor-tom',
    'drums.snare',
    'drums.clap',
    'drums.tom',
    'drums.cow-bell',
    'drums.ride-bell',
    'drums.hi-hat',
    'drums.crash',
    'drums.splash',
  ];

  expect(kit.map(placeOf)).toEqual([
    'F4 normal kit',
    'F4 normal kit',
    'A4 normal kit',
    'C5 normal kit',
    'C5 x kit',
    'D5 normal kit',
    'E5 triangle kit',
    'F5 diamond kit',
    'G5 x kit',
    'A5 x kit',
    'B5 diamond kit',
  ]);
});

test('each kind of kick, snare, tom, hi hat and cowbell sits on the drum kit staff', () => {
  const kit = [
    'drums.pedal-hi-hat',
    'drums.heavy-kick',
    'drums.low-tom',
    'drums.hard-snare',
    'drums.soft-snare',
    'drums.snare-roll',
    'drums.mid-tom',
    'drums.high-tom',
    'drums.high-cow-bell',
    'drums.closed-hi-hat',
    'drums.open-hi-hat',
  ];

  expect(kit.map(placeOf)).toEqual([
    'D4 x kit',
    'F4 normal kit',
    'B4 normal kit',
    'C5 normal kit',
    'C5 normal kit',
    'C5 normal kit',
    'D5 normal kit',
    'E5 normal kit',
    'E5 triangle kit',
    'G5 x kit',
    'G5 x kit',
  ]);
});

test('every sound outside the drum kit goes on the percussion line, with a round head', () => {
  for (const sound of ['taiko', 'triangle-bell', 'gong', 'bubbles', 'duck', 'white-noise']) {
    expect(placeOf(`drums.${sound}`)).toBe('B4 normal line');
  }
});

test.each([
  ['snare', 38],
  ['heavy-kick', 35],
  ['hard-snare', 40],
  ['soft-snare', 38],
  ['snare-roll', 38],
  ['high-tom', 50],
  ['mid-tom', 47],
  ['low-tom', 45],
  ['closed-hi-hat', 42],
  ['open-hi-hat', 46],
  ['pedal-hi-hat', 44],
  ['high-cow-bell', 56],
])('the %s plays as General MIDI drum key %i', (drum, key) => {
  expect(score.placeDrum(`drums.${drum}`).midiKey).toBe(key);
});

test('a sound with no General MIDI drum key plays as the bass drum, 36', () => {
  expect(score.placeDrum('drums.unknown').midiKey).toBe(36);
});

test('the drum staff reads by the standard drum key: a cross on C5 is the clap, a round head the snare', () => {
  expect(song.drumOnStaff('C', 5, 'x', false)).toBe('clap');
  expect(song.drumOnStaff('C', 5, 'normal', false)).toBe('snare');
  expect(song.drumOnStaff('G', 5, 'normal', false)).toBe('hi-hat');
  expect(song.drumOnStaff('D', 3, 'normal', false)).toBe('kick');
});

test('the drum staff reads the pedal hi-hat below it, and the low and high toms', () => {
  expect(song.drumOnStaff('D', 4, 'x', false)).toBe('pedal-hi-hat');
  expect(song.drumOnStaff('B', 4, 'normal', false)).toBe('low-tom');
  expect(song.drumOnStaff('E', 5, 'normal', false)).toBe('high-tom');
  expect(song.drumOnStaff('E', 5, 'triangle', false)).toBe('cow-bell');
});

test('a drum with no head reads as the first sound at its place', () => {
  expect(song.drumOnStaff('C', 5, '', false)).toBe('snare');
  expect(song.drumOnStaff('E', 5, '', false)).toBe('cow-bell');
});

test('a one-line percussion staff keeps the kick on B4, its line, and reads no kit-only place', () => {
  expect(song.drumOnStaff('B', 4, 'normal', true)).toBe('kick');
  expect(song.drumOnStaff('D', 4, 'x', true)).toBe('kick');
  expect(song.drumOnStaff('E', 5, 'normal', true)).toBe('cow-bell');
  expect(song.drumOnStaff('C', 5, 'x', true)).toBe('clap');
});
