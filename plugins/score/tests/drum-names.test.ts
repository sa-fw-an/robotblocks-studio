import { expect, test } from 'vitest';
import { scoreDrum } from '../drum-names';

const nameOf = (instrument: string) => instrument;

function placeOf(instrument: string) {
  const { step, octave, head, staff } = scoreDrum(instrument, nameOf);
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

test('a drum gets its name from the words it is given', () => {
  expect(scoreDrum('drums.snare', () => 'snare drum').name).toBe('snare drum');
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
  expect(scoreDrum(`drums.${drum}`, nameOf).midiKey).toBe(key);
});

test('a sound with no General MIDI drum key plays as the bass drum, 36', () => {
  expect(scoreDrum('drums.unknown', nameOf).midiKey).toBe(36);
});
