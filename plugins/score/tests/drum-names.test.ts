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

test('every sound outside the drum kit goes on the percussion line, with a round head', () => {
  for (const sound of ['taiko', 'triangle-bell', 'gong', 'bubbles', 'duck', 'white-noise']) {
    expect(placeOf(`drums.${sound}`)).toBe('B4 normal line');
  }
});

test('a drum gets its name from the words it is given', () => {
  expect(scoreDrum('drums.snare', () => 'snare drum').name).toBe('snare drum');
});
