import { expect, test } from 'vitest';
import main from '../main';

// The Rhythm, Ornament and Tone blocks.
const RHYTHM_ORNAMENT_TONE = [
  'multiply-note-value',
  'swing',
  'tuplet',
  'rhythm',
  'skip-notes',
  'backward',
  'duplicate',
  'note-seconds',
  'wait-beats',
  'neighbour',
  'glide',
  'staccato-factor',
  'slur-factor',
  'set-default-instrument',
  'harmonic',
  'tremolo',
  'chorus',
  'phaser',
  'distortion',
];

test('the Rhythm, Ornament and Tone blocks exist', () => {
  const names = (main.blocks ?? []).map((block) => block.name);

  expect(names).toEqual(expect.arrayContaining(RHYTHM_ORNAMENT_TONE));
});
